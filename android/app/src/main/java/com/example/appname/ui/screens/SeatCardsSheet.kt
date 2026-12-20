package com.example.appname.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp
import com.example.appname.ui.PrimaryButton
import com.example.appname.ui.SeatCardsPrint
import com.example.appname.ui.theme.Spacing

/** What the card page says when no seat is left to print: every seat is already on a device. */
internal const val NO_CARDS = "Every seat is on a device."

/**
 * The seat cards of a class (PLAYS-DESIGN §12.4): one row a seat with its PIN, then Print, Share and Done. The PINs were
 * returned once and live in this sheet only: Done forgets them.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun SeatCardsSheet(cards: SeatCardsPrint.Cards, onPrint: () -> Unit, onShare: () -> Unit, onDone: () -> Unit) {
    ModalBottomSheet(onDismissRequest = onDone, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
        Column(
            Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = Spacing.S4.dp).padding(bottom = Spacing.S6.dp),
            verticalArrangement = Arrangement.spacedBy(Spacing.S2.dp),
        ) {
            Text(cards.className, style = MaterialTheme.typography.headlineSmall, modifier = Modifier.semantics { heading() })
            if (cards.cards.isEmpty()) {
                Text(NO_CARDS, style = MaterialTheme.typography.bodyMedium)
            } else {
                cards.cards.forEach { c ->
                    ListItem(
                        headlineContent = { Text(c.label, style = MaterialTheme.typography.bodyMedium) },
                        trailingContent = {
                            Text(
                                c.pin, style = MaterialTheme.typography.titleMedium, fontFamily = FontFamily.Monospace,
                                modifier = Modifier.semantics { contentDescription = "PIN " + c.pin.toList().joinToString(" ") },
                            )
                        },
                    )
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.S2.dp)) {
                if (cards.cards.isNotEmpty()) {
                    PrimaryButton(onClick = onPrint) { Text("Print") }
                    OutlinedButton(onClick = onShare) { Text("Share") }
                }
                OutlinedButton(onClick = onDone) { Text("Done") }
            }
        }
    }
}
