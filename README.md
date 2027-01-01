# PflegeExamen Lokal

Android-Lernapp für die schriftliche Prüfung in der generalistischen Pflegeausbildung. Die 42 festen Themen folgen der bereitgestellten Vorbereitungsliste Frühjahr 2027 und sind nach Prüfungstagen gegliedert. Anatomie und Physiologie gehören zu den jeweiligen Krankheitsbildern, nicht zu einem eigenen Thema.

## HTML-Version

`web/` enthält dieselbe Lernapp für den Browser – ohne Build, mit den 42 Themen, Lernzetteln, Karten, Fallbeispielen und Quizfragen aus demselben Inhaltsstand. Sie aktualisiert sich über denselben HTTPS-Endpunkt und dieselben Regeln wie die Android-App (höhere Revision, vollständige Themen/Karten/Fälle, kumulative Rückzüge, keine Übernahme ungültiger Stände).

Die Lernzettel-Ansicht ist überarbeitet: erkannte Seitenmarken aus der PDF-Extraktion mit Seitennavigation, getrennte Listen und Tabellen, Fundstellen-Chips, Inhaltsverzeichnis, Lesefortschritt, Suche mit Trefferzähler sowie eine zoombare Bildansicht für veröffentlichte Originalseiten (Pinch, Vollbild, Prüfsummenabgleich, PDF-Einbindung). Details, Datenpflege und Katalog-Erweiterungen: [`web/README.md`](web/README.md).

```sh
python3 tools/web/build_data.py     # Datendateien aus App-Quellen erzeugen
cd web && python3 -m http.server 8080
```

## Lernen

- **Lernzettel:** Pro Thema stehen die verfügbaren Bereiche „Neu“ und „Einfach“ bereit. Eine Suche führt zur ersten Fundstelle; Pfeile im Lernzettel wechseln zu weiteren Treffern. In der aufbereiteten Ansicht werden Quellenabschnitte ausgeblendet. Über „Vollständigen Text anzeigen“ ist der gesamte extrahierte Text einschließlich Quellen zugänglich; Bilder und das PDF-Layout werden dadurch nicht wiederhergestellt.
- **Karteikarten:** Thematisch oder zufällig lernen; einzelne bekannte Karten lassen sich aus- und wieder einblenden. Die lokale Suche findet Karten nach Thema, Frage oder Antwort, ohne die Lösung in der Übersicht anzuzeigen. Beim Lernen werden nur passende sichtbare Karten verwendet.
- **Fallbeispiele:** Nach Prüfungstag sortiert, mit Antworten direkt unter den jeweiligen Fragen zum Aufklappen.
- **MC-Quiz:** Veröffentlichte Fragen können in der App lokal geübt werden. Der Fortschritt wird pro Quiz auf dem Gerät gespeichert und kann nach einer Unterbrechung fortgesetzt oder zurückgesetzt werden; bei geänderten Quizinhalten beginnt die Übung erneut. Der tägliche Ablauf ist auf Wunsch für die automatische Veröffentlichung von 50 KI-generierten Fragen ohne fachliche Prüfung vorgesehen; Fehler, Ausfälle und fachlich falsche Antworten sind möglich. Näheres unter [`tools/daily_quiz`](tools/daily_quiz/README.md).
- **Quiz-Rangliste:** Ein separater Dienst für eine freiwillige, manipulierbare Spaßrangliste ist eingerichtet; die signierte interne Standard-APK aktiviert ab Version 3.0.4 die Teilnahme. Die Wertung zählt nur richtige MC-Antworten aus gewerteten Tagesquiz, keine alten Lernpunkte. Für einen Tag ohne veröffentlichtes Quiz ist keine Abgabe möglich. Öffentliche Pseudonyme, Löschung, Betrieb und verbleibende Testgrenzen sind in [`docs/rangliste-betrieb.md`](docs/rangliste-betrieb.md) beschrieben. Der frühere XP-Ranglistenclient im aktuellen Quellcode ist abgeschaltet; bereits installierte ältere App-Versionen sind dadurch nicht geändert.

Inhalte stammen aus dem bereitgestellten Ordner `QuellenExamen`; die Originaldateien werden nicht verändert. PDF-Extraktion kann insbesondere bei Bildern, Tabellen und Layout zu Fehlern oder Lücken führen. Der Nutzer bestätigt, dass die vorhandenen Inhalte fachlich geprüft sind und aus einem Lehrbuch stammen. Die automatische Übernahme oder ein Gerätetest prüft neue oder geänderte Inhalte nicht eigenständig.

## Inhalte und Aktualisierung

