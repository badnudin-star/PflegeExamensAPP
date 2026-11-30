import XCTest
import UIKit

final class RankingFlowTests: XCTestCase {
    func testSyntheticRankingFlow() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments = ["-synthetic-ranking-ui"]
        app.launch()
        let name = app.textFields["ranking.name"]
        XCTAssertTrue(name.waitForExistence(timeout: 20))
        name.tap(); name.typeText("Testperson")
        app.navigationBars.firstMatch.tap()
        let register = app.buttons["ranking.register"]
        show(register, in: app); register.tap()
        let confirm = app.buttons["Anmeldung senden"]
        XCTAssertTrue(confirm.waitForExistence(timeout: 5)); confirm.tap()
        let load = app.buttons["ranking.load"]
        XCTAssertTrue(load.waitForExistence(timeout: 10)); show(load, in: app); load.tap()
        for _ in 0..<50 {
            let option = app.buttons["ranking.option.0"]
            XCTAssertTrue(option.waitForExistence(timeout: 10)); show(option, in: app); option.tap()
            let next = app.buttons["ranking.next"]
            XCTAssertTrue(next.waitForExistence(timeout: 10)); show(next, in: app); next.tap()
        }
        let submit = app.buttons["ranking.submit"]
        XCTAssertTrue(submit.waitForExistence(timeout: 10)); show(submit, in: app); submit.tap()
        let confirmSubmit = app.buttons["Einmalig abgeben"]
        XCTAssertTrue(confirmSubmit.waitForExistence(timeout: 5)); confirmSubmit.tap()
        let acknowledge = app.buttons["ranking.ack"]
        XCTAssertTrue(acknowledge.waitForExistence(timeout: 10)); show(acknowledge, in: app); acknowledge.tap()
        let deletion = app.buttons["ranking.delete"]
        show(deletion, in: app); deletion.tap()
        let confirmDelete = app.buttons["Konto löschen"]
        XCTAssertTrue(confirmDelete.waitForExistence(timeout: 5)); confirmDelete.tap()
        XCTAssertTrue(app.staticTexts["Die Löschung wurde bestätigt und der lokale Zugang entfernt."].waitForExistence(timeout: 10))
    }
    func testSyntheticRankingWelcomeRequiresExplicitChoice() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments = ["-synthetic-welcome-ui"]
        app.launch()
        let join = app.buttons["ranking.welcome.join"]
        XCTAssertTrue(join.waitForExistence(timeout: 15))
        XCTAssertFalse(join.isEnabled)
        let name = app.textFields["ranking.welcome.name"]
        name.tap(); name.typeText("Testperson")
        app.navigationBars.firstMatch.tap()
        XCTAssertTrue(join.isEnabled)
        join.tap()
        XCTAssertTrue(app.staticTexts["Willkommen abgeschlossen"].waitForExistence(timeout: 10))
    }
    func testSyntheticNoteOpensTextFirstAndPDFControls() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments = ["-synthetic-note-ui"]
        app.launch()
        XCTAssertTrue(app.buttons["Original-PDF anzeigen"].waitForExistence(timeout: 20))
        XCTAssertFalse(app.navigationBars["Original-Lernzettel"].exists)
        XCTAssertTrue(app.buttons["note.headings"].waitForExistence(timeout: 10))
        app.buttons["Original-PDF anzeigen"].tap()
        XCTAssertTrue(app.navigationBars["Original-Lernzettel"].waitForExistence(timeout: 10))
        let zoom = app.sliders["pdf.zoom"]
        XCTAssertTrue(zoom.waitForExistence(timeout: 10))
        let initialPixels = redPixels(app.screenshot().image)
        XCTAssertGreaterThan(initialPixels, 100, "Synthetic PDF marker must be visible")
        zoom.adjust(toNormalizedSliderPosition: 0.75)
        let zoomText = app.staticTexts["pdf.zoom.value"].label
        let zoomPercent = Int(zoomText.filter(\.isNumber)) ?? 0
        XCTAssertTrue((225...275).contains(zoomPercent), "Expected about 250%, saw \(zoomText)")
        let enlargedPixels = redPixels(app.screenshot().image)
        XCTAssertGreaterThan(enlargedPixels, initialPixels * 2, "Slider must enlarge actual PDF pixels")
        zoom.adjust(toNormalizedSliderPosition: 0)
        let resetPixels = redPixels(app.screenshot().image)
        XCTAssertLessThan(resetPixels, enlargedPixels / 2, "Slider must shrink actual PDF pixels")
        let document = app.descendants(matching: .any)["pdf.document"].firstMatch
        XCTAssertTrue(document.waitForExistence(timeout: 5), "PDF view must be accessible for pinch")
        document.pinch(withScale: 2, velocity: 1)
        let pinchedPixels = redPixels(app.screenshot().image)
        XCTAssertGreaterThan(pinchedPixels, resetPixels * 3 / 2, "Pinch must enlarge actual PDF pixels")
        let headings = app.buttons["pdf.headings"]
        XCTAssertTrue(headings.waitForExistence(timeout: 5))
        // PDFKit's accessibility scroll-to-visible can fail for navigation-bar
        // buttons after zoom; tap their on-screen position as a user would.
        headings.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        let heading = app.buttons["Synthetischer Lernzettel. – Seite 2"]
        XCTAssertTrue(heading.waitForExistence(timeout: 5), "PDF heading menu must open")
        heading.tap()
        XCTAssertTrue(app.staticTexts["Seite 2 / 2"].waitForExistence(timeout: 5))
        app.buttons["Schließen"].tap()
        XCTAssertTrue(app.buttons["Original-PDF anzeigen"].waitForExistence(timeout: 5))
    }
    func testOriginalPageIsInlineAndOpensAtItsPage() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments = ["-synthetic-note-ui"]
        app.launch()
        XCTAssertTrue(app.buttons["Original-PDF anzeigen"].waitForExistence(timeout: 15))
        XCTAssertFalse(app.navigationBars["Original-Lernzettel"].exists)
        let page = app.buttons["note.inlinePage.1"]
        show(page, in: app)
        XCTAssertTrue(page.waitForExistence(timeout: 10))
        page.tap()
        XCTAssertTrue(app.staticTexts["Seite 2 / 2"].waitForExistence(timeout: 10))
    }
    private func redPixels(_ image: UIImage) -> Int {
        guard let cgImage = image.cgImage else { return 0 }
        let width = cgImage.width, height = cgImage.height
        var pixels = [UInt8](repeating: 0, count: width * height * 4)
        return pixels.withUnsafeMutableBytes { bytes in
            guard let context = CGContext(data: bytes.baseAddress, width: width, height: height,
                bitsPerComponent: 8, bytesPerRow: width * 4, space: CGColorSpaceCreateDeviceRGB(),
                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return 0 }
            context.draw(cgImage, in: CGRect(x: 0, y: 0, width: width, height: height))
            let data = bytes.bindMemory(to: UInt8.self)
            var count = 0
            for index in stride(from: 0, to: data.count, by: 4) {
                if data[index] > 200 && data[index + 1] < 50 && data[index + 2] < 50 { count += 1 }
            }
            return count
        }
    }
    private func show(_ element: XCUIElement, in app: XCUIApplication) {
        if element.isHittable { return }
        for _ in 0..<8 {
            app.swipeUp()
            if element.isHittable { return }
        }
        for _ in 0..<8 {
            app.swipeDown()
            if element.isHittable { return }
        }
        XCTFail("Bedienelement nicht erreichbar: \(element.identifier)")
    }
}
