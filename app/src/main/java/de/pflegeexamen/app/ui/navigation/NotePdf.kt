package de.pflegeexamen.app.ui.navigation

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color as AndroidColor
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.gestures.rememberTransformableState
import androidx.compose.foundation.gestures.transformable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.List
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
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

/** Availability is guarded by the same text digest as rendering; never show a stale PDF. */
internal fun matchingNotePdfAvailable(context: Context, source: String?, body: String): Boolean {
    return try {
        val name = source?.let(::notePdfName) ?: return false
        val manifest = context.assets.open("$PDF_DIR/manifest.json").bufferedReader(Charsets.UTF_8).use { it.readText() }
        val digest = Json.parseToJsonElement(manifest).jsonObject[name]?.jsonPrimitive?.content
        if (digest != noteTextDigest(body)) return false
        context.assets.open("$PDF_DIR/$name").use { }
        true
    } catch (_: Exception) { false }
}

@Serializable
internal data class PdfHeading(val line: Int, val page: Int, val text: String)
@Serializable
private data class PdfHeadingIndex(val digest: String, val headings: List<PdfHeading>)

/** Font-derived headings only apply to the exact text used to build the index. */
internal fun loadNoteHeadings(context: Context, source: String?, body: String): List<PdfHeading> {
    return try {
        val name = source?.let(::notePdfName) ?: return emptyList()
        val data = context.assets.open("private/note_headings.json").bufferedReader(Charsets.UTF_8).use { it.readText() }
        val index = Json.decodeFromString<Map<String, PdfHeadingIndex>>(data)[name] ?: return emptyList()
        if (index.digest != noteTextDigest(body)) return emptyList()
        val lines = body.split('\n')
        val headings = index.headings
        if (headings.size > 1000 || headings.map { it.line }.distinct().size != headings.size ||
            headings.zipWithNext().any { (a, b) -> a.line >= b.line } ||
            headings.any { it.page !in 0..99 || it.text.isBlank() || lines.getOrNull(it.line)?.trim() != it.text }) return emptyList()
        headings
    } catch (_: Exception) { emptyList() }
}

private sealed interface PdfPageResult {
    data object Loading : PdfPageResult
    data object Unavailable : PdfPageResult
    data class Page(val bitmap: Bitmap, val index: Int, val total: Int) : PdfPageResult
}

/** Only show a PDF if it is the exact source of the text currently on screen. */
private fun renderPage(context: Context, source: String, body: String, index: Int): PdfPageResult {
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
                    val scale = minOf(1200.0 / page.width, 2000.0 / page.height)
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

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun NotePdfDialog(source: String, body: String, headings: List<PdfHeading>, dismiss: () -> Unit) {
    val context = LocalContext.current.applicationContext
    var index by rememberSaveable(source, body) { mutableIntStateOf(0) }
    var zoom by rememberSaveable(source, body) { mutableFloatStateOf(1f) }
    var showHeadings by rememberSaveable(source, body) { mutableStateOf(false) }
    var scrollReset by remember(source, body) { mutableIntStateOf(0) }
    val transform = rememberTransformableState { zoomChange, _, _ ->
        zoom = (zoom * zoomChange).coerceIn(1f, 3f)
    }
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
                        BoxWithConstraints(Modifier.weight(1f).fillMaxWidth()) {
                            val pageWidth = maxWidth * zoom
                            key(page.index, scrollReset) {
                                Box(Modifier.fillMaxSize().testTag("pdfViewport").transformable(transform)
                                    .horizontalScroll(rememberScrollState()).verticalScroll(rememberScrollState()),
                                    contentAlignment = Alignment.TopStart) {
                                    Image(page.bitmap.asImageBitmap(), contentDescription = "PDF-Seite ${page.index + 1} von ${page.total}", modifier = Modifier.width(pageWidth))
                                }
                            }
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
