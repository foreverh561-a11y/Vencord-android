// SPDX-License-Identifier: GPL-3.0-or-later
package dev.vencord.android

import dev.vencord.android.update.*
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.IOException
import java.net.URI
import java.security.MessageDigest

class ReleaseTest {
    @get:Rule val tmp = TemporaryFolder()
    private val bytes = ByteArray(140000) { it.toByte() }
    private val digest = MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }
    private val name = "Vencord-Android-4.apk"
    private val metadata = """{
        "draft":false, "prerelease":false, "tag_name":"android-v4",
        "name":"Vencord Android 1.15.22-android.4","body":"Navigation fixes",
        "assets":[{"name":"$name","size":140000,"state":"uploaded","digest":"sha256:$digest"},
                  {"name":"$name.sha256","size":90,"state":"uploaded"}]
    }"""
    private val release get() = parseRelease("[$metadata]")!!
    private val checksum = "$digest  $name\n"

    @Test fun newestPublishedAndroidBuildWins() {
        fun version(code: Int) = metadata.replace("v4", "v$code").replace("-4.apk", "-$code.apk")
        val feed = listOf(metadata, version(8).replace("false", "true"), version(6),
            version(10).replace("android-v10", "devbuild"), version(2))
        assertEquals(6L, parseRelease(feed.joinToString(",", "[", "]"))!!.code)
        assertEquals("Navigation fixes", release.notes)
        assertEquals("1.15.22-android.4", release.version)
        assertNull(parseRelease("[]"))
        assertNull(parseRelease("[${metadata.replace("android-v4","android-v0")}]"))
    }

    @Test fun missingOrInvalidAssetsBlockAnUpdate() {
        for (bad in listOf(metadata.replace(".sha256", ".bad"), metadata.replace("uploaded", "created"),
            metadata.replace("140000", "9999999999"), metadata.replace(digest, "oops")))
            assertThrows(UpdateError::class.java) { parseRelease("[$bad]") }
    }

    @Test fun onlyTrustedHttpsRedirectsAreAllowed() {
        assertTrue(trustedUri(URI("https://release-assets.githubusercontent.com/123")))
        for (bad in listOf("http://github.com", "https://github.com.example.net",
                "https://github.com@example.net", "https://github.com:9000", "file:///tmp"))
            assertFalse(trustedUri(URI(bad)))
    }

    @Test fun checkDownloadVerifyThenRetryWithoutDuplicateApk() {
        val downloads = mutableListOf<String>()
        val github = Releases(Transport { url, consume ->
            downloads.add(url)
            when (url) {
                "https://api.github.com/repos/foreverh561-a11y/Vencord-android/releases?per_page=30" ->
                    consume("[$metadata]".byteInputStream())
                release.url -> consume(bytes.inputStream())
                release.url + ".sha256" -> consume(checksum.byteInputStream())
                else -> fail("Unexpected request")
            }
        })
        val available = github.latest()!!
        val progress = mutableListOf<Long>()
        var verified = 0
        repeat(2) {
            val file = github.download(tmp.root, available, 3, { progress.add(it) }) { apk, code ->
                assertArrayEquals(bytes, apk.readBytes())
                assertEquals(4L, code)
                verified++
            }
            assertEquals(name, file.name)
        }
        assertEquals(2, verified)
        assertEquals(1, downloads.count { it == available.url })
        assertTrue(progress.size > 1 && progress.zipWithNext().all { it.second > it.first })
        assertEquals(140000L, progress.last())
        assertEquals(listOf(name), tmp.root.list()!!.toList())
    }

    @Test fun sameAndOlderCodesNeverStartDownload() {
        val github = Releases(Transport { _, _ -> fail("Unexpected network access") })
        for (code in listOf(4L, 5L))
            assertThrows(UpdateError::class.java) { github.download(tmp.root, release, code, {}, { _, _ -> }) }
    }

    @Test fun interruptedOversizedAndTamperedDownloadsLeaveNoApk() {
        for (content in listOf(bytes.copyOf(1), bytes.copyOf(140001), ByteArray(140000))) {
            val github = Releases(Transport { url, consume ->
                consume(if (url.endsWith(".sha256")) checksum.byteInputStream() else content.inputStream())
            })
            assertThrows(UpdateError::class.java) {
                github.download(tmp.root, release, 3, {}, { _, _ -> fail("Invalid APK") })
            }
            assertTrue(tmp.root.list()!!.isEmpty())
        }
    }

    @Test fun badChecksumOrConflictingDigestNeverFetchesApk() {
        for (bad in listOf("", checksum.replace(name, "other.apk"), checksum.replace(digest,"0".repeat(64)), "x".repeat(513))) {
            val github = Releases(Transport { url, consume ->
                assertTrue(url.endsWith(".sha256"))
                consume(bad.byteInputStream())
            })
            assertThrows(UpdateError::class.java) { github.download(tmp.root, release, 3, {}, { _, _ -> }) }
        }
    }

    @Test fun invalidSignerAndNetworkFailureAreRetryable() {
        var offline = true
        val github = Releases(Transport { url, consume ->
            if (offline) throw IOException("Interrupted")
            consume(if (url.endsWith(".sha256")) checksum.byteInputStream() else bytes.inputStream())
        })
        assertThrows(IOException::class.java) { github.download(tmp.root, release, 3, {}, { _, _ -> }) }
        offline = false
        assertThrows(UpdateError::class.java) {
            github.download(tmp.root, release, 3, {}, { _, _ -> throw UpdateError("Wrong signer") })
        }
        assertTrue(tmp.root.list()!!.isEmpty())
        assertArrayEquals(bytes, github.download(tmp.root, release, 3, {}, { _, _ -> }).readBytes())
    }
}
