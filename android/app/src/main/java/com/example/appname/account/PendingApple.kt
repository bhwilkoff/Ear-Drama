package com.example.appname.account

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.io.File
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import kotlinx.serialization.Serializable

/** A Sign in with Apple that left for the browser: what the return link must match (December 2026 audit, G14). */
@Serializable
data class StoredPending(val state: String, val nonce: String, val forDeletion: Boolean, val issuedAt: Long)

interface PendingStore {
    fun load(): StoredPending?

    /** Null forgets it. */
    fun save(pending: StoredPending?)
}

/**
 * The pending Apple sign-in, kept past a process death (Android may end the app while Apple's page is up) and
 * valid for ten minutes. A link that arrives later, or twice, matches nothing.
 */
class PendingApple(private val store: PendingStore, private val now: () -> Long = System::currentTimeMillis) {
    fun begin(pending: AppleWebSignIn.Pending) {
        store.save(StoredPending(pending.state, pending.nonce, pending.forDeletion, now()))
    }

    /** The pending sign-in, once: it is forgotten as it is taken, and an old one is not returned. */
    fun take(): AppleWebSignIn.Pending? {
        val kept = store.load()
        store.save(null)
        if (kept == null || now() - kept.issuedAt > WINDOW_MS) return null
        return AppleWebSignIn.Pending(kept.state, kept.nonce, kept.forDeletion)
    }

    companion object {
        const val WINDOW_MS = 10 * 60 * 1000L
    }
}

/** The pending record under the Keystore, as the account is (secrets never in cleartext on disk). */
class KeystorePendingStore(private val file: File) : PendingStore {
    private companion object {
        const val ALIAS = "eardrama.pending"
        const val TRANSFORM = "AES/GCM/NoPadding"
        const val IV_BYTES = 12
        const val TAG_BITS = 128
    }

    override fun load(): StoredPending? {
        if (!file.isFile) return null
        return try {
            val bytes = file.readBytes()
            val cipher = Cipher.getInstance(TRANSFORM)
            cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(TAG_BITS, bytes, 0, IV_BYTES))
            WorkerJson.decodeFromString<StoredPending>(cipher.doFinal(bytes, IV_BYTES, bytes.size - IV_BYTES).decodeToString())
        } catch (e: Exception) {
            file.delete()
            null
        }
    }

    override fun save(pending: StoredPending?) {
        if (pending == null) {
            file.delete()
            return
        }
        val cipher = Cipher.getInstance(TRANSFORM)
        cipher.init(Cipher.ENCRYPT_MODE, key())
        file.parentFile?.mkdirs()
        file.writeBytes(cipher.iv + cipher.doFinal(WorkerJson.encodeToString(pending).encodeToByteArray()))
    }

    private fun key(): SecretKey {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (keyStore.getKey(ALIAS, null) as? SecretKey)?.let { return it }
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(
            KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build(),
        )
        return generator.generateKey()
    }
}
