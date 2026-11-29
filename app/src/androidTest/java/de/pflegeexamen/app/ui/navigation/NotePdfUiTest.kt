package de.pflegeexamen.app.ui.navigation

import androidx.compose.ui.test.*
import androidx.compose.ui.geometry.Offset
import org.junit.Assert.assertTrue
import androidx.compose.ui.test.junit4.createComposeRule
import de.pflegeexamen.app.ui.theme.PflegeExamenTheme
import org.junit.Rule
import org.junit.Test

/** The debug APK contains a two-page blank synthetic PDF; no Drive data is used. */
class NotePdfUiTest {
    @get:Rule val compose = createComposeRule()

    @Test fun matchingPdfRendersBothPages() {
        compose.setContent { PflegeExamenTheme {
            NoteScreen("Test", "Lernzettel", "Synthetischer Lernzettel.", "", null, {}, {}, {}, "Lernzettel: Synthetisch.pdf")
        } }
        compose.waitUntil(10000) { compose.onAllNodesWithContentDescription("PDF-Seite 1 von 2").fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithContentDescription("PDF-Seite 1 von 2").assertIsDisplayed()
        compose.onNodeWithText("Zoom").assertIsDisplayed()
        compose.onNodeWithText("Weiter").performClick()
        compose.waitUntil(10000) { compose.onAllNodesWithContentDescription("PDF-Seite 2 von 2").fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithContentDescription("PDF-Seite 2 von 2").assertIsDisplayed()
        compose.onNodeWithContentDescription("Schließen").performClick()
        compose.onNodeWithText("Original-PDF anzeigen").assertExists()
    }

    @Test fun fontIndexedHeadingOpensTheCorrectPdfPage() {
        compose.setContent { PflegeExamenTheme {
            NoteScreen("Test", "Lernzettel", "Synthetischer Lernzettel.", "", null, {}, {}, {}, "Lernzettel: Synthetisch.pdf")
        } }
        compose.waitUntil(10000) { compose.onAllNodesWithContentDescription("PDF-Überschriften öffnen").fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithContentDescription("PDF-Überschriften öffnen").performClick()
        compose.onNode(hasText("Synthetischer Lernzettel.") and hasClickAction()).performClick()
        compose.waitUntil(10000) { compose.onAllNodesWithContentDescription("PDF-Seite 2 von 2").fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithContentDescription("PDF-Seite 2 von 2").assertIsDisplayed()
    }

    @Test fun pinchAndSliderReallyChangePageSize() {
        compose.setContent { PflegeExamenTheme {
            NoteScreen("Test", "Lernzettel", "Synthetischer Lernzettel.", "", null, {}, {}, {}, "Lernzettel: Synthetisch.pdf")
        } }
        compose.waitUntil(10000) { compose.onAllNodesWithContentDescription("PDF-Seite 1 von 2").fetchSemanticsNodes().isNotEmpty() }
        val page = compose.onNodeWithContentDescription("PDF-Seite 1 von 2")
        val originalWidth = page.fetchSemanticsNode().size.width
        compose.onNodeWithTag("pdfViewport").performTouchInput {
            pinch(start0 = center - Offset(35f, 0f), end0 = center - Offset(100f, 0f),
                  start1 = center + Offset(35f, 0f), end1 = center + Offset(100f, 0f))
        }
        val enlargedWidth = page.fetchSemanticsNode().size.width
        assertTrue("Pinch must enlarge the actual PDF page", enlargedWidth > originalWidth * 1.2f)
        val initialPosition = page.fetchSemanticsNode().positionInRoot
        compose.onNodeWithTag("pdfViewport").performTouchInput { swipeLeft() }
        assertTrue("Zoomed page must pan horizontally", page.fetchSemanticsNode().positionInRoot.x < initialPosition.x)
        val beforeVertical = page.fetchSemanticsNode().positionInRoot
        compose.onNodeWithTag("pdfViewport").performTouchInput { swipeUp() }
        assertTrue("Zoomed page must pan vertically", page.fetchSemanticsNode().positionInRoot.y < beforeVertical.y)
        compose.onNodeWithTag("pdfZoom").performSemanticsAction(androidx.compose.ui.semantics.SemanticsActions.SetProgress) { it(1f) }
        assertTrue("Slider must resize the actual PDF page", page.fetchSemanticsNode().size.width < enlargedWidth)
    }

    @Test fun searchOpensTextWithMatchingPdfAvailable() {
        compose.setContent { PflegeExamenTheme {
            NoteScreen("Test", "Lernzettel", "Synthetischer Lernzettel.", "Lernzettel", null, {}, {}, {}, "Lernzettel: Synthetisch.pdf")
        } }
        compose.onNodeWithText("Suchtreffer: Lernzettel").assertExists()
        compose.onNodeWithContentDescription("PDF-Seite 1 von 2").assertDoesNotExist()
        compose.onNodeWithText("Original-PDF anzeigen").performScrollTo().performClick()
        compose.waitUntil(10000) { compose.onAllNodesWithContentDescription("PDF-Seite 1 von 2").fetchSemanticsNodes().isNotEmpty() }
    }

    @Test fun changedTextCannotShowOutdatedPdf() {
        compose.setContent { PflegeExamenTheme {
            NoteScreen("Test", "Lernzettel", "Anderer Text.", "", null, {}, {}, {}, "Lernzettel: Synthetisch.pdf")
        } }
        compose.onNodeWithText("Original-PDF anzeigen").performScrollTo().performClick()
        compose.waitUntil(10000) { compose.onAllNodesWithText("Das passende Original-PDF ist in dieser App-Version nicht verfügbar. Der Text bleibt weiterhin lesbar.").fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithText("Das passende Original-PDF ist in dieser App-Version nicht verfügbar. Der Text bleibt weiterhin lesbar.").assertIsDisplayed()
    }
}
