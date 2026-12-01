package com.droid.gbooklauncher.model

enum class ResultCategory(val label: String) {
    CALCULATOR("Instant"),
    PLUGIN("Plugin"),
    COMMAND("Command"),
    APP("App"),
    FILE("File"),
    WEB_BANG("Web"),
    SYSTEM_ACTION("System"),
    SHORTCUT("Shortcut")
}

enum class BuiltInCommand {
    RELOAD_PLUGINS,
    OPEN_PLUGIN_MANAGER,
    OPEN_THEME_EDITOR,
    OPEN_SHORTCUTS,
    PICK_EXTENSIONS_FOLDER,
    EXPORT_BACKUP,
    IMPORT_BACKUP
}

sealed interface ActionTarget {
    data class OpenUrl(val url: String) : ActionTarget
    data class CopyText(
        val text: String,
        val toastMessage: String = "Copied to clipboard"
    ) : ActionTarget

    data class LaunchApp(
        val packageName: String,
        val adjacentWindow: Boolean = false
    ) : ActionTarget

    data class OpenAppInfo(val packageName: String) : ActionTarget

    data class OpenIntent(
        val action: String,
        val dataUri: String? = null,
        val mimeType: String? = null,
        val extras: Map<String, Any> = emptyMap()
    ) : ActionTarget

    data class ShareFile(
        val uriString: String,
        val mimeType: String,
        val title: String
    ) : ActionTarget

    data class OpenLocalFile(
        val absolutePath: String,
        val mimeType: String
    ) : ActionTarget

    data class ShareLocalFile(
        val absolutePath: String,
        val mimeType: String,
        val title: String
    ) : ActionTarget

    data class OpenLocalFolder(
        val relativePath: String,
        val absolutePath: String
    ) : ActionTarget

    data object OpenAllFilesSettings : ActionTarget

    data class EnterPlugin(
        val pluginId: String,
        val initialQuery: String = ""
    ) : ActionTarget

    data class PluginCallback(
        val pluginId: String,
        val handlerId: String
    ) : ActionTarget

    data class ToggleFavoritePlugin(val pluginId: String) : ActionTarget

    data class OpenQuickKeyEditor(val pluginId: String) : ActionTarget

    data class ClearPluginShortcuts(val pluginId: String) : ActionTarget

    data class OpenPluginInSettings(
        val pluginId: String,
        val filterQuery: String
    ) : ActionTarget

    data class RunBuiltInCommand(val command: BuiltInCommand) : ActionTarget
}

data class PaletteAction(
    val title: String,
    val shortcut: String? = null,
    val target: ActionTarget
)

data class FilePreviewInfo(
    val absolutePath: String? = null,
    val contentUri: String? = null,
    val mimeType: String = "*/*",
    val isDirectory: Boolean = false
)

data class PaletteItem(
    val id: String,
    val title: String,
    val subtitle: String? = null,
    val category: ResultCategory,
    val score: Int = 0,
    val accessories: List<String> = emptyList(),
    val detailMarkdown: String? = null,
    val filePreview: FilePreviewInfo? = null,
    val colorSwatchArgb: Long? = null,
    val appPackageName: String? = null,
    val iconKey: String? = null,
    val autocompleteText: String? = null,
    val actions: List<PaletteAction> = emptyList()
)

data class ToastMessage(
    val title: String,
    val isError: Boolean = false,
    val id: Long = System.nanoTime()
)
