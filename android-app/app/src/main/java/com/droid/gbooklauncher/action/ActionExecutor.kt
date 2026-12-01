package com.droid.gbooklauncher.action

import android.app.Activity
import android.app.ActivityOptions
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.Environment
import android.provider.DocumentsContract
import android.provider.Settings
import android.view.Display
import androidx.core.content.FileProvider
import com.droid.gbooklauncher.colorpicker.ColorPickerOverlayActivity
import com.droid.gbooklauncher.colorpicker.ScreenRulerOverlayActivity
import com.droid.gbooklauncher.model.ActionTarget
import com.droid.gbooklauncher.security.SecurityGuardrails
import java.io.File

data class ActionOutcome(
    val succeeded: Boolean,
    val shouldDismissWindow: Boolean = false,
    val toastMessage: String? = null,
    val isError: Boolean = false
)

interface ActionPerformer {
    fun perform(target: ActionTarget): ActionOutcome
}

class AndroidActionExecutor(
    private val context: Context
) : ActionPerformer {

    override fun perform(target: ActionTarget): ActionOutcome {
        return when (target) {
            is ActionTarget.OpenUrl -> openUrl(target.url)
            is ActionTarget.CopyText -> copyToClipboard(target.text, target.toastMessage)
            is ActionTarget.LaunchApp -> launchApp(target.packageName, target.adjacentWindow)
            is ActionTarget.OpenAppInfo -> openAppInfo(target.packageName)
            is ActionTarget.OpenIntent -> openIntent(target.action, target.dataUri, target.mimeType, target.extras)
            is ActionTarget.ShareFile -> shareFile(target.uriString, target.mimeType, target.title)
            is ActionTarget.OpenLocalFile -> openLocalFile(target.absolutePath, target.mimeType)
            is ActionTarget.ShareLocalFile -> shareLocalFile(target.absolutePath, target.mimeType, target.title)
            is ActionTarget.OpenLocalFolder -> openLocalFolder(target.relativePath, target.absolutePath)
            is ActionTarget.OpenAllFilesSettings -> openAllFilesSettings()
            else -> ActionOutcome(succeeded = false, toastMessage = "Unsupported action", isError = true)
        }
    }

    private fun activeDisplayId(): Int {
        return try {
            val activityDisplay = (context as? Activity)?.display
            activityDisplay?.displayId ?: Display.DEFAULT_DISPLAY
        } catch (_: Exception) {
            Display.DEFAULT_DISPLAY
        }
    }

    private fun activeDisplayOptions(displayId: Int = activeDisplayId()): Bundle {
        return ActivityOptions.makeBasic()
            .setLaunchDisplayId(displayId)
            .toBundle()
    }

    private fun startOnActiveDisplay(intent: Intent, displayId: Int = activeDisplayId()) {
        context.startActivity(intent, activeDisplayOptions(displayId))
    }

    private fun openUrl(url: String): ActionOutcome {
        if (!SecurityGuardrails.isSafeExternalUrl(url)) {
            return ActionOutcome(
                succeeded = false,
                toastMessage = "Blocked unsafe URL scheme",
                isError = true
            )
        }
        return try {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startOnActiveDisplay(intent)
            ActionOutcome(succeeded = true, shouldDismissWindow = true)
        } catch (e: Exception) {
            ActionOutcome(
                succeeded = false,
                toastMessage = "Cannot open URL: ${e.message}",
                isError = true
            )
        }
    }

    private fun copyToClipboard(text: String, toast: String): ActionOutcome {
        return try {
            val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            cm.setPrimaryClip(ClipData.newPlainText("Palette", text))
            ActionOutcome(
                succeeded = true,
                shouldDismissWindow = false,
                toastMessage = toast
            )
        } catch (e: Exception) {
            ActionOutcome(
                succeeded = false,
                toastMessage = "Clipboard error: ${e.message}",
                isError = true
            )
        }
    }

    private fun launchApp(packageName: String, adjacentWindow: Boolean): ActionOutcome {
        return try {
            val launchIntent = context.packageManager.getLaunchIntentForPackage(packageName)
                ?: return ActionOutcome(
                    succeeded = false,
                    toastMessage = "App cannot be launched",
                    isError = true
                )

            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            if (adjacentWindow) {
                launchIntent.addFlags(
                    Intent.FLAG_ACTIVITY_LAUNCH_ADJACENT or Intent.FLAG_ACTIVITY_MULTIPLE_TASK
                )
            }
            startOnActiveDisplay(launchIntent)
            ActionOutcome(succeeded = true, shouldDismissWindow = true)
        } catch (e: Exception) {
            ActionOutcome(
                succeeded = false,
                toastMessage = "Failed to launch app: ${e.message}",
                isError = true
            )
        }
    }

    private fun openAppInfo(packageName: String): ActionOutcome {
        return try {
            val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.fromParts("package", packageName, null)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startOnActiveDisplay(intent)
            ActionOutcome(succeeded = true, shouldDismissWindow = true)
        } catch (e: Exception) {
            ActionOutcome(
                succeeded = false,
                toastMessage = "Cannot open App Info",
                isError = true
            )
        }
    }

    private fun openIntent(
        action: String,
        dataUri: String?,
        mimeType: String?,
        extras: Map<String, Any>
    ): ActionOutcome {
        if (!SecurityGuardrails.isSafeIntent(action, dataUri)) {
            return ActionOutcome(
                succeeded = false,
                toastMessage = "Blocked restricted intent action",
                isError = true
            )
        }
        if (action == ScreenRulerOverlayActivity.ACTION_MEASURE_SCREEN) {
            return try {
                val displayId = activeDisplayId()
                val rulerIntent = Intent(context, ScreenRulerOverlayActivity::class.java).apply {
                    this.action = action
                    putExtra(ScreenRulerOverlayActivity.EXTRA_DISPLAY_ID, displayId)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                startOnActiveDisplay(rulerIntent, displayId)
                ActionOutcome(succeeded = true, shouldDismissWindow = true)
            } catch (e: Exception) {
                ActionOutcome(
                    succeeded = false,
                    toastMessage = "Unable to start Pixel Ruler: ${e.message}",
                    isError = true
                )
            }
        }

        if (action == ColorPickerOverlayActivity.ACTION_PICK_SCREEN_COLOR ||
            action == ColorPickerOverlayActivity.ACTION_PICK_IMAGE_COLOR
        ) {
            return try {
                val displayId = activeDisplayId()
                val pickerIntent = Intent(context, ColorPickerOverlayActivity::class.java).apply {
                    this.action = action
                    putExtra(ColorPickerOverlayActivity.EXTRA_DISPLAY_ID, displayId)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                startOnActiveDisplay(pickerIntent, displayId)
                ActionOutcome(succeeded = true, shouldDismissWindow = true)
            } catch (e: Exception) {
                ActionOutcome(
                    succeeded = false,
                    toastMessage = "Unable to start Color Picker: ${e.message}",
                    isError = true
                )
            }
        }

        return try {
            val intent = Intent(action).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
                if (!dataUri.isNullOrBlank() && !mimeType.isNullOrBlank()) {
                    setDataAndType(Uri.parse(dataUri), mimeType)
                } else if (!dataUri.isNullOrBlank()) {
                    data = Uri.parse(dataUri)
                } else if (!mimeType.isNullOrBlank()) {
                    type = mimeType
                } else if (action == Intent.ACTION_SEND && extras.containsKey(Intent.EXTRA_TEXT)) {
                    type = "text/plain"
                }

                for ((key, value) in extras) {
                    when (value) {
                        is Boolean -> putExtra(key, value)
                        is Int -> putExtra(key, value)
                        is Long -> putExtra(key, value)
                        is Double -> putExtra(key, value)
                        is Float -> putExtra(key, value)
                        else -> putExtra(key, value.toString())
                    }
                }
            }
            if (action == Intent.ACTION_SEND) {
                val chooser = Intent.createChooser(intent, "Share").apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                startOnActiveDisplay(chooser)
            } else {
                startOnActiveDisplay(intent)
            }
            ActionOutcome(succeeded = true, shouldDismissWindow = true)
        } catch (e: Exception) {
            ActionOutcome(
                succeeded = false,
                toastMessage = "No app available to handle action",
                isError = true
            )
        }
    }

    private fun shareFile(uriString: String, mimeType: String, title: String): ActionOutcome {
        return try {
            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                type = mimeType
                putExtra(Intent.EXTRA_STREAM, Uri.parse(uriString))
                putExtra(Intent.EXTRA_SUBJECT, title)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            val chooser = Intent.createChooser(sendIntent, "Share $title").apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startOnActiveDisplay(chooser)
            ActionOutcome(succeeded = true, shouldDismissWindow = true)
        } catch (e: Exception) {
            ActionOutcome(
                succeeded = false,
                toastMessage = "Unable to share file",
                isError = true
            )
        }
    }

    private fun isInsideExternalStorage(file: File): Boolean {
        return try {
            val extRoot = Environment.getExternalStorageDirectory()?.canonicalPath ?: return false
            val canonical = file.canonicalPath
            canonical == extRoot || canonical.startsWith("$extRoot/")
        } catch (_: Exception) {
            false
        }
    }

    private fun openLocalFile(absolutePath: String, mimeType: String): ActionOutcome {
        return try {
            val file = File(absolutePath)
            if (!isInsideExternalStorage(file)) {
                return ActionOutcome(
                    succeeded = false,
                    toastMessage = "Blocked opening file outside shared storage",
                    isError = true
                )
            }
            val contentUri = FileProvider.getUriForFile(
                context,
                "${context.packageName}.fileprovider",
                file
            )
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(contentUri, mimeType)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            startOnActiveDisplay(intent)
            ActionOutcome(succeeded = true, shouldDismissWindow = true)
        } catch (e: Exception) {
            ActionOutcome(
                succeeded = false,
                toastMessage = "No app found to open this file",
                isError = true
            )
        }
    }

    private fun shareLocalFile(absolutePath: String, mimeType: String, title: String): ActionOutcome {
        return try {
            val file = File(absolutePath)
            if (!isInsideExternalStorage(file)) {
                return ActionOutcome(
                    succeeded = false,
                    toastMessage = "Blocked sharing file outside shared storage",
                    isError = true
                )
            }
            val contentUri = FileProvider.getUriForFile(
                context,
                "${context.packageName}.fileprovider",
                file
            )
            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                type = mimeType
                putExtra(Intent.EXTRA_STREAM, contentUri)
                putExtra(Intent.EXTRA_SUBJECT, title)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            val chooser = Intent.createChooser(sendIntent, "Share $title").apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startOnActiveDisplay(chooser)
            ActionOutcome(succeeded = true, shouldDismissWindow = true)
        } catch (e: Exception) {
            ActionOutcome(
                succeeded = false,
                toastMessage = "Unable to share file",
                isError = true
            )
        }
    }

    private fun openLocalFolder(relativePath: String, absolutePath: String): ActionOutcome {
        val cleanRel = relativePath.trim('/')
        // Primary: Open folder directly in Android / Googlebook Files app via DocumentsContract
        try {
            val docId = if (cleanRel.isEmpty()) "primary:" else "primary:$cleanRel"
            val docUri = DocumentsContract.buildDocumentUri(
                "com.android.externalstorage.documents",
                docId
            )
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(docUri, DocumentsContract.Document.MIME_TYPE_DIR)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startOnActiveDisplay(intent)
            return ActionOutcome(succeeded = true, shouldDismissWindow = true)
        } catch (_: Exception) {
            // Fall through to alternative folder intent
        }

        return try {
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(Uri.parse("file://$absolutePath"), "resource/folder")
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startOnActiveDisplay(intent)
            ActionOutcome(succeeded = true, shouldDismissWindow = true)
        } catch (_: Exception) {
            copyToClipboard(absolutePath, "Copied folder path: $absolutePath")
        }
    }

    private fun openAllFilesSettings(): ActionOutcome {
        return try {
            val intent = Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION).apply {
                data = Uri.parse("package:${context.packageName}")
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startOnActiveDisplay(intent)
            ActionOutcome(succeeded = true, shouldDismissWindow = true)
        } catch (_: Exception) {
            try {
                val fallback = Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                startOnActiveDisplay(fallback)
                ActionOutcome(succeeded = true, shouldDismissWindow = true)
            } catch (e: Exception) {
                ActionOutcome(
                    succeeded = false,
                    toastMessage = "Open Settings > Apps > Palette > All files access",
                    isError = true
                )
            }
        }
    }
}
