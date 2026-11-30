package de.pflegeexamen.app.ui.navigation

import androidx.compose.material3.AlertDialog
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import de.pflegeexamen.app.BuildConfig
import de.pflegeexamen.app.data.quiz.QuizRegistration
import de.pflegeexamen.app.data.quiz.RegistrationState
import kotlinx.coroutines.launch

/** Opt-in only. Never register, replace a token, or overwrite progress automatically. */
@Composable
internal fun RankingWelcome() {
    if (!BuildConfig.ENABLE_RANKED_PARTICIPATION || BuildConfig.RANKING_URL.isBlank()) return
    val context = LocalContext.current.applicationContext
    val prefs = remember(context) { context.getSharedPreferences("ranking-welcome-v1", 0) }
    val service = rememberRankedParticipationService(BuildConfig.RANKING_URL)
    var visible by remember { mutableStateOf(false) }
    LaunchedEffect(service) {
        if (!prefs.getBoolean("handled", false) && service.status() == RegistrationState.NotPrepared) visible = true
    }
    if (visible) RankingWelcomeDialog(service, onDone = {
        prefs.edit().putBoolean("handled", true).apply()
        visible = false
    })
}

@Composable
internal fun RankingWelcomeDialog(service: RankedParticipationService, onDone: () -> Unit) {
    var name by rememberSaveable { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var sent by rememberSaveable { mutableStateOf(false) }
    var message by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    AlertDialog(onDismissRequest = { if (!busy) onDone() },
        title = { Text("Name für die Rangliste") },
        text = {
            androidx.compose.foundation.layout.Column {
                Text("Freiwillig: Wähle ein Pseudonym ohne persönliche Angaben. Name und Quizpunkte können öffentlich sichtbar sein. Der Dienst verarbeitet Verbindungsdaten; bei Löschung bleibt eine Hash-Sperre und Daten können in Sicherungen oder Kopien verbleiben. Du kannst auch später teilnehmen.")
                OutlinedTextField(value = name, onValueChange = { if (it.length <= 24 && !sent) name = it },
                    enabled = !busy && !sent, singleLine = true, label = { Text("Pseudonym") }, modifier = Modifier.testTag("rankingWelcomeName"))
                if (message.isNotEmpty()) Text(message)
            }
        },
        confirmButton = {
            TextButton(enabled = !busy && QuizRegistration.validName(name), onClick = {
                busy = true; sent = true; message = ""
                scope.launch {
                    try {
                        when (service.register(name)) {
                            is RegistrationState.Registered -> onDone()
                            RegistrationState.InvalidName -> { sent = false; message = "Pseudonym ungültig." }
                            RegistrationState.NameConflict -> message = "Der Zugang ist bereits mit einem anderen Namen verbunden. Bitte Kontostatus prüfen."
                            RegistrationState.DeletionPending -> message = "Eine Kontolöschung ist offen. Bitte zuerst im Ranglistenbereich prüfen."
                            else -> message = "Anmeldung nicht sicher bestätigt. Falls du erneut versuchst, denselben Namen verwenden oder den Status im Ranglistenbereich prüfen."
                        }
                    } finally { busy = false }
                }
            }, modifier = Modifier.testTag("rankingWelcomeJoin")) { Text(if (busy) "Bitte warten …" else "Freiwillig teilnehmen") }
        },
        dismissButton = { TextButton(enabled = !busy, onClick = onDone) { Text("Später") } })
}
