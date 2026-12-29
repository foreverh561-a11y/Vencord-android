// SPDX-License-Identifier: GPL-3.0-or-later
package dev.vencord.android

import android.Manifest
import android.app.Activity
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager.PERMISSION_GRANTED
import android.graphics.Bitmap
import android.graphics.Color
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.webkit.ConsoleMessage
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebView
import dev.vencord.android.runtime.PickerPolicy
import dev.vencord.android.runtime.RuntimePolicy

private const val MEDIA = 1
private const val DOCUMENT = 2
private val permissions = mapOf(
    PermissionRequest.RESOURCE_AUDIO_CAPTURE to Manifest.permission.RECORD_AUDIO,
    PermissionRequest.RESOURCE_VIDEO_CAPTURE to Manifest.permission.CAMERA
)

internal class DiscordChromeClient(private val activity: MainActivity) : WebChromeClient() {
    private var media: PermissionRequest? = null
    private var prompt: AlertDialog? = null
    private var requestingPermissions = false
    private var pickerPrompt: AlertDialog? = null
    private var picking = false
    private var picker: ValueCallback<Array<Uri>>? = null
    private var fullscreen: View? = null
    private var fullscreenCallback: CustomViewCallback? = null

    // WebView's stock poster is a large play glyph, even for background videos.
    // Use a transparent poster; Discord can still supply its own poster image.
    override fun getDefaultVideoPoster(): Bitmap =
        Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888)

    override fun onShowCustomView(view: View, callback: CustomViewCallback) {
        if (fullscreen != null || activity.isFinishing || activity.isDestroyed) {
            callback.onCustomViewHidden()
            return
        }
        val root = activity.findViewById<FrameLayout>(R.id.content)
        (view.parent as? ViewGroup)?.removeView(view)
        fullscreen = view
        fullscreenCallback = callback
        view.setBackgroundColor(Color.BLACK)
        root.addView(view, FrameLayout.LayoutParams(-1, -1))
    }

    override fun onHideCustomView() { exitFullscreen() }

    fun exitFullscreen(): Boolean {
        val view = fullscreen ?: return false
        fullscreen = null
        (view.parent as? ViewGroup)?.removeView(view)
        val callback = fullscreenCallback
        fullscreenCallback = null
        callback?.onCustomViewHidden()
        return true
    }

    // Do not forward Discord or plugin console output to logcat.
    override fun onConsoleMessage(message: ConsoleMessage) = true

    override fun onPermissionRequest(request: PermissionRequest) {
        val resources = request.resources
        if (requestingPermissions || media != null || !RuntimePolicy.isDiscord(request.origin.toString()) ||
            resources.isEmpty() || resources.any { it !in permissions }) {
            request.deny()
            return
        }
        media = request
        val label = when {
            resources.size > 1 -> R.string.both
            resources.first() == PermissionRequest.RESOURCE_VIDEO_CAPTURE -> R.string.camera
            else -> R.string.microphone
        }
        prompt = AlertDialog.Builder(activity)
            .setMessage(activity.getString(R.string.allow_media, activity.getString(label)))
            .setPositiveButton(R.string.allow) { _, _ ->
                val missing = resources.map { permissions.getValue(it) }
                    .filter { activity.checkSelfPermission(it) != PERMISSION_GRANTED }
                if (missing.isEmpty()) finishMedia(true)
                else {
                    requestingPermissions = true
                    activity.requestPermissions(missing.toTypedArray(), MEDIA)
                }
            }
            .setNegativeButton(android.R.string.cancel) { _, _ -> finishMedia(false) }
            .setOnCancelListener { finishMedia(false) }
            .show()
    }

    override fun onPermissionRequestCanceled(request: PermissionRequest) {
        if (media !== request) return
        prompt?.dismiss()
        media = null
    }

    fun permissionsResult(code: Int, results: IntArray) {
        if (code != MEDIA) return
        requestingPermissions = false
        finishMedia(results.isNotEmpty() && results.all { it == PERMISSION_GRANTED })
    }

    private fun finishMedia(allowed: Boolean) {
        val request = media ?: return
        media = null
        if (allowed && request.resources.all { activity.checkSelfPermission(permissions.getValue(it)) == PERMISSION_GRANTED })
            request.grant(request.resources)
        else request.deny()
    }

    override fun onShowFileChooser(
        webView: WebView,
        callback: ValueCallback<Array<Uri>>,
        params: FileChooserParams
    ): Boolean {
        if (picking || picker != null || !RuntimePolicy.isDiscord(webView.url.orEmpty()) ||
            params.mode !in listOf(FileChooserParams.MODE_OPEN, FileChooserParams.MODE_OPEN_MULTIPLE)) {
            callback.onReceiveValue(null)
            return true
        }
        val types = PickerPolicy.mimeTypes(params.acceptTypes)
        val multiple = params.mode == FileChooserParams.MODE_OPEN_MULTIPLE
        val files = Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(types.singleOrNull() ?: "*/*")
            .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multiple)
        if (types.size > 1) files.putExtra(Intent.EXTRA_MIME_TYPES, types.toTypedArray())
        picker = callback

        val photoType = PickerPolicy.photoType(types)
        if (Build.VERSION.SDK_INT >= 33 && photoType != null) {
            val photos = Intent(MediaStore.ACTION_PICK_IMAGES)
            if (photoType != "*/*") photos.type = photoType
            if (multiple) photos.putExtra(MediaStore.EXTRA_PICK_IMAGES_MAX, minOf(10, MediaStore.getPickImagesMaxLimit()))
            if (types.isEmpty() || "*/*" in types) {
                pickerPrompt = AlertDialog.Builder(activity)
                    .setItems(R.array.upload_sources) { _, index -> launchPicker(if (index == 0) photos else files, files) }
                    .setOnCancelListener { finishPicker(null) }.show()
            } else launchPicker(photos, files)
        } else launchPicker(files, files)
        return true
    }

    private fun launchPicker(intent: Intent, files: Intent) {
        try {
            activity.startActivityForResult(intent, DOCUMENT)
            picking = true
        } catch (_: ActivityNotFoundException) {
            if (intent !== files) return launchPicker(files, files)
            activity.toast(R.string.no_picker)
            finishPicker(null)
        }
    }

    fun activityResult(code: Int, result: Int, data: Intent?) {
        if (code != DOCUMENT) return
        picking = false
        if (picker == null) return
        if (result != Activity.RESULT_OK || data == null) return finishPicker(null)
        // Pass provider URIs straight to WebView without decoding, copying or base64.
        val clip = data.clipData
        val uris = if (clip != null) List(clip.itemCount) { clip.getItemAt(it).uri } else listOfNotNull(data.data)
        val selected = uris.filterNotNull().filter { it.scheme == "content" }.distinct()
        finishPicker(if (selected.isEmpty()) null else selected.toTypedArray())
    }

    private fun finishPicker(uris: Array<Uri>?) {
        pickerPrompt?.dismiss()
        pickerPrompt = null
        val callback = picker
        picker = null
        callback?.onReceiveValue(uris)
    }

    fun cancelPending() {
        prompt?.dismiss()
        finishMedia(false)
        finishPicker(null)
    }
}
