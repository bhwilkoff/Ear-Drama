package com.example.appname.account

import android.app.Activity
import java.io.IOException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch

/**
 * The account verbs the Library's account row offers (ANDROID-DESIGN §4.11):
 * sign in with Google or Apple, Sync now, sign out, delete the account. Sign-in
 * is optional and never asked for at launch (DECISIONS 057): nothing here runs
 * until the person opens the row, except a sync when a signed-in app starts or
 * goes to the background.
 */
class Accounts(
    val worker: WorkerApi,
    val sync: SyncEngine,
    private val device: String,
    private val scope: CoroutineScope,
    /** Called with the account's id when it signs out: what belongs to that person alone (the age answer) is removed. */
    private val onForget: (String) -> Unit = {},
    private val pendingApple: PendingApple = PendingApple(object : PendingStore {
        private var kept: StoredPending? = null
        override fun load() = kept
        override fun save(pending: StoredPending?) { kept = pending }
    }),
) {
    val account: StateFlow<StoredAccount?> = worker.account
    val config: WorkerConfig get() = worker.config

    private val _busy = MutableStateFlow(false)

    /** A sign-in, sign-out, or deletion is under way. */
    val busy: StateFlow<Boolean> = _busy

    private val _notice = MutableStateFlow<String?>(null)

    /** Why the last sign-in or deletion did not finish, until the next attempt. */
    val notice: StateFlow<String?> = _notice

    /** The provider of the last sign-in attempt ("google" or "apple"), so Try again asks the same one. */
    var lastAttempt: String? = null
        private set

    /** Try again under a failed sign-in's line (iOS-DESIGN §3.6d): the same provider once more. */
    fun retrySignIn(activity: Activity) {
        when (lastAttempt) {
            "google" -> signInWithGoogle(activity)
            "apple" -> signInWithApple(activity)
        }
    }

    fun signInWithGoogle(activity: Activity) {
        if (!config.googleReady) return
        lastAttempt = "google"
        verb {
            val token = GoogleSignIn.token(activity, config.googleWebClientId)
            worker.signIn("google", token.idToken, token.nonce, device)
            sync.sync()
        }
    }

    fun signInWithApple(activity: Activity) {
        if (!config.appleReady) return
        lastAttempt = "apple"
        startApple(activity, forDeletion = false)
    }

    /**
     * Deletes the account after the person confirmed. An Apple account first
     * goes back through Apple for a fresh authorization code, which the Worker
     * uses to revoke the Apple token; the deletion finishes in [handleCallback].
     */
    fun deleteAccount(activity: Activity) {
        val current = account.value ?: return
        if (current.provider == "apple" && config.appleReady) {
            startApple(activity, forDeletion = true)
        } else {
            verb { worker.deleteAccount() }
        }
    }

    fun syncNow() {
        scope.launch { sync.sync() }
    }

    /** Signing out asks whether to keep or clear this device's listening (Decision 099); the age answer is the person's and goes. */
    fun signOut(keep: Boolean = true) {
        val current = account.value
        verb {
            current?.let { sync.signedOut(it.userId, keep); onForget(it.userId) }
            worker.signOut()
        }
    }

    /** `eardrama://oauth/apple#...` from the return page. True when the link was this flow's. */
    fun handleCallback(url: String): Boolean {
        val callback = AppleWebSignIn.parse(url) ?: return false
        val pending = pendingApple.take()
        when {
            pending == null || callback.state != pending.state -> _notice.value = "Apple sign-in did not finish."
            callback.error != null -> if (callback.error != "user_cancelled_authorize") {
                _notice.value = if (pending.forDeletion) "That did not finish." else "Apple sign-in did not finish."
            }
            pending.forDeletion -> verb {
                worker.deleteAccount(appleAuthorizationCode = callback.code, appleClientId = config.appleServicesId, appleRedirectUri = config.appleReturnUrl)
            }
            callback.idToken == null -> _notice.value = "Apple sign-in did not finish."
            else -> verb {
                worker.signIn("apple", callback.idToken, pending.nonce, device)
                sync.sync()
            }
        }
        return true
    }

    private fun startApple(activity: Activity, forDeletion: Boolean) {
        val pending = AppleWebSignIn.Pending(state = randomToken(), nonce = randomToken(), forDeletion = forDeletion)
        pendingApple.begin(pending)
        _notice.value = null
        AppleWebSignIn.open(activity, AppleWebSignIn.authorizeUrl(config, pending))
    }

    private fun verb(block: suspend () -> Unit) {
        if (_busy.value) return
        _busy.value = true
        _notice.value = null
        scope.launch {
            try {
                block()
            } catch (e: CancellationException) {
                throw e
            } catch (e: SignInStopped) {
                _notice.value = e.message
            } catch (e: Exception) {
                println("Accounts: ${e.javaClass.simpleName}: ${e.message}")
                _notice.value = when (e) {
                    is WorkerException -> workerNotice(e.status)
                    is IOException -> "No connection to the server."
                    else -> "That did not finish."
                }
            } finally {
                _busy.value = false
            }
        }
    }
}

/** What a person can act on when the server turns a request away: sign in again, or wait; the status number stays in the log. */
internal fun workerNotice(status: Int): String = when {
    status == 401 -> "Sign in again."
    status >= 500 -> "The server is not answering. Try again in a moment."
    else -> "That did not finish."
}
