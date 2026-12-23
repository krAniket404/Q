package com.centiq

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Encrypts what the app saves on the phone (the sign-in session, transactions, chats, budgets) with a key that lives in the
 * Android Keystore and never leaves it. Values are stored as "enc1:" + base64(iv + ciphertext).
 *
 * Values saved before this existed are plain text. They are still read, and are encrypted the next time they are saved.
 * A few keys are read directly by native code (the app blocker), so those stay as they are: see [shouldEncrypt].
 */
object SecureStore {
    private const val ALIAS = "q_prefs_key_v1"
    private const val PREFIX = "enc1:"
    private const val IV_BYTES = 12

    /** Keys that native code reads straight from the preferences file, so they cannot be encrypted. */
    fun shouldEncrypt(key: String): Boolean = !key.startsWith("blocker_") && key != "pending_notif_label"

    private fun key(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getEntry(ALIAS, null) as? KeyStore.SecretKeyEntry)?.let { return it.secretKey }
        val gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        gen.init(
            KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build()
        )
        return gen.generateKey()
    }

    fun encrypt(plain: String): String {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key())
        val body = cipher.doFinal(plain.toByteArray(Charsets.UTF_8))
        return PREFIX + Base64.encodeToString(cipher.iv + body, Base64.NO_WRAP)
    }

    /** Plain text for a stored value. Old plain values come back unchanged. Null when it cannot be decrypted. */
    fun decrypt(stored: String): String? {
        if (!stored.startsWith(PREFIX)) return stored
        return try {
            val raw = Base64.decode(stored.removePrefix(PREFIX), Base64.NO_WRAP)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, raw, 0, IV_BYTES))
            String(cipher.doFinal(raw, IV_BYTES, raw.size - IV_BYTES), Charsets.UTF_8)
        } catch (e: Exception) {
            null
        }
    }
}
