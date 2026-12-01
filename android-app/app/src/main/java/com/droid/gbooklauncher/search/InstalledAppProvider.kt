package com.droid.gbooklauncher.search

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import com.droid.gbooklauncher.model.ActionTarget
import com.droid.gbooklauncher.model.PaletteAction
import com.droid.gbooklauncher.model.PaletteItem
import com.droid.gbooklauncher.model.ResultCategory
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

data class InstalledAppInfo(
    val label: String,
    val packageName: String
)

interface AppSearchProvider {
    suspend fun search(query: String, limit: Int = 8): List<PaletteItem>
    suspend fun refreshIndex()
}

class AndroidAppSearchProvider(
    private val context: Context
) : AppSearchProvider {

    @Volatile
    private var cachedApps: List<InstalledAppInfo> = emptyList()

    @Volatile
    private var lastRefreshUptimeMs: Long = 0L

    override suspend fun refreshIndex() = refreshIndex(force = false)

    suspend fun refreshIndex(force: Boolean) = withContext(Dispatchers.IO) {
        val now = android.os.SystemClock.uptimeMillis()
        if (!force && cachedApps.isNotEmpty() && (now - lastRefreshUptimeMs) < APP_CACHE_TTL_MS) {
            return@withContext
        }
        try {
            val pm = context.packageManager
            val intent = Intent(Intent.ACTION_MAIN).apply {
                addCategory(Intent.CATEGORY_LAUNCHER)
            }
            val resolveInfos = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.TIRAMISU) {
                pm.queryIntentActivities(
                    intent,
                    PackageManager.ResolveInfoFlags.of(PackageManager.MATCH_ALL.toLong())
                )
            } else {
                @Suppress("DEPRECATION")
                pm.queryIntentActivities(intent, PackageManager.MATCH_ALL)
            }
            val selfPkg = context.packageName
            cachedApps = resolveInfos
                .asSequence()
                .mapNotNull { info ->
                    val pkg = info.activityInfo?.packageName ?: return@mapNotNull null
                    if (pkg == selfPkg) return@mapNotNull null
                    val label = info.loadLabel(pm).toString().trim()
                    if (label.isEmpty()) return@mapNotNull null
                    InstalledAppInfo(label = label, packageName = pkg)
                }
                .distinctBy { it.packageName }
                .sortedBy { it.label.lowercase() }
                .toList()
            lastRefreshUptimeMs = android.os.SystemClock.uptimeMillis()
        } catch (_: Exception) {
            // Keep existing app index if PackageManager query fails
        }
    }

    override suspend fun search(query: String, limit: Int): List<PaletteItem> {
        val trimmed = query.trim()
        if (trimmed.isEmpty()) return emptyList()

        if (cachedApps.isEmpty()) {
            refreshIndex()
        }

        return cachedApps
            .asSequence()
            .mapNotNull { app ->
                val nameScore = FuzzyMatcher.score(trimmed, app.label)
                val pkgScore = FuzzyMatcher.score(trimmed, app.packageName)?.let { (it * 0.72).toInt() }
                val best = listOfNotNull(nameScore, pkgScore).maxOrNull() ?: return@mapNotNull null
                app to best
            }
            .sortedByDescending { it.second }
            .take(limit)
            .map { (app, score) -> app.toPaletteItem(score) }
            .toList()
    }

    companion object {
        private const val APP_CACHE_TTL_MS = 5 * 60_000L

        fun InstalledAppInfo.toPaletteItem(score: Int): PaletteItem {
            return PaletteItem(
                id = "app-$packageName",
                title = label,
                subtitle = packageName,
                category = ResultCategory.APP,
                score = score + 80,
                accessories = listOf("App"),
                appPackageName = packageName,
                iconKey = "apps",
                actions = listOf(
                    PaletteAction(
                        title = "Open $label",
                        shortcut = "↵",
                        target = ActionTarget.LaunchApp(packageName = packageName, adjacentWindow = false)
                    ),
                    PaletteAction(
                        title = "Open in Split Screen / New Window",
                        shortcut = "Ctrl+W",
                        target = ActionTarget.LaunchApp(packageName = packageName, adjacentWindow = true)
                    ),
                    PaletteAction(
                        title = "Open App Info",
                        shortcut = "Ctrl+I",
                        target = ActionTarget.OpenAppInfo(packageName = packageName)
                    ),
                    PaletteAction(
                        title = "Copy Package ID",
                        shortcut = "Ctrl+C",
                        target = ActionTarget.CopyText(packageName, "Copied $packageName")
                    )
                )
            )
        }
    }
}
