import XCTest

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
        zoom.adjust(toNormalizedSliderPosition: 0.75)
        XCTAssertTrue(app.staticTexts["pdf.zoom.value"].label.contains("250"))
        app.buttons["pdf.headings"].tap()
        app.buttons["Synthetischer Lernzettel. – Seite 2"].tap()
        XCTAssertTrue(app.staticTexts["Seite 2 / 2"].waitForExistence(timeout: 5))
        app.buttons["Schließen"].tap()
        XCTAssertTrue(app.buttons["Original-PDF anzeigen"].waitForExistence(timeout: 5))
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
