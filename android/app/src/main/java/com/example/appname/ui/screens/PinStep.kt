package com.example.appname.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.example.appname.plays.PinDoor
import com.example.appname.plays.ReadClassWire
import com.example.appname.plays.ReadSeatJoin
import com.example.appname.ui.Haptic
import com.example.appname.ui.LocalOnline
import com.example.appname.ui.rememberHaptics
import com.example.appname.ui.theme.Spacing
import kotlinx.coroutines.launch

/**
 * The seat card door (PLAYS-DESIGN §12.4): the PIN on the card and Join, nothing else. No class name and no list is drawn
 * before the PIN is right. Each state is one line under the field, which keeps its place and its focus; a PIN is held
 * in this field only and never written anywhere. [onSeat] takes the Worker's answer once the seat is the person's.
 */
@Composable
fun PinStep(wire: ReadClassWire, classCode: String, onSeat: suspend (ReadSeatJoin) -> Unit, modifier: Modifier = Modifier) {
    val online = LocalOnline.current
    val haptics = rememberHaptics()
    val scope = rememberCoroutineScope()
    val focus = remember { FocusRequester() }
    var pin by remember { mutableStateOf("") }
    var line by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { focus.requestFocus() }
    val join: () -> Unit = join@{
        if (busy) return@join
        line = null
        busy = true
        scope.launch {
            try {
                when (val r = PinDoor.submit(pin, online) { wire.seatJoin(classCode, it) }) {
                    is PinDoor.Result.Seat -> { haptics(Haptic.Success); onSeat(r.got) }
                    is PinDoor.Result.Said -> {
                        line = r.line
                        if (r.clear) pin = ""
                        focus.requestFocus()
                    }
                }
            } finally {
                busy = false
            }
        }
    }
    Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Spacing.S1.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.S2.dp), verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(
                pin, { pin = it.filterNot(Char::isWhitespace).take(4); line = null },
                label = { Text("PIN") }, singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number, autoCorrectEnabled = false, imeAction = ImeAction.Go),
                keyboardActions = KeyboardActions(onGo = { join() }),
                modifier = Modifier.weight(1f).focusRequester(focus),
            )
            Button(onClick = join, enabled = !busy) {
                if (busy) CircularProgressIndicator(Modifier.size(18.dp).semantics { contentDescription = "Joining" }, strokeWidth = 2.dp) else Text("Join")
            }
        }
        line?.let { ErrorLine(it) }
    }
}
