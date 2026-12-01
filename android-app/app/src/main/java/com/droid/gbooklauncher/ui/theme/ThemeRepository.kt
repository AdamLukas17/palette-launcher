package com.droid.gbooklauncher.ui.theme

import android.content.Context
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

interface ThemeStore {
    val themeConfig: StateFlow<PaletteThemeConfig>
    fun update(transform: (PaletteThemeConfig) -> PaletteThemeConfig)
    fun applyPreset(preset: ThemePreset)
    fun reset()
}

class InMemoryThemeStore(
    initial: PaletteThemeConfig = PaletteThemeConfig()
) : ThemeStore {
    private val _themeConfig = MutableStateFlow(initial.clamped())
    override val themeConfig: StateFlow<PaletteThemeConfig> = _themeConfig.asStateFlow()

    override fun update(transform: (PaletteThemeConfig) -> PaletteThemeConfig) {
        _themeConfig.value = transform(_themeConfig.value).clamped()
    }

    override fun applyPreset(preset: ThemePreset) {
        val currentIconColors = _themeConfig.value.categoryIconColors
        val currentSavedPalettes = _themeConfig.value.savedIconPalettes
        _themeConfig.value = PaletteThemeConfig.forPreset(preset)
            .copy(
                categoryIconColors = currentIconColors,
                savedIconPalettes = currentSavedPalettes
            )
            .clamped()
    }

    override fun reset() {
        _themeConfig.value = PaletteThemeConfig()
    }
}

class AndroidThemeRepository(
    context: Context
) : ThemeStore {

    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
        coerceInputValues = true
    }

    private val _themeConfig = MutableStateFlow(loadSaved())
    override val themeConfig: StateFlow<PaletteThemeConfig> = _themeConfig.asStateFlow()

    override fun update(transform: (PaletteThemeConfig) -> PaletteThemeConfig) {
        val updated = transform(_themeConfig.value).clamped()
        _themeConfig.value = updated
        persist(updated)
    }

    override fun applyPreset(preset: ThemePreset) {
        val currentIconColors = _themeConfig.value.categoryIconColors
        val currentSavedPalettes = _themeConfig.value.savedIconPalettes
        val next = PaletteThemeConfig.forPreset(preset)
            .copy(
                categoryIconColors = currentIconColors,
                savedIconPalettes = currentSavedPalettes
            )
            .clamped()
        _themeConfig.value = next
        persist(next)
    }

    override fun reset() {
        val defaults = PaletteThemeConfig()
        _themeConfig.value = defaults
        persist(defaults)
    }

    private fun loadSaved(): PaletteThemeConfig {
        val raw = prefs.getString(KEY_THEME_JSON, null) ?: return PaletteThemeConfig()
        return try {
            json.decodeFromString<PaletteThemeConfig>(raw).clamped()
        } catch (_: Exception) {
            PaletteThemeConfig()
        }
    }

    private fun persist(config: PaletteThemeConfig) {
        try {
            prefs.edit().putString(KEY_THEME_JSON, json.encodeToString(config)).apply()
        } catch (_: Exception) {
            // Ignore serialization errors
        }
    }

    companion object {
        private const val PREFS_NAME = "palette_theme_prefs"
        private const val KEY_THEME_JSON = "theme_config_v1"
    }
}
