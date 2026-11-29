package com.example.appname.data

import android.content.Context
import android.content.SharedPreferences
import androidx.core.content.edit
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

/**
 * The radio switch on this device (RADIOS-DESIGN §8.3): `ed.radio.on`, `ed.radio.pin`, `ed.radio.last` in the app's
 * preferences, never synced; off by default. The `appname_radio` launch door (DEBUG) sets a choice for the run and writes
 * nothing, so a frame never changes the owner's own setting.
 */
object RadioPrefs {
    /** DEBUG door `appname_radio`: a radio id, `match` or `off`; set once by MainActivity, never in release. */
    @Volatile var door: String? = null
        set(value) {
            field = value
            if (store != null && !value.isNullOrEmpty()) applyDoor(value)
        }

    private var store: SharedPreferences? = null
    private var writes = true
    private val _state = MutableStateFlow(RadioSpec.Prefs())
    val state: StateFlow<RadioSpec.Prefs> = _state

    /** A live session's held set (§3.3), keyed by the session; in memory only. */
    var held: Triple<String, String, Int?>? = null

    fun init(context: Context) {
        if (store != null) return
        val prefs = context.applicationContext.getSharedPreferences("radio", Context.MODE_PRIVATE)
        store = prefs
        val d = door
        if (!d.isNullOrEmpty()) {
            applyDoor(d)
        } else {
            _state.value = RadioSpec.Prefs(
                on = prefs.getBoolean(RadioSpec.KEY_ON, false),
                pin = prefs.getString(RadioSpec.KEY_PIN, "") ?: "",
                last = prefs.getString(RadioSpec.KEY_LAST, "") ?: "",
            )
        }
    }

    /** The three keys as stored, never the door's run-only choice (the export, §8.3). */
    fun stored(context: Context): RadioSpec.Prefs {
        val prefs = context.applicationContext.getSharedPreferences("radio", Context.MODE_PRIVATE)
        return RadioSpec.Prefs(
            on = prefs.getBoolean(RadioSpec.KEY_ON, false),
            pin = prefs.getString(RadioSpec.KEY_PIN, "") ?: "",
            last = prefs.getString(RadioSpec.KEY_LAST, "") ?: "",
        )
    }

    private fun applyDoor(d: String) {
        writes = false
        _state.value = if (d == "off") RadioSpec.Prefs() else RadioSpec.Prefs(on = true, pin = if (d == "match") "" else d)
    }

    /** Choosing anything but Off turns the radio on; it is the toggle and the pin in one control (§8.1). */
    fun choose(value: String) {
        val p = _state.value
        _state.value = if (value == "off") p.copy(on = false) else p.copy(on = true, pin = if (value == "match") "" else value)
        held = null
        save()
    }

    /** Every resolved radio writes `last` (§3.2). */
    fun shown(radio: String) {
        if (_state.value.last == radio) return
        _state.value = _state.value.copy(last = radio)
        save()
    }

    private fun save() {
        if (!writes) return
        val p = _state.value
        store?.edit {
            putBoolean(RadioSpec.KEY_ON, p.on)
            putString(RadioSpec.KEY_PIN, p.pin)
            putString(RadioSpec.KEY_LAST, p.last)
        }
    }
}
