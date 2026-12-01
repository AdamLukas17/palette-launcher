package com.droid.gbooklauncher

import android.content.Context
import com.droid.gbooklauncher.plugin.AndroidPluginRepository
import com.droid.gbooklauncher.search.AndroidAppSearchProvider
import com.droid.gbooklauncher.search.MediaStoreFileSearchProvider
import com.droid.gbooklauncher.security.AndroidPrivacyRepository
import com.droid.gbooklauncher.ui.theme.AndroidThemeRepository
import okhttp3.ConnectionPool
import okhttp3.OkHttpClient
import java.util.concurrent.TimeUnit

/**
 * Process-scoped dependency container holding warm in-memory caches across
 * [LauncherActivity] open/close cycles.
 *
 * Eliminates repeated cold disk reads (63 bundled plugins = 126 files),
 * repeated PackageManager app scans, repeated 8,000-entry FUSE file tree walks,
 * and leaked OkHttpClient thread pools on every Palette launch.
 *
 * Holds strictly `applicationContext` — zero Activity context references.
 */
class PaletteRuntimeContainer private constructor(appContext: Context) {

    val themeRepository = AndroidThemeRepository(appContext)
    val privacyRepository = AndroidPrivacyRepository(appContext)
    val appProvider = AndroidAppSearchProvider(appContext)
    val fileProvider = MediaStoreFileSearchProvider(appContext, privacyRepository)
    val pluginRepository = AndroidPluginRepository(appContext)

    val httpClient: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(4, TimeUnit.SECONDS)
        .readTimeout(4, TimeUnit.SECONDS)
        .writeTimeout(4, TimeUnit.SECONDS)
        .connectionPool(ConnectionPool(2, 30, TimeUnit.SECONDS))
        .build()

    companion object {
        @Volatile
        private var instance: PaletteRuntimeContainer? = null

        fun get(context: Context): PaletteRuntimeContainer {
            return instance ?: synchronized(this) {
                instance ?: PaletteRuntimeContainer(context.applicationContext).also {
                    instance = it
                }
            }
        }
    }
}
