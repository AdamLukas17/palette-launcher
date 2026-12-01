package com.droid.gbooklauncher.plugin

import com.droid.gbooklauncher.model.ActionTarget
import com.droid.gbooklauncher.model.PaletteAction
import com.droid.gbooklauncher.model.PaletteItem
import com.droid.gbooklauncher.model.ResultCategory
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.longOrNull

val PluginJson = Json {
    ignoreUnknownKeys = true
    isLenient = true
    coerceInputValues = true
}

@Serializable
data class PluginPreferenceSchema(
    val key: String,
    val title: String,
    val type: String = "text",
    val required: Boolean = false
)

@Serializable
data class PluginManifest(
    val id: String,
    val name: String,
    val keyword: String,
    val description: String,
    val icon: String? = null,
    val permissions: List<String> = emptyList(),
    val allowedDomains: List<String> = emptyList(),
    val preferences: List<PluginPreferenceSchema> = emptyList()
)

@Serializable
data class PluginActionHandlerDto(
    val type: String,
    val url: String? = null,
    val text: String? = null,
    val action: String? = null,
    val data: String? = null,
    val mimeType: String? = null,
    val extras: Map<String, JsonPrimitive> = emptyMap(),
    val handlerId: String? = null
)

@Serializable
data class PluginActionDto(
    val title: String,
    val shortcut: String? = null,
    val onAction: PluginActionHandlerDto
)

@Serializable
data class PluginListItemDto(
    val id: String,
    val title: String,
    val subtitle: String? = null,
    val accessories: List<String> = emptyList(),
    val detailMarkdown: String? = null,
    val actions: List<PluginActionDto> = emptyList()
)

@Serializable
data class PluginViewResultDto(
    val type: String,
    val items: List<PluginListItemDto> = emptyList(),
    val placeholder: String? = null,
    val markdown: String? = null,
    val actions: List<PluginActionDto> = emptyList(),
    val style: String? = null,
    val title: String? = null
)

@Serializable
data class PluginContextDto(
    val query: String,
    val preferences: Map<String, String> = emptyMap()
)

data class LoadedPlugin(
    val manifest: PluginManifest,
    val scriptCode: String,
    val sourceLabel: String
)

data class PluginReloadSummary(
    val plugins: List<LoadedPlugin>,
    val elapsedMs: Long,
    val sourceDescription: String
)

sealed interface PluginViewResult {
    data class ListView(
        val items: List<PaletteItem>,
        val placeholder: String?
    ) : PluginViewResult

    data class DetailView(
        val markdown: String,
        val actions: List<PaletteAction>
    ) : PluginViewResult

    data class ToastView(
        val title: String,
        val isError: Boolean
    ) : PluginViewResult

    data class ErrorView(
        val message: String
    ) : PluginViewResult
}

fun PluginActionDto.toPaletteAction(pluginId: String): PaletteAction? {
    val target = when (onAction.type) {
        "openUrl" -> onAction.url?.let { ActionTarget.OpenUrl(it) }
        "copy" -> onAction.text?.let { ActionTarget.CopyText(it, "Copied to clipboard") }
        "intent" -> onAction.action?.let { act ->
            val mappedExtras = buildMap<String, Any> {
                for ((k, prim) in onAction.extras) {
                    if (prim.isString) {
                        put(k, prim.content)
                    } else {
                        prim.booleanOrNull?.let { put(k, it) }
                            ?: prim.intOrNull?.let { put(k, it) }
                            ?: prim.longOrNull?.let { put(k, it) }
                            ?: prim.doubleOrNull?.let { put(k, it) }
                            ?: put(k, prim.content)
                    }
                }
            }
            ActionTarget.OpenIntent(
                action = act,
                dataUri = onAction.data,
                mimeType = onAction.mimeType,
                extras = mappedExtras
            )
        }
        "callback" -> onAction.handlerId?.let { ActionTarget.PluginCallback(pluginId, it) }
        else -> null
    } ?: return null

    return PaletteAction(
        title = title,
        shortcut = shortcut,
        target = target
    )
}

fun PluginViewResultDto.toDomain(plugin: LoadedPlugin): PluginViewResult {
    return when (type) {
        "list" -> {
            val mappedItems = items.mapIndexed { idx, dto ->
                PaletteItem(
                    id = "${plugin.manifest.id}:${dto.id}",
                    title = dto.title,
                    subtitle = dto.subtitle,
                    category = ResultCategory.PLUGIN,
                    score = 1000 - idx,
                    accessories = dto.accessories,
                    detailMarkdown = dto.detailMarkdown,
                    iconKey = plugin.manifest.icon ?: "extension",
                    actions = dto.actions.mapNotNull { it.toPaletteAction(plugin.manifest.id) }
                )
            }
            PluginViewResult.ListView(
                items = mappedItems,
                placeholder = placeholder
            )
        }
        "detail" -> {
            PluginViewResult.DetailView(
                markdown = markdown.orEmpty(),
                actions = actions.mapNotNull { it.toPaletteAction(plugin.manifest.id) }
            )
        }
        "toast" -> {
            PluginViewResult.ToastView(
                title = title.orEmpty(),
                isError = style == "failure"
            )
        }
        else -> PluginViewResult.ErrorView("Unsupported plugin result type: $type")
    }
}
