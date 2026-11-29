package de.pflegeexamen.app.ui.navigation

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color as AndroidColor
import android.graphics.Paint
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Slider
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.toPixelMap
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.unit.dp
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

/** A visible test marker ensures the gesture changes the actual drawn pixels. */
class PdfPageCanvasTest {
    @get:Rule val compose = createComposeRule()
    @Test fun pinchChangesPixelsAndDragMovesTheZoomedImage() {
        val bitmap = Bitmap.createBitmap(100, 100, Bitmap.Config.ARGB_8888)
        Canvas(bitmap).apply {
            drawColor(AndroidColor.WHITE)
            drawRect(50f, 50f, 60f, 60f, Paint().apply { color = AndroidColor.BLACK })
        }
        compose.setContent {
            var zoom by remember { mutableFloatStateOf(1f) }
            Column {
                PdfPageCanvas(bitmap, zoom, { zoom = it }, Modifier.size(200.dp).testTag("canvas"))
                Slider(value = zoom, onValueChange = { zoom = it }, valueRange = 1f..3f, modifier = Modifier.testTag("slider"))
            }
        }
        val node = compose.onNodeWithTag("canvas")
        fun sample(x: Float, y: Float): Float {
            val image = node.captureToImage()
            return image.toPixelMap()[(image.width * x).toInt(), (image.height * y).toInt()].red
        }
        assertTrue("marker initially outside sample", sample(0.65f, 0.55f) > 0.9f)
        node.performTouchInput {
            pinch(start0 = center - Offset(35f, 0f), end0 = center - Offset(100f, 0f),
                  start1 = center + Offset(35f, 0f), end1 = center + Offset(100f, 0f))
        }
        assertTrue("zoom must enlarge the visible marker", sample(0.65f, 0.55f) < 0.1f)
        fun markerLeft(): Int {
            val image = node.captureToImage()
            val pixels = image.toPixelMap()
            return (0 until image.width).firstOrNull { pixels[it, (image.height * 0.55f).toInt()].red < 0.1f } ?: -1
        }
        val start = markerLeft()
        node.performTouchInput { swipe(center, center - Offset(width * 0.2f, 0f), durationMillis = 500) }
        val left = markerLeft()
        assertTrue("drag left must move the actual marker: $start -> $left", left >= 0 && left < start)
        node.performTouchInput { swipe(center, center + Offset(width * 0.2f, 0f), durationMillis = 500) }
        val right = markerLeft()
        assertTrue("drag right must move the actual marker: $left -> $right", right > left)
        val slider = compose.onNodeWithTag("slider")
        slider.performSemanticsAction(androidx.compose.ui.semantics.SemanticsActions.SetProgress) { it(1f) }
        assertTrue("slider reset must shrink the actual marker", sample(0.65f, 0.55f) > 0.9f)
        slider.performSemanticsAction(androidx.compose.ui.semantics.SemanticsActions.SetProgress) { it(2.5f) }
        assertTrue("slider must enlarge the actual marker", sample(0.65f, 0.55f) < 0.1f)
    }
}