Die App enthält einen Offline-Katalog und kann zusätzlich veröffentlichte Inhalte über HTTPS laden. Der Android-Build in GitHub Actions lädt den veröffentlichten Katalog und prüft, dass er in der APK enthalten ist. Ein lokaler Build verwendet den Katalog im Repository, sofern er nicht zuvor aktualisiert wurde; ältere Installationen können einen ersten Online-Abgleich benötigen. Details zur Veröffentlichung und Konfiguration: [`cloudflare-content`](cloudflare-content/README.md).

Der zuletzt importierte Bestand umfasste 523 Karten und 30 Fallbeispiele mit 494 Frage-Antwort-Paaren. Verfügbarkeit und Aktualität hängen vom jeweiligen Katalog ab. Für die aktuelle App gibt es keine Quellenverwaltung oder eigene Inhaltserstellung in der Oberfläche.

## Installation und Build

- Eine Debug-APK ist im erfolgreichen GitHub-Actions-Lauf **Build Android APK** als Artifact `PflegeExamenLokal-debug-apk` verfügbar, solange das Artifact aufbewahrt wird. Releases können ebenfalls APKs enthalten.
- Für einen lokalen Build werden Android Studio bzw. JDK 17 und Android SDK Platform 36 benötigt (`minSdk = 26`):

  ```sh
  ./gradlew testDebugUnitTest assembleDebug
  ```

  Die APK liegt danach unter `app/build/outputs/apk/debug/app-debug.apk`.

Eine Anleitung für den freiwilligen Smartphone-Test steht unter [Gerätetest](docs/geraetetest.md).

Der Build kann je nach Konfiguration einen öffentlichen Katalog laden; Zugangsschlüssel gehören weder in die App noch ins Repository.

## Backup und Release-Status

Die CI prüft einen unsignierten Release-Build und signiert anschließend einen weiteren Build ausschließlich mit einem kurzlebigen synthetischen Testschlüssel. Dieser Schlüssel ist **kein Veröffentlichungsschlüssel**; diese APK wird nicht als Release bereitgestellt. Der gesonderte manuelle Workflow für die interne APK verwendet den hinterlegten eigenen Signaturschlüssel. Die Ranking-Testversion wurde vom Nutzer erfolgreich auf einem Gerät getestet; die Verteilung und Kompatibilität auf weiteren Geräten bleiben gesondert zu prüfen.

Ein Release-Build kann lokal mit den vier Umgebungsvariablen `PFLEGE_RELEASE_KEYSTORE` (Dateipfad), `PFLEGE_RELEASE_STORE_PASSWORD`, `PFLEGE_RELEASE_KEY_ALIAS` und `PFLEGE_RELEASE_KEY_PASSWORD` signiert werden. Alle vier müssen vollständig gesetzt sein; eine unvollständige Konfiguration bricht ab. Ohne Variablen entsteht nur eine unsignierte Release-APK. Schlüssel und Passwörter nicht in Git, Chat, App oder Logs speichern; der echte Signaturschlüssel muss unabhängig und sicher gesichert werden. Der Schlüssel aus der CI ist nicht für die Veröffentlichung geeignet. Eine neue App-Signatur ist nicht mit bestehenden Installationen anderer Signatur updatekompatibel; Deinstallation kann lokale Daten löschen.

Android kann lokale Lernfortschritte sichern oder auf ein neues Gerät übertragen, garantiert dies aber nicht; ein manueller vollständiger Fortschrittsexport und ein echter Wiederherstellungstest fehlen. Ältere Einstellungsdateien mit möglichen API-Schlüsseln oder Ranglistenkennungen werden für neue Android-Backups und Geräteübertragungen ausgeschlossen. Vorhandene ältere Sicherungen bleiben davon unberührt. Ranglistentoken und ausstehende Ranglistenaktionen liegen im No-Backup-Speicher. Details und Warnungen stehen in der [Gerätetest-Anleitung](docs/geraetetest.md).

Die schreibgeschützte Cloudflare-Bereitschaftsprüfung und die Voraussetzungen für Archiv und Rangliste sind unter [Cloudflare-Bereitschaft](docs/cloudflare-bereitschaft.md) dokumentiert.

Ein manuell bestätigter GitHub-Actions-Build für eine signierte interne APK ist vorbereitet. Einrichtung, Zugriffsschutz und Grenzen: [Interne Release-APK](docs/interne-release-apk.md).

### Android- und iOS-Builds

Anleitung für die bestehende signierte Android-APK, den alternativen Vertrieb mit SideStore und die **noch nicht auf einem iPhone getestete iOS-Vorschau**: [Android und iOS: Build und Verteilung](docs/android-ios-builds.md).
