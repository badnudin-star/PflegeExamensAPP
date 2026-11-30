package de.pflegeexamen.app.ui.navigation

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color as AndroidColor
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import androidx.compose.foundation.clickable
import androidx.compose.foundation.Image
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.List
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.io.File
import java.security.MessageDigest

private const val PDF_DIR = "private/note_pdfs"
internal fun notePdfName(source: String): String? {
    val name = source.removePrefix("Lernzettel: ")
    return name.takeIf { source.startsWith("Lernzettel: ") && it.matches(Regex("[A-Za-z0-9_]+\\.pdf")) }
}

internal fun noteTextDigest(body: String): String = MessageDigest.getInstance("SHA-256")
    .digest(body.toByteArray(Charsets.UTF_8)).joinToString("") { "%02x".format(it.toInt() and 0xff) }

@Serializable
internal data class PdfHeading(val line: Int, val page: Int, val text: String)
@Serializable
internal data class PdfHeadingIndex(val digest: String, val headings: List<PdfHeading>, val pageEnds: List<Int> = emptyList())

/** Index data only applies to the exact text used to build it. Invalid data is ignored. */
internal fun loadNoteIndex(context: Context, source: String?, body: String): PdfHeadingIndex? {
    return try {
        val name = source?.let(::notePdfName) ?: return null
        val data = context.assets.open("private/note_headings.json").bufferedReader(Charsets.UTF_8).use { it.readText() }
        val index = Json.decodeFromString<Map<String, PdfHeadingIndex>>(data)[name] ?: return null
        if (index.digest != noteTextDigest(body)) return null
        val lines = body.split('\n')
        val headings = index.headings
        if (headings.size > 1000 || headings.map { it.line }.distinct().size != headings.size ||
            headings.zipWithNext().any { (a, b) -> a.line >= b.line } ||
            headings.any { it.page !in 0..99 || it.text.isBlank() || lines.getOrNull(it.line)?.trim() != it.text } ||
            index.pageEnds.size > 100 || index.pageEnds.any { it !in lines.indices } ||
            index.pageEnds.zipWithNext().any { (a, b) -> a > b }) return null
        index
    } catch (_: Exception) { null }
}
internal fun loadNoteHeadings(context: Context, source: String?, body: String): List<PdfHeading> =
    loadNoteIndex(context, source, body)?.headings.orEmpty()

private sealed interface PdfPageResult {
    data object Loading : PdfPageResult
    data object Unavailable : PdfPageResult
    data class Page(val bitmap: Bitmap, val index: Int, val total: Int) : PdfPageResult
}

/** Only show a PDF if it is the exact source of the text currently on screen. */
private fun renderPage(context: Context, source: String, body: String, index: Int, maxWidth: Int = 1200, maxHeight: Int = 2000): PdfPageResult {
    val name = notePdfName(source) ?: return PdfPageResult.Unavailable
    val manifest = context.assets.open("$PDF_DIR/manifest.json").bufferedReader(Charsets.UTF_8).use { it.readText() }
    val digest = Json.parseToJsonElement(manifest).jsonObject[name]?.jsonPrimitive?.content
    if (digest != noteTextDigest(body)) return PdfPageResult.Unavailable
    val tmp = File.createTempFile("note-pdf-", ".pdf", context.cacheDir)
    try {
        context.assets.open("$PDF_DIR/$name").use { input -> tmp.outputStream().use { input.copyTo(it) } }
        ParcelFileDescriptor.open(tmp, ParcelFileDescriptor.MODE_READ_ONLY).use { descriptor ->
            PdfRenderer(descriptor).use { renderer ->
                if (renderer.pageCount !in 1..100 || index !in 0 until renderer.pageCount) return PdfPageResult.Unavailable
                renderer.openPage(index).use { page ->
                    if (page.width <= 0 || page.height <= 0) return PdfPageResult.Unavailable
                    val scale = minOf(maxWidth.toDouble() / page.width, maxHeight.toDouble() / page.height)
                    val width = (page.width * scale).toInt().coerceAtLeast(1)
                    val height = (page.height * scale).toInt().coerceAtLeast(1)
                    val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
                    bitmap.eraseColor(AndroidColor.WHITE)
                    page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                    return PdfPageResult.Page(bitmap, index, renderer.pageCount)
                }
            }
        }
    } finally {
        tmp.delete()
    }
}

