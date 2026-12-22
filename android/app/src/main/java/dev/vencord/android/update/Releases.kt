// SPDX-License-Identifier: GPL-3.0-or-later
package dev.vencord.android.update

import com.google.gson.JsonObject
import com.google.gson.JsonParser
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URI
import java.security.MessageDigest

private const val REPO = "foreverh561-a11y/Vencord-android"
private const val FEED = "https://api.github.com/repos/$REPO/releases?per_page=30"
private const val MAX_APK = 128L * 1024 * 1024
private val tagPattern = Regex("android-v([1-9][0-9]{0,9})")
private val hex = Regex("[0-9a-f]{64}")

internal class UpdateError(message: String) : IOException(message)

internal data class Release(val code: Long, val version: String, val notes: String, val size: Long, val digest: String?) {
    val filename get() = "Vencord-Android-$code.apk"
    val url get() = "https://github.com/$REPO/releases/download/android-v$code/$filename"
}

internal fun parseRelease(json: String): Release? {
    val latest = JsonParser.parseString(json).asJsonArray.mapNotNull {
        val entry = it.asJsonObject
        if (entry["draft"].asBoolean || entry["prerelease"].asBoolean) return@mapNotNull null
        val code = tagPattern.matchEntire(entry["tag_name"].asString)?.groupValues?.get(1)?.toLong()
        if (code == null || code > 2100000000L) return@mapNotNull null
        code to entry
    }.maxByOrNull { it.first } ?: return null
    val (code, entry) = latest
    val filename = "Vencord-Android-$code.apk"
    fun asset(name: String): JsonObject = entry.getAsJsonArray("assets").map { it.asJsonObject }.singleOrNull {
        it["name"].asString == name && it["state"].asString == "uploaded"
    } ?: throw UpdateError("The release is incomplete. Check again later.")
    val apk = asset(filename)
    val size = apk["size"].asLong
    if (size !in 1..MAX_APK || asset("$filename.sha256")["size"].asLong !in 1..512)
        throw UpdateError("Invalid release file size.")
    val digest = apk["digest"]?.takeUnless { it.isJsonNull }?.asString?.removePrefix("sha256:")
    if (digest != null && !hex.matches(digest)) throw UpdateError("Invalid release digest.")
    val version = entry["name"]?.takeUnless { it.isJsonNull }?.asString
        ?.removePrefix("Vencord Android ")?.takeIf { it.matches(Regex("[A-Za-z0-9._-]{1,64}")) } ?: "Build $code"
    val notes = entry["body"]?.takeUnless { it.isJsonNull }?.asString?.trim().orEmpty()
    return Release(code, version, notes.take(12000), size, digest)
}

internal fun trustedUri(uri: URI) = uri.scheme == "https" && uri.rawAuthority in setOf(
    "api.github.com", "github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com"
)

internal fun interface Transport {
    fun read(url: String, consume: (InputStream) -> Unit)
}

internal object Github : Transport {
    override fun read(url: String, consume: (InputStream) -> Unit) {
        var uri = URI(url)
        repeat(5) {
            if (!trustedUri(uri)) throw UpdateError("Unexpected download location.")
            val connection = uri.toURL().openConnection() as HttpURLConnection
            try {
                connection.instanceFollowRedirects = false
                connection.connectTimeout = 15000
                connection.readTimeout = 30000
                connection.useCaches = false
                connection.setRequestProperty("User-Agent", "Vencord-Android-Updater")
                connection.setRequestProperty("Accept-Encoding", "identity")
                when (val status = connection.responseCode) {
                    200 -> {
                        connection.inputStream.use(consume)
                        return
                    }
                    301, 302, 303, 307, 308 -> uri = uri.resolve(connection.getHeaderField("Location")
                        ?: throw UpdateError("Missing download location."))
                    403, 429 -> throw UpdateError("GitHub is limiting requests. Try again later.")
                    else -> throw UpdateError("GitHub returned HTTP $status. Try again later.")
                }
            } finally {
                connection.disconnect()
            }
        }
        throw UpdateError("Too many download redirects.")
    }
}

internal class Releases(private val transport: Transport = Github) {
    private fun text(url: String, limit: Int): String {
        var response = ""
        transport.read(url) { stream ->
            val bytes = ByteArray(limit + 1)
            var length = 0
            while (length <= limit) {
                val n = stream.read(bytes, length, bytes.size - length)
                if (n == -1) break
                length += n
            }
            if (length > limit) throw UpdateError("GitHub response is too large.")
            response = String(bytes, 0, length, Charsets.UTF_8)
        }
        return response
    }

    fun latest() = parseRelease(text(FEED, 2 * 1024 * 1024))

    fun download(
        directory: File, release: Release, installed: Long,
        progress: (Long) -> Unit, verify: (File, Long) -> Unit
    ): File {
        if (release.code <= installed) throw UpdateError("This version is already installed or older.")
        val checksum = text(release.url + ".sha256", 512).trim().split(Regex("\\s+"))
        if (checksum.size != 2 || checksum[1] != release.filename || !hex.matches(checksum[0]) ||
            (release.digest != null && checksum[0] != release.digest))
            throw UpdateError("The release checksums do not match.")
        val expected = checksum[0]
        directory.mkdirs()
        val apk = File(directory, release.filename)
        val partial = File(directory, "update.part")
        // A settings round trip or installer cancellation must not redownload the same APK.
        if (apk.isFile && apk.length() == release.size && apk.inputStream().use { hash(it, release.size) } == expected) {
            verify(apk, release.code)
            return apk
        }
        directory.listFiles()?.forEach { it.delete() }
        try {
            transport.read(release.url) { input ->
                val digest = partial.outputStream().use { output ->
                    hash(input, release.size) { bytes, count, total ->
                        output.write(bytes, 0, count)
                        progress(total)
                    }
                }
                if (digest != expected) throw UpdateError("APK checksum failed. The file was discarded.")
            }
            if (!partial.renameTo(apk)) throw IOException("Rename failed")
            verify(apk, release.code)
            return apk
        } catch (error: Exception) {
            apk.delete()
            throw error
        } finally {
            partial.delete()
        }
    }

    private fun hash(input: InputStream, size: Long, copy: ((ByteArray, Int, Long) -> Unit)? = null): String {
        val digest = MessageDigest.getInstance("SHA-256")
        val bytes = ByteArray(65536)
        var total = 0L
        while (true) {
            val n = input.read(bytes)
            if (n < 0) break
            total += n
            if (total > size) throw UpdateError("Unexpected download size.")
            digest.update(bytes, 0, n)
            copy?.invoke(bytes, n, total)
        }
        if (total != size) throw UpdateError("Download interrupted. Retry to download again.")
        return digest.digest().joinToString("") { "%02x".format(it) }
    }
}
