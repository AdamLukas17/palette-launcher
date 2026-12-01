package com.droid.gbooklauncher.plugin

import android.app.ActivityManager
import android.app.ActivityOptions
import android.content.ClipData
import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.hardware.display.DisplayManager
import android.media.AudioManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.Environment
import android.os.StatFs
import android.os.SystemClock
import android.view.Display
import android.view.KeyEvent
import android.webkit.MimeTypeMap
import androidx.core.content.FileProvider
import com.dokar.quickjs.QuickJs
import com.dokar.quickjs.binding.AsyncFunctionBinding
import com.dokar.quickjs.binding.FunctionBinding
import com.dokar.quickjs.binding.define
import com.dokar.quickjs.quickJs
import com.droid.gbooklauncher.security.InMemoryPrivacyStore
import com.droid.gbooklauncher.security.PrivacyStore
import com.droid.gbooklauncher.security.SecureCrypto
import com.droid.gbooklauncher.security.SecurityGuardrails
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeout
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.File
import java.util.Locale
import java.util.concurrent.TimeUnit

interface PluginRuntime {
    suspend fun executeSearch(
        plugin: LoadedPlugin,
        query: String,
        preferences: Map<String, String>,
        onToast: (title: String, isError: Boolean) -> Unit
    ): PluginViewResult

    suspend fun executeAction(
        plugin: LoadedPlugin,
        handlerId: String,
        query: String,
        preferences: Map<String, String>,
        onToast: (title: String, isError: Boolean) -> Unit
    ): PluginViewResult?
}

@Serializable
private data class RawFetchResponseDto(
    val status: Int,
    val body: String
)

@Serializable
private data class DeviceInfoDto(
    val batteryPct: Int,
    val isCharging: Boolean,
    val freeStorageBytes: Long,
    val totalStorageBytes: Long,
    val freeRamBytes: Long,
    val totalRamBytes: Long,
    val screenWidth: Int,
    val screenHeight: Int,
    val densityDpi: Int,
    val androidVersion: String,
    val deviceModel: String,
    val networkType: String
)

@Serializable
private data class RecentFileDto(
    val name: String,
    val path: String,
    val relativePath: String,
    val sizeBytes: Long,
    val lastModifiedMs: Long,
    val mimeType: String
)

/**
 * Isolated QuickJS ES2020 plugin execution engine running on [Dispatchers.IO]
 * with a strict 5-second timeout per invocation.
 *
 * Exposes the `@gbook-launcher/api` global `host` bridge:
 *  - `host.fetch(url, init)` -> OkHttp3
 *  - `host.clipboard.readText()` / `writeText(text)` -> Android ClipboardManager
 *  - `host.storage.get(key)` / `set(key, value)` -> Namespaced SharedPreferences
 *  - `host.system.*` -> Media keys, live device diagnostics, recent files, FileProvider & multi-URL launch
 *  - `host.toast(title, style)` -> Palette toast overlay callback
 */
