package de.pflegeexamen.app.ui.navigation

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import android.view.View
import kotlin.math.abs

/** Draws one rendered PDF page and applies a real focal-point zoom to its pixels. */
internal class PdfPageView(context: Context) : View(context) {
    private var bitmap: Bitmap? = null
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    internal var zoom = 1f
        private set
    internal var offsetX = 0f
        private set
    internal var offsetY = 0f
        private set
    var onZoomChanged: (Float) -> Unit = {}
    private var activePointer = MotionEvent.INVALID_POINTER_ID
    private var lastX = 0f
    private var lastY = 0f
    private var scaling = false

    private val detector = ScaleGestureDetector(context, object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
        override fun onScaleBegin(detector: ScaleGestureDetector): Boolean {
            scaling = true
            parent?.requestDisallowInterceptTouchEvent(true)
            return true
        }
        override fun onScale(detector: ScaleGestureDetector): Boolean {
            setZoomAt(zoom * detector.scaleFactor, detector.focusX, detector.focusY)
            return true
        }
        override fun onScaleEnd(detector: ScaleGestureDetector) { scaling = false }
    })

    fun setPage(page: Bitmap) {
        if (bitmap !== page) {
            bitmap = page
            offsetX = 0f
            offsetY = 0f
            clampOffsets()
            invalidate()
        }
    }

    fun setZoom(value: Float) { setZoomAt(value, width / 2f, height / 2f) }

    internal fun setZoomAt(value: Float, focusX: Float, focusY: Float) {
        if (!value.isFinite() || !focusX.isFinite() || !focusY.isFinite()) return
        val next = value.coerceIn(1f, 3f)
        if (abs(next - zoom) < 0.0001f) return
        val factor = next / zoom
        offsetX = focusX - (focusX - offsetX) * factor
        offsetY = focusY - (focusY - offsetY) * factor
        zoom = next
        clampOffsets()
        invalidate()
        onZoomChanged(zoom)
    }

    private fun clampOffsets() {
        val page = bitmap ?: return
        if (width <= 0 || height <= 0 || page.width <= 0) return
        val pageWidth = width * zoom
        val pageHeight = pageWidth * page.height / page.width
        offsetX = offsetX.coerceIn((width - pageWidth).coerceAtMost(0f), 0f)
        offsetY = offsetY.coerceIn((height - pageHeight).coerceAtMost(0f), 0f)
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        clampOffsets()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        canvas.drawColor(Color.WHITE)
        val page = bitmap ?: return
        if (width <= 0 || page.width <= 0) return
        val pageWidth = width * zoom
        val pageHeight = pageWidth * page.height / page.width
        canvas.drawBitmap(page, null, RectF(offsetX, offsetY, offsetX + pageWidth, offsetY + pageHeight), paint)
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        detector.onTouchEvent(event)
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                activePointer = event.getPointerId(0)
                lastX = event.x; lastY = event.y
                parent?.requestDisallowInterceptTouchEvent(true)
            }
            MotionEvent.ACTION_MOVE -> {
                val pointer = event.findPointerIndex(activePointer)
                if (pointer >= 0) {
                    val x = event.getX(pointer); val y = event.getY(pointer)
                    if (!detector.isInProgress && !scaling && event.pointerCount == 1) {
                        offsetX += x - lastX; offsetY += y - lastY
                        clampOffsets(); invalidate()
                    }
                    lastX = x; lastY = y
                }
            }
            MotionEvent.ACTION_POINTER_UP -> {
                if (event.getPointerId(event.actionIndex) == activePointer) {
                    val remaining = if (event.actionIndex == 0) 1 else 0
                    if (remaining < event.pointerCount) {
                        activePointer = event.getPointerId(remaining)
                        lastX = event.getX(remaining); lastY = event.getY(remaining)
                    }
                } else {
                    val current = event.findPointerIndex(activePointer)
                    if (current >= 0) { lastX = event.getX(current); lastY = event.getY(current) }
                }
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                activePointer = MotionEvent.INVALID_POINTER_ID
                scaling = false
                parent?.requestDisallowInterceptTouchEvent(false)
            }
        }
        return true
    }
}
