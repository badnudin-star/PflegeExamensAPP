/*
 * Laufzeit-Konfiguration der HTML-Version.
 *
 * contentUrl: derselbe öffentliche HTTPS-Endpunkt, den die Android-App als
 * BuildConfig.CONTENT_URL nutzt. Ein leerer Wert deaktiviert die Prüfung;
 * die App bleibt dann vollständig offline nutzbar.
 *
 * Wichtig: Der Endpunkt muss HTTPS sein, darf nicht weiterleiten und eine
 * JSON-Datei nach schemaVersion 1 liefern. Token niemals hier eintragen.
 */
window.PE_CONFIG = {
  contentUrl: "https://pflegeexamen-content.badnudin.workers.dev/content"
};
