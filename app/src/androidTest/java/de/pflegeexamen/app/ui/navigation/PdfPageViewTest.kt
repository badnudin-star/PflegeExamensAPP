package de.pflegeexamen.app.ui.navigation

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.os.SystemClock
import android.view.MotionEvent
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith

/** The bitmap has a real visible marker, so resizing only an empty container cannot pass. */
@RunWith(AndroidJUnit4::class)
class PdfPageViewTest {
    @Test fun zoomChangesDrawnPixelsAndPanMovesThem() {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        instrumentation.runOnMainSync {
            val page = Bitmap.createBitmap(100, 100, Bitmap.Config.ARGB_8888)
            Canvas(page).apply {
                drawColor(Color.WHITE)
                drawRect(50f, 50f, 60f, 60f, Paint().apply { color = Color.BLACK })
            }
            val view = PdfPageView(instrumentation.targetContext)
            view.layout(0, 0, 200, 200)
            view.setPage(page)
            fun render(): Bitmap = Bitmap.createBitmap(200, 200, Bitmap.Config.ARGB_8888).also { view.draw(Canvas(it)) }
            assertEquals(Color.WHITE, render().getPixel(130, 110))
            view.setZoomAt(2f, 100f, 100f)
            assertEquals(Color.BLACK, render().getPixel(130, 110))
            assertEquals(2f, view.zoom, 0.01f)
            val time = SystemClock.uptimeMillis()
            fun send(action: Int, x: Float, y: Float) {
                val event = MotionEvent.obtain(time, SystemClock.uptimeMillis(), action, x, y, 0)
                view.dispatchTouchEvent(event)
                event.recycle()
            }
            send(MotionEvent.ACTION_DOWN, 150f, 150f)
            send(MotionEvent.ACTION_MOVE, 110f, 110f)
            send(MotionEvent.ACTION_UP, 110f, 110f)
            assertTrue(view.offsetX < -100f && view.offsetY < -100f)
            assertEquals(Color.BLACK, render().getPixel(70, 70))
            view.setZoom(1f)
            assertEquals(Color.WHITE, render().getPixel(130, 110))
        }
    }
}
