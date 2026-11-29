package de.pflegeexamen.app.ui.navigation

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color as AndroidColor
import android.graphics.Paint
import androidx.compose.foundation.layout.size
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
            PdfPageCanvas(bitmap, zoom, { zoom = it }, Modifier.size(200.dp).testTag("canvas"))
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
        node.performTouchInput { swipeLeft() }
        assertTrue("drag must move the actual marker", sample(0.65f, 0.55f) > 0.9f)
    }
}