@Composable
internal fun InlinePdfPage(source: String, body: String, page: Int, open: () -> Unit) {
    val context = LocalContext.current.applicationContext
    val result by produceState<PdfPageResult>(PdfPageResult.Loading, source, body, page) {
        value = withContext(Dispatchers.IO) {
            try { renderPage(context, source, body, page, maxWidth = 720, maxHeight = 1200) }
            catch (e: CancellationException) { throw e }
            catch (_: Exception) { PdfPageResult.Unavailable }
        }
    }
    when (val rendered = result) {
        PdfPageResult.Loading -> Text("Originalseite ${page + 1} wird geladen …", style = MaterialTheme.typography.bodySmall)
        PdfPageResult.Unavailable -> Text("Originalseite ${page + 1} ist nicht verfügbar. Tabellen und Bilder können hier fehlen.", style = MaterialTheme.typography.bodySmall)
        is PdfPageResult.Page -> Column(Modifier.fillMaxWidth().padding(vertical = 8.dp)) {
            Text("Originalseite ${page + 1} · Tabellen, Bilder und Layout", style = MaterialTheme.typography.labelLarge)
            Image(bitmap = rendered.bitmap.asImageBitmap(), contentDescription = "Originalseite ${page + 1}; antippen zum Vergrößern",
                modifier = Modifier.fillMaxWidth().testTag("inlinePdfPage-$page").clickable(onClick = open))
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun NotePdfDialog(source: String, body: String, headings: List<PdfHeading>, initialPage: Int = 0, dismiss: () -> Unit) {
    val context = LocalContext.current.applicationContext
    var index by rememberSaveable(source, body, initialPage) { mutableIntStateOf(initialPage.coerceIn(0, 99)) }
    var zoom by rememberSaveable(source, body) { mutableFloatStateOf(1f) }
    var showHeadings by rememberSaveable(source, body) { mutableStateOf(false) }
    var scrollReset by remember(source, body) { mutableIntStateOf(0) }
    val result by produceState<PdfPageResult>(PdfPageResult.Loading, source, body, index) {
        value = PdfPageResult.Loading
        value = withContext(Dispatchers.IO) {
            try { renderPage(context, source, body, index) }
            catch (e: CancellationException) { throw e }
            catch (_: Exception) { PdfPageResult.Unavailable }
        }
    }
    Dialog(onDismissRequest = dismiss, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Surface(Modifier.fillMaxSize()) {
            Column {
                TopAppBar(title = { Text("Original-Lernzettel") }, navigationIcon = {
                    IconButton(onClick = dismiss) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Schließen") }
                }, actions = {
                    if (result is PdfPageResult.Page && headings.isNotEmpty()) {
                        IconButton(onClick = { showHeadings = true }) { Icon(Icons.Default.List, "PDF-Überschriften öffnen") }
                    }
                })
                val current = result as? PdfPageResult.Page
                if (showHeadings && current != null) {
                    val visibleHeadings = headings.filter { it.page < current.total }
                    AlertDialog(onDismissRequest = { showHeadings = false }, title = { Text("Überschriften") },
                        text = {
                            LazyColumn {
                                items(visibleHeadings) { heading ->
                                    Column(Modifier.fillMaxWidth().clickable {
                                        index = heading.page; scrollReset++; showHeadings = false
                                    }.padding(vertical = 10.dp)) {
                                        Text(heading.text)
                                        Text("Seite ${heading.page + 1}", style = MaterialTheme.typography.bodySmall)
                                    }
                                }
                            }
                        }, confirmButton = { TextButton(onClick = { showHeadings = false }) { Text("Schließen") } })
                }
                when (val page = result) {
                    PdfPageResult.Loading -> Box(Modifier.weight(1f).fillMaxWidth(), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
                    PdfPageResult.Unavailable -> Box(Modifier.weight(1f).fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) {
                        Text("Das passende Original-PDF ist in dieser App-Version nicht verfügbar. Der Text bleibt weiterhin lesbar.")
                    }
                    is PdfPageResult.Page -> {
                        key(page.index, scrollReset) {
                            PdfPageCanvas(bitmap = page.bitmap, zoom = zoom, onZoomChange = { zoom = it },
                                modifier = Modifier.weight(1f).fillMaxWidth().testTag("pdfViewport")
                                    .semantics { contentDescription = "PDF-Seite ${page.index + 1} von ${page.total}" })
                        }
                        Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                            Text("Zoom")
                            Slider(value = zoom, onValueChange = { zoom = it }, valueRange = 1f..3f, modifier = Modifier.weight(1f).padding(horizontal = 8.dp).testTag("pdfZoom"))
                            Text("${(zoom * 100).toInt()} %")
                        }
                        Row(Modifier.fillMaxWidth().padding(8.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            TextButton(onClick = { index-- }, enabled = page.index > 0) { Text("Zurück") }
                            Text("${page.index + 1} / ${page.total}")
                            TextButton(onClick = { index++ }, enabled = page.index + 1 < page.total) { Text("Weiter") }
                        }
                    }
                }
            }
        }
    }
}
