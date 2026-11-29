package de.pflegeexamen.app.ui.navigation

import android.graphics.Bitmap
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import kotlin.math.abs
import kotlin.math.roundToInt

/** A single gesture handler transforms the drawn page, rather than its layout box. */
@Composable
internal fun PdfPageCanvas(bitmap: Bitmap, zoom: Float, onZoomChange: (Float) -> Unit, modifier: Modifier = Modifier) {
    val image = remember(bitmap) { bitmap.asImageBitmap() }
    var localZoom by remember(bitmap) { mutableFloatStateOf(zoom.coerceIn(1f, 3f)) }
    var offsetX by remember(bitmap) { mutableFloatStateOf(0f) }
    var offsetY by remember(bitmap) { mutableFloatStateOf(0f) }
    var viewport by remember { mutableStateOf(IntSize.Zero) }
    val updateZoom by rememberUpdatedState(onZoomChange)
    fun clamp() {
        if (viewport.width <= 0 || viewport.height <= 0 || bitmap.width <= 0) return
        val pageWidth = viewport.width * localZoom
        val pageHeight = pageWidth * bitmap.height / bitmap.width
        offsetX = offsetX.coerceIn((viewport.width - pageWidth).coerceAtMost(0f), 0f)
        offsetY = offsetY.coerceIn((viewport.height - pageHeight).coerceAtMost(0f), 0f)
    }
    LaunchedEffect(zoom, viewport) {
        val next = zoom.coerceIn(1f, 3f)
        if (abs(next - localZoom) > 0.0001f) {
            val factor = next / localZoom
            val x = viewport.width / 2f; val y = viewport.height / 2f
            offsetX = x - (x - offsetX) * factor
            offsetY = y - (y - offsetY) * factor
            localZoom = next
        }
        clamp()
    }
    Canvas(modifier.clipToBounds().onSizeChanged { viewport = it }.pointerInput(bitmap) {
        detectTransformGestures { centroid, pan, zoomChange, _ ->
            val next = (localZoom * zoomChange).coerceIn(1f, 3f)
            val factor = next / localZoom
            offsetX = centroid.x - (centroid.x - offsetX) * factor + pan.x
            offsetY = centroid.y - (centroid.y - offsetY) * factor + pan.y
            localZoom = next
            clamp()
            updateZoom(next)
        }
    }) {
        val pageWidth = size.width * localZoom
        val pageHeight = pageWidth * bitmap.height / bitmap.width
        drawImage(image, dstOffset = IntOffset(offsetX.roundToInt(), offsetY.roundToInt()),
            dstSize = IntSize(pageWidth.roundToInt().coerceAtLeast(1), pageHeight.roundToInt().coerceAtLeast(1)))
    }
}
