package com.example.appname.ui.screens

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.PhoneAndroid
import androidx.compose.material3.ListItem
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.ui.Modifier
import com.example.appname.plays.DeviceWork
import com.example.appname.ui.LocalAppContainer
import com.example.appname.ui.theme.AppSemantics
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** What this device holds (Decision 099): the rows and the counts the confirmation names. */
class DeviceWorkModel(val items: List<DeviceWork.Item>, val counts: DeviceWork.Counts) {
    val bytes: Long get() = items.sumOf { it.bytes }

    companion object {
        val Empty = DeviceWorkModel(emptyList(), DeviceWork.counts(emptyList(), 0, 0, 0))
    }
}

@Composable
fun rememberDeviceWork(marked: Int, enabled: Boolean, refresh: Int): DeviceWorkModel {
    val container = LocalAppContainer.current
    val plays = container.plays
    val productions by plays.store.productions.collectAsState()
    val account by container.accounts.account.collectAsState()
    val listened by container.user.changes.collectAsState()
    val model by produceState(DeviceWorkModel.Empty, productions, account?.userId, marked, enabled, refresh, listened) {
        value = if (!enabled) DeviceWorkModel.Empty else withContext(Dispatchers.IO) {
            val items = DeviceWork.inventory(
                productions,
                seatOf = { plays.store.share(it)?.seat?.label },
                account = if (account != null) "Your account" else null,
                anonymous = "No account",
                bytesOf = { DeviceWork.bytesIn(plays.store, it) },
            )
            DeviceWorkModel(items, DeviceWork.counts(items, plays.own.list().size, plays.ownSounds.list().size, marked, container.user.listeningCounts()))
        }
    }
    return model
}

/** The Making side's "On this device" place, absent when the device holds nothing. Returns how many rows it drew. */
fun LazyListScope.deviceWorkItems(
    model: DeviceWorkModel,
    open: Boolean,
    onToggle: () -> Unit,
    onDelete: (DeviceWork.Item) -> Unit,
    onClear: () -> Unit,
): Int {
    if (!model.counts.hasWork) return 0
    item(key = "device-h") { DisclosureRow("On this device", DeviceWork.size(model.bytes), open, Icons.Outlined.PhoneAndroid, onToggle) }
    if (!open) return 1
    items(model.items, key = { "d:" + it.id }) { item ->
        ListItem(
            headlineContent = { Text(item.title) },
            supportingContent = { Text(DeviceWork.line(item)) },
            trailingContent = { TextButton(onClick = { onDelete(item) }) { Text("Delete", color = AppSemantics.colors.error) } },
        )
    }
    item(key = "device-clear") {
        TextButton(onClick = onClear, modifier = Modifier.fillMaxWidth()) { Text("Clear this device", color = AppSemantics.colors.error) }
    }
    return 2 + model.items.size
}

@Composable
fun DeviceWorkDialogs(
    deleting: DeviceWork.Item?,
    clearing: Boolean,
    counts: DeviceWork.Counts,
    onDelete: (DeviceWork.Item) -> Unit,
    onClear: () -> Unit,
    onDismiss: () -> Unit,
) {
    deleting?.let { item ->
        DestructiveConfirm(
            message = "Delete ${item.title}? Its ${if (item.takes == 1) "take is" else "takes are"} deleted from this device.",
            action = "Delete",
            onConfirm = { onDelete(item) },
            onDismiss = onDismiss,
        )
    }
    if (clearing) {
        DestructiveConfirm(
            message = "Clear this device? ${DeviceWork.confirmation(counts)}",
            action = "Clear this device",
            onConfirm = onClear,
            onDismiss = onDismiss,
        )
    }
}
