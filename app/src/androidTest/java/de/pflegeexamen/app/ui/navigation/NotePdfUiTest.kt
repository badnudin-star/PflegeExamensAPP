package de.pflegeexamen.app.ui.navigation

import androidx.compose.ui.test.*
import androidx.compose.ui.geometry.Offset
import org.junit.Assert.assertTrue
import androidx.compose.ui.test.junit4.createComposeRule
import de.pflegeexamen.app.ui.theme.PflegeExamenTheme
import org.junit.Rule
import org.junit.Test

/** The debug APK contains a two-page synthetic PDF; no Drive data is used. */
class NotePdfUiTest {
    @get:Rule val compose = createComposeRule()

    @Test fun matchingPdfRendersBothPages() {
        compose.setContent { PflegeExamenTheme {
            NoteScreen("Test", "Lernzettel", "Synthetischer Lernzettel.", "", null, {}, {}, {}, "Lernzettel: Synthetisch.pdf")
        } }
        compose.onNodeWithContentDescription("PDF-Seite 1 von 2").assertDoesNotExist()
        compose.onNodeWithText("Original-PDF anzeigen").performScrollTo().performClick()
        compose.waitUntil(10000) { compose.onAllNodesWithContentDescription("PDF-Seite 1 von 2").fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithContentDescription("PDF-Seite 1 von 2").assertIsDisplayed()
        compose.onNodeWithText("Zoom").assertIsDisplayed()
        compose.onNodeWithText("Weiter").performClick()
        compose.waitUntil(10000) { compose.onAllNodesWithContentDescription("PDF-Seite 2 von 2").fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithContentDescription("PDF-Seite 2 von 2").assertIsDisplayed()
        compose.onNodeWithContentDescription("Schließen").performClick()
        compose.onNodeWithText("Original-PDF anzeigen").assertExists()
    }

    @Test fun originalPageAppearsInlineAndOpensAtCorrectPage() {
        compose.setContent { PflegeExamenTheme {
            NoteScreen("Test", "Lernzettel", "Synthetischer Lernzettel.", "", null, {}, {}, {}, "Lernzettel: Synthetisch.pdf")
        } }
        compose.onNodeWithContentDescription("PDF-Seite 1 von 2").assertDoesNotExist()
        compose.waitUntil(10000) { compose.onAllNodesWithTag("inlinePdfPage-1").fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithTag("inlinePdfPage-1").performScrollTo().performClick()
        compose.waitUntil(10000) { compose.onAllNodesWithContentDescription("PDF-Seite 2 von 2").fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithContentDescription("PDF-Seite 2 von 2").assertIsDisplayed()
    }

    @Test fun fontIndexedHeadingOpensTheCorrectPdfPage() {
        compose.setContent { PflegeExamenTheme {
            NoteScreen("Test", "Lernzettel", "Synthetischer Lernzettel.", "", null, {}, {}, {}, "Lernzettel: Synthetisch.pdf")
        } }
        compose.onNodeWithText("Original-PDF anzeigen").performScrollTo().performClick()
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
        compose.onNodeWithText("Original-PDF anzeigen").performScrollTo().performClick()
        compose.waitUntil(10000) { compose.onAllNodesWithContentDescription("PDF-Seite 1 von 2").fetchSemanticsNodes().isNotEmpty() }
        val slider = compose.onNodeWithTag("pdfZoom")
        compose.onNodeWithTag("pdfViewport").performTouchInput {
            pinch(start0 = center - Offset(35f, 0f), end0 = center - Offset(100f, 0f),
                  start1 = center + Offset(35f, 0f), end1 = center + Offset(100f, 0f))
        }
        val enlarged = slider.fetchSemanticsNode().config[androidx.compose.ui.semantics.SemanticsProperties.ProgressBarRangeInfo].current
        assertTrue("Pinch must actually increase the zoom, was $enlarged", enlarged > 1.2f)
        slider.performSemanticsAction(androidx.compose.ui.semantics.SemanticsActions.SetProgress) { it(1f) }
        val reset = slider.fetchSemanticsNode().config[androidx.compose.ui.semantics.SemanticsProperties.ProgressBarRangeInfo].current
        assertTrue("Slider must reset the zoom", reset < enlarged)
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