class QuickJsPluginHost(
    private val context: Context,
    private val privacyStore: PrivacyStore = InMemoryPrivacyStore(),
    private val activeDisplayIdProvider: () -> Int = { Display.DEFAULT_DISPLAY },
    private val httpClient: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(4, TimeUnit.SECONDS)
        .readTimeout(4, TimeUnit.SECONDS)
        .writeTimeout(4, TimeUnit.SECONDS)
        .build()
) : PluginRuntime {

    override suspend fun executeSearch(
        plugin: LoadedPlugin,
        query: String,
        preferences: Map<String, String>,
        onToast: (title: String, isError: Boolean) -> Unit
    ): PluginViewResult = withContext(Dispatchers.IO) {
        try {
            val ctxJson = PluginJson.encodeToString(PluginContextDto(query, preferences))
            val resultJson = runInQuickJs(
                plugin = plugin,
                onToast = onToast,
                entryInvocation = """
                    import * as plugin from 'plugin';
                    const ctx = JSON.parse(${quoteJs(ctxJson)});
                    const out = await plugin.search(ctx);
                    globalThis.__gbookResult = JSON.stringify(out ?? { type: "list", items: [] });
                    void 0;
                """.trimIndent()
            )
            if (resultJson.isNullOrBlank()) {
                PluginViewResult.ListView(emptyList(), null)
            } else {
                PluginJson.decodeFromString<PluginViewResultDto>(resultJson).toDomain(plugin)
            }
        } catch (e: Exception) {
            PluginViewResult.ErrorView(e.message ?: "Plugin execution failed")
        }
    }

    override suspend fun executeAction(
        plugin: LoadedPlugin,
        handlerId: String,
        query: String,
        preferences: Map<String, String>,
        onToast: (title: String, isError: Boolean) -> Unit
    ): PluginViewResult? = withContext(Dispatchers.IO) {
        try {
            val ctxJson = PluginJson.encodeToString(PluginContextDto(query, preferences))
            val resultJson = runInQuickJs(
                plugin = plugin,
                onToast = onToast,
                entryInvocation = """
                    import * as plugin from 'plugin';
                    const ctx = JSON.parse(${quoteJs(ctxJson)});
                    if (typeof plugin.onAction === "function") {
                        const out = await plugin.onAction(${quoteJs(handlerId)}, ctx);
                        globalThis.__gbookResult = out ? JSON.stringify(out) : "";
                    } else {
                        globalThis.__gbookResult = "";
                    }
                    void 0;
                """.trimIndent()
            )
            if (resultJson.isNullOrBlank()) {
                null
            } else {
                PluginJson.decodeFromString<PluginViewResultDto>(resultJson).toDomain(plugin)
            }
        } catch (e: Exception) {
            PluginViewResult.ErrorView(e.message ?: "Plugin action failed")
        }
    }

    private suspend fun runInQuickJs(
        plugin: LoadedPlugin,
        onToast: (title: String, isError: Boolean) -> Unit,
        entryInvocation: String
    ): String? = withTimeout(EXECUTION_TIMEOUT_MS) {
        val permissions = plugin.manifest.permissions.toSet()
        val storagePrefs = context.getSharedPreferences(
            storagePrefsName(plugin.manifest.id),
            Context.MODE_PRIVATE
        )
        val encryptStorage = plugin.manifest.id in SENSITIVE_STORAGE_PLUGINS

        quickJs {
            bindHostBridge(
                permissions = permissions,
                allowedDomains = plugin.manifest.allowedDomains,
                storagePrefs = storagePrefs,
                encryptStorage = encryptStorage,
                onToast = onToast
            )

            evaluate<Any?>(HOST_JS_SHIM)
            addModule(name = "plugin", code = plugin.scriptCode)
            evaluate<Any?>(
                code = entryInvocation,
                filename = "${plugin.manifest.id}-runner.mjs",
                asModule = true
            )
            evaluate<Any?>("globalThis.__gbookResult || ''")?.toString()
        }
    }

    private fun QuickJs.bindHostBridge(
        permissions: Set<String>,
        allowedDomains: List<String>,
        storagePrefs: android.content.SharedPreferences,
        encryptStorage: Boolean,
        onToast: (title: String, isError: Boolean) -> Unit
    ) {
        define("__gbookNative") {
            asyncFunction("fetchRaw", AsyncFunctionBinding { args ->
                if ("network" !in permissions) {
                    throw SecurityException("Plugin missing 'network' permission in manifest.json")
                }
                val url = args.getOrNull(0)?.toString()
                    ?: throw IllegalArgumentException("host.fetch requires a URL")

                val blockReason = SecurityGuardrails.validateOutboundUrl(
                    rawUrl = url,
                    privacySettings = privacyStore.settings.value,
                    allowedDomains = allowedDomains
                )
                if (blockReason != null) {
                    throw SecurityException(blockReason)
                }

                val method = (args.getOrNull(1)?.toString()?.ifBlank { "GET" } ?: "GET").uppercase()
                val headersJson = args.getOrNull(2)?.toString().orEmpty()
                val bodyStr = args.getOrNull(3)?.toString()

                val noRedirectClient = httpClient.newBuilder()
                    .followRedirects(false)
                    .followSslRedirects(false)
                    .build()

                var currentUrl = url
                var hops = 0
                val rawBody = run {
                    while (true) {
                        val reqBuilder = Request.Builder().url(currentUrl)
                        if (headersJson.isNotBlank()) {
                            try {
                                val headerMap = PluginJson.decodeFromString<Map<String, String>>(headersJson)
                                for ((k, v) in headerMap) {
                                    reqBuilder.header(k, v)
                                }
                            } catch (_: Exception) {
                                // Ignore invalid header serialization
                            }
                        }

                        when (method) {
                            "GET", "HEAD" -> reqBuilder.method(method, null)
                            else -> {
                                val contentType = "application/json; charset=utf-8".toMediaTypeOrNull()
                                val reqBody = (bodyStr ?: "").toRequestBody(contentType)
                                reqBuilder.method(method, reqBody)
                            }
                        }

                        val response = noRedirectClient.newCall(reqBuilder.build()).execute()
                        response.use { res ->
                            val location = res.header("Location")
                            if (res.isRedirect && !location.isNullOrBlank() && hops < MAX_REDIRECT_HOPS) {
                                val resolved = res.request.url.resolve(location)?.toString()
                                    ?: throw SecurityException("Malformed redirect URL")
                                val redirectBlock = SecurityGuardrails.validateOutboundUrl(
                                    rawUrl = resolved,
                                    privacySettings = privacyStore.settings.value,
                                    allowedDomains = allowedDomains
                                )
                                if (redirectBlock != null) {
                                    throw SecurityException("Redirect blocked: $redirectBlock")
                                }
                                currentUrl = resolved
                                hops++
                            } else {
                                val bodyText = readBoundedUtf8(res.body, MAX_RESPONSE_BYTES)
                                return@run RawFetchResponseDto(
                                    status = res.code,
                                    body = bodyText
                                )
                            }
                        }
                    }
                }
                PluginJson.encodeToString(rawBody)
            })

            asyncFunction("clipboardRead", AsyncFunctionBinding {
                if ("clipboard" !in permissions) {
                    throw SecurityException("Plugin missing 'clipboard' permission in manifest.json")
                }
                withContext(Dispatchers.Main) {
                    val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                    val clip = cm?.primaryClip
                    if (clip == null || clip.itemCount <= 0) {
                        ""
                    } else if (
                        Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                        clip.description?.extras?.getBoolean(ClipDescription.EXTRA_IS_SENSITIVE, false) == true
                    ) {
                        // Never expose passwords or 2FA codes marked sensitive by Android
                        ""
                    } else {
                        clip.getItemAt(0)?.coerceToText(context)?.toString().orEmpty()
                    }
                }
            })

            asyncFunction("clipboardWrite", AsyncFunctionBinding { args ->
                if ("clipboard" !in permissions) {
                    throw SecurityException("Plugin missing 'clipboard' permission in manifest.json")
                }
                val text = args.getOrNull(0)?.toString().orEmpty()
                withContext(Dispatchers.Main) {
                    val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                    cm?.setPrimaryClip(ClipData.newPlainText("Palette", text))
                }
                null
            })

            asyncFunction("storageGet", AsyncFunctionBinding { args ->
                if ("storage" !in permissions) {
                    throw SecurityException("Plugin missing 'storage' permission in manifest.json")
                }
                val key = args.getOrNull(0)?.toString() ?: return@AsyncFunctionBinding null
                val raw = storagePrefs.getString(key, null) ?: return@AsyncFunctionBinding null
                SecureCrypto.decrypt(raw)
            })

            asyncFunction("storageSet", AsyncFunctionBinding { args ->
                if ("storage" !in permissions) {
                    throw SecurityException("Plugin missing 'storage' permission in manifest.json")
                }
                val key = args.getOrNull(0)?.toString() ?: return@AsyncFunctionBinding null
                val value = args.getOrNull(1)?.toString().orEmpty()
                val encoded = if (encryptStorage) SecureCrypto.encrypt(value) else value
                storagePrefs.edit().putString(key, encoded).apply()
                null
            })

            asyncFunction("mediaControl", AsyncFunctionBinding { args ->
                if ("system" !in permissions) {
                    throw SecurityException("Plugin missing 'system' permission in manifest.json")
                }
                val cmd = args.getOrNull(0)?.toString().orEmpty()
                performMediaControl(cmd)
                null
            })

            asyncFunction("getDeviceInfo", AsyncFunctionBinding {
                if ("system" !in permissions) {
                    throw SecurityException("Plugin missing 'system' permission in manifest.json")
                }
                PluginJson.encodeToString(collectDeviceInfo())
            })

            asyncFunction("getRecentFiles", AsyncFunctionBinding { args ->
                if ("system" !in permissions) {
                    throw SecurityException("Plugin missing 'system' permission in manifest.json")
                }
                val limit = args.getOrNull(0)?.toString()?.toIntOrNull()?.coerceIn(1, 50) ?: 25
                PluginJson.encodeToString(collectRecentFiles(limit))
            })

            asyncFunction("openLocalFile", AsyncFunctionBinding { args ->
                if ("system" !in permissions) {
                    throw SecurityException("Plugin missing 'system' permission in manifest.json")
                }
                val path = args.getOrNull(0)?.toString().orEmpty()
                val mime = args.getOrNull(1)?.toString()?.ifBlank { null }
                openLocalFile(path, mime)
                null
            })

            asyncFunction("openUrls", AsyncFunctionBinding { args ->
                if ("system" !in permissions) {
                    throw SecurityException("Plugin missing 'system' permission in manifest.json")
                }
                val urlsJson = args.getOrNull(0)?.toString().orEmpty()
                val urls = try {
                    PluginJson.decodeFromString<List<String>>(urlsJson)
                } catch (_: Exception) {
                    emptyList()
                }
                withContext(Dispatchers.Main) {
                    val launchOpts = ActivityOptions.makeBasic()
                        .setLaunchDisplayId(activeDisplayIdProvider())
                        .toBundle()
                    for (url in urls.take(6)) {
                        if (!SecurityGuardrails.isSafeExternalUrl(url, webOnly = true)) continue
                        try {
                            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                            }
                            context.startActivity(intent, launchOpts)
                        } catch (_: Exception) {
                            // Continue opening remaining URLs
                        }
                    }
                }
                null
            })

            function("toast", FunctionBinding { args ->
                val title = args.getOrNull(0)?.toString().orEmpty()
                val style = args.getOrNull(1)?.toString() ?: "success"
                if (title.isNotBlank()) {
                    onToast(title, style == "failure")
                }
                null
            })
        }
    }

    private fun performMediaControl(command: String) {
        val am = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
        when (command) {
            "play_pause" -> dispatchMediaKey(am, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE)
            "next" -> dispatchMediaKey(am, KeyEvent.KEYCODE_MEDIA_NEXT)
            "previous" -> dispatchMediaKey(am, KeyEvent.KEYCODE_MEDIA_PREVIOUS)
            "vol_up" -> am.adjustStreamVolume(
                AudioManager.STREAM_MUSIC,
                AudioManager.ADJUST_RAISE,
                AudioManager.FLAG_SHOW_UI
            )
            "vol_down" -> am.adjustStreamVolume(
                AudioManager.STREAM_MUSIC,
                AudioManager.ADJUST_LOWER,
                AudioManager.FLAG_SHOW_UI
            )
            "mute" -> am.adjustStreamVolume(
                AudioManager.STREAM_MUSIC,
                AudioManager.ADJUST_TOGGLE_MUTE,
                AudioManager.FLAG_SHOW_UI
            )
        }
    }

    private fun dispatchMediaKey(am: AudioManager, keyCode: Int) {
        val now = SystemClock.uptimeMillis()
        am.dispatchMediaKeyEvent(KeyEvent(now, now, KeyEvent.ACTION_DOWN, keyCode, 0))
        am.dispatchMediaKeyEvent(KeyEvent(now, now, KeyEvent.ACTION_UP, keyCode, 0))
    }

    private fun collectDeviceInfo(): DeviceInfoDto {
        val bm = context.getSystemService(Context.BATTERY_SERVICE) as? BatteryManager
        val batteryPct = bm?.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY) ?: -1
        val isCharging = bm?.isCharging ?: false

        val statFs = try {
            StatFs(Environment.getExternalStorageDirectory().path)
        } catch (_: Exception) {
            StatFs(context.filesDir.path)
        }
        val freeStorage = statFs.availableBytes
        val totalStorage = statFs.totalBytes

        val am = context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
        val memInfo = ActivityManager.MemoryInfo()
        am?.getMemoryInfo(memInfo)

        val dm = try {
            val dispMgr = context.getSystemService(Context.DISPLAY_SERVICE) as? DisplayManager
            val activeDisplay = dispMgr?.getDisplay(activeDisplayIdProvider())
            if (activeDisplay != null) {
                context.createDisplayContext(activeDisplay).resources.displayMetrics
            } else {
                context.resources.displayMetrics
            }
        } catch (_: Exception) {
            context.resources.displayMetrics
        }
        val networkType = detectNetworkType()

        return DeviceInfoDto(
            batteryPct = batteryPct,
            isCharging = isCharging,
            freeStorageBytes = freeStorage,
            totalStorageBytes = totalStorage,
            freeRamBytes = memInfo.availMem,
            totalRamBytes = memInfo.totalMem,
            screenWidth = dm.widthPixels,
            screenHeight = dm.heightPixels,
            densityDpi = dm.densityDpi,
            androidVersion = "Android ${Build.VERSION.RELEASE} (API ${Build.VERSION.SDK_INT})",
            deviceModel = "${Build.MANUFACTURER} ${Build.MODEL}".trim(),
            networkType = networkType
        )
    }

    private fun detectNetworkType(): String {
        return try {
            val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
                ?: return "Unknown"
            val caps = cm.getNetworkCapabilities(cm.activeNetwork) ?: return "Offline"
            when {
                caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "Wi-Fi"
                caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) -> "Ethernet"
                caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "Cellular"
                caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN) -> "VPN"
                else -> "Connected"
            }
        } catch (_: Exception) {
            "Unknown"
        }
    }

    private fun collectRecentFiles(limit: Int): List<RecentFileDto> {
        val root = Environment.getExternalStorageDirectory() ?: return emptyList()
        if (!root.exists() || !root.canRead()) return emptyList()
        val rootPath = root.absolutePath.trimEnd('/')

        val candidateDirs = listOf(
            File(root, "Download"),
            File(root, "Downloads"),
            File(root, "Pictures/Screenshots"),
            File(root, "DCIM/Screenshots"),
            File(root, "Documents"),
            File(root, "Recordings"),
            File(root, "Music")
        ).filter { it.isDirectory && it.canRead() }.distinctBy { it.absolutePath }

        val collected = mutableListOf<File>()
        for (dir in candidateDirs) {
            val files = try {
                dir.listFiles()
            } catch (_: Exception) {
                null
            } ?: continue
            for (f in files) {
                if (f.isFile && !f.name.startsWith(".")) {
                    collected.add(f)
                }
            }
        }

        return collected
            .sortedByDescending { it.lastModified() }
            .take(limit)
            .map { file ->
                val ext = file.extension.lowercase(Locale.US)
                val mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext) ?: "*/*"
                RecentFileDto(
                    name = file.name,
                    path = file.absolutePath,
                    relativePath = file.absolutePath.removePrefix(rootPath).trimStart('/'),
                    sizeBytes = file.length(),
                    lastModifiedMs = file.lastModified(),
                    mimeType = mime
                )
            }
    }

    private suspend fun openLocalFile(path: String, mimeType: String?) {
        if (path.isBlank()) return
        withContext(Dispatchers.Main) {
            try {
                val file = File(path)
                val extRoot = Environment.getExternalStorageDirectory()?.canonicalPath ?: return@withContext
                val canonical = file.canonicalPath
                if (canonical != extRoot && !canonical.startsWith("$extRoot/")) {
                    return@withContext
                }
                val uri = FileProvider.getUriForFile(
                    context,
                    "${context.packageName}.fileprovider",
                    file
                )
                val ext = file.extension.lowercase(Locale.US)
                val resolvedMime = mimeType
                    ?: MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext)
                    ?: "*/*"
                val intent = Intent(Intent.ACTION_VIEW).apply {
                    setDataAndType(uri, resolvedMime)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                val launchOpts = ActivityOptions.makeBasic()
                    .setLaunchDisplayId(activeDisplayIdProvider())
                    .toBundle()
                context.startActivity(intent, launchOpts)
            } catch (_: Exception) {
                // Ignore if no viewer app is installed
            }
        }
    }

    private fun readBoundedUtf8(body: okhttp3.ResponseBody?, maxBytes: Int): String {
        if (body == null) return ""
        val source = body.source()
        source.request(maxBytes.toLong() + 1L)
        val buffer = source.buffer
        val bytesToRead = minOf(buffer.size, maxBytes.toLong())
        return buffer.clone().readUtf8(bytesToRead)
    }

    private fun quoteJs(value: String): String {
        return PluginJson.encodeToString(value)
    }

    companion object {
        private const val EXECUTION_TIMEOUT_MS = 5_000L
        private const val MAX_REDIRECT_HOPS = 3
        private const val MAX_RESPONSE_BYTES = 2 * 1024 * 1024

        val SENSITIVE_STORAGE_PLUGINS = setOf(
            "clipboard-history",
            "quick-notes",
            "quick-contacts",
            "expense-splitter",
            "quick-replies",
            "text-snippets",
            "reading-list"
        )

        fun storagePrefsName(pluginId: String): String {
            return "gbook_plugin_storage_${pluginId.replace(Regex("[^a-zA-Z0-9_-]"), "_")}"
        }

        private val HOST_JS_SHIM = """
            globalThis.host = {
                async fetch(url, init) {
                    const method = (init && init.method) ? String(init.method) : "GET";
                    const headersJson = (init && init.headers) ? JSON.stringify(init.headers) : "{}";
                    const body = (init && init.body !== undefined && init.body !== null) ? String(init.body) : "";
                    const raw = await __gbookNative.fetchRaw(String(url), method, headersJson, body);
                    const parsed = JSON.parse(raw);
                    return {
                        status: parsed.status,
                        async text() { return parsed.body; },
                        async json() { return JSON.parse(parsed.body); }
                    };
                },
                clipboard: {
                    async readText() {
                        const val = await __gbookNative.clipboardRead();
                        return val ? String(val) : "";
                    },
                    async writeText(text) {
                        await __gbookNative.clipboardWrite(String(text));
                    }
                },
                storage: {
                    async get(key) {
                        const val = await __gbookNative.storageGet(String(key));
                        return (val === null || val === undefined) ? null : String(val);
                    },
                    async set(key, value) {
                        await __gbookNative.storageSet(String(key), String(value));
                    }
                },
                system: {
                    async mediaControl(command) {
                        await __gbookNative.mediaControl(String(command));
                    },
                    async getDeviceInfo() {
                        const raw = await __gbookNative.getDeviceInfo();
                        return JSON.parse(raw);
                    },
                    async getRecentFiles(limit) {
                        const raw = await __gbookNative.getRecentFiles(limit ? Number(limit) : 25);
                        return JSON.parse(raw);
                    },
                    async openLocalFile(path, mimeType) {
                        await __gbookNative.openLocalFile(String(path), mimeType ? String(mimeType) : "");
                    },
                    async openUrls(urls) {
                        await __gbookNative.openUrls(JSON.stringify(Array.isArray(urls) ? urls : []));
                    }
                },
                toast(title, style) {
                    __gbookNative.toast(String(title), style ? String(style) : "success");
                }
            };
            void 0;
        """.trimIndent()
    }
}
