import SwiftUI
import PDFKit

struct NotePDFView: View {
    let source: String
    let text: String
    let headings: [NoteHeading]
    let initialPage: Int
    @Environment(\.dismiss) private var dismiss
    @StateObject private var controller = NotePDFController()
    private let document: PDFDocument?
    init(source: String, text: String, headings: [NoteHeading], initialPage: Int = 0) {
        self.source = source
        self.text = text
        self.headings = headings
        self.initialPage = initialPage
        if let directory = Bundle.main.url(forResource: "note_pdfs", withExtension: nil),
           let url = NotePDFLocator.locate(directory: directory, source: source, text: text),
           let pdf = PDFDocument(url: url), (1...100).contains(pdf.pageCount) {
            self.document = pdf
        } else { self.document = nil }
    }
    var body: some View {
        NavigationStack {
            Group {
                if let pdf = document {
                    VStack(spacing: 4) {
                        PDFDocumentView(document: pdf, controller: controller, initialPage: initialPage)
                            .accessibilityIdentifier("pdf.document")
                        Text("Seite \(controller.pageNumber) / \(pdf.pageCount)")
                            .font(.caption).accessibilityIdentifier("pdf.page")
                        HStack {
                            Text("Zoom")
                            Slider(value: Binding(get: { controller.zoom }, set: { controller.setZoom($0) }), in: 1...3)
                                .accessibilityIdentifier("pdf.zoom")
                            Text("\(Int((controller.zoom * 100).rounded())) %").monospacedDigit()
                                .accessibilityIdentifier("pdf.zoom.value")
                        }.padding(.horizontal)
                    }
                } else { Text("Das passende Original-PDF ist in dieser App-Version nicht verfügbar. Der Text bleibt weiterhin lesbar.").padding() }
            }
            .navigationTitle("Original-Lernzettel").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarLeading) {
                    if document != nil && !headings.isEmpty {
                        Menu("Überschriften") {
                            ForEach(headings) { heading in
                                Button("\(heading.text) – Seite \(heading.page + 1)") { controller.goTo(page: heading.page) }
                            }
                        }.accessibilityIdentifier("pdf.headings")
                    }
                }
                ToolbarItem(placement: .confirmationAction) { Button("Schließen") { dismiss() } }
            }
        }
    }
}

/// The slider and PDFKit's native pinch gesture both act on the PDFView's real scale.
@MainActor
final class NotePDFController: ObservableObject {
    @Published private(set) var zoom: Double = 1
    @Published private(set) var pageNumber: Int = 1
    weak var view: PDFView?
    func updatePage() {
        guard let view = view, let document = view.document, let page = view.currentPage else { return }
        let index = document.index(for: page)
        guard (0..<document.pageCount).contains(index) else { return }
        let number = index + 1
        if pageNumber != number { pageNumber = number }
    }
    func setZoom(_ value: Double) {
        guard let view = view else { return }
        let fit = view.scaleFactorForSizeToFit
        guard fit.isFinite, fit > 0 else { return }
        view.autoScales = false
        view.minScaleFactor = fit
        view.maxScaleFactor = fit * 3
        view.scaleFactor = fit * CGFloat(min(3, max(1, value)))
        updateZoom()
    }
    func updateZoom() {
        guard let view = view else { return }
        let fit = view.scaleFactorForSizeToFit
        guard fit.isFinite, fit > 0, view.scaleFactor.isFinite else { return }
        let next = min(3, max(1, Double(view.scaleFactor / fit)))
        if abs(zoom - next) > 0.001 { zoom = next }
    }
    func goTo(page: Int) {
        guard let view = view, let document = view.document,
              page >= 0, page < document.pageCount, let destination = document.page(at: page) else { return }
        view.go(to: destination)
    }
}

private final class BoundedPDFView: PDFView {
    var initialPage: Int?
    override func layoutSubviews() {
        super.layoutSubviews()
        if bounds.width > 0, bounds.height > 0, let index = initialPage,
           let document = document, let page = document.page(at: index) {
            initialPage = nil
            // PDFKit may reset its scroll position during its first layout.
            DispatchQueue.main.async { [weak self] in self?.go(to: page) }
        }
        let fit = scaleFactorForSizeToFit
        if fit.isFinite && fit > 0 {
            minScaleFactor = fit
            maxScaleFactor = fit * 3
        }
    }
}

struct PDFDocumentView: UIViewRepresentable {
    let document: PDFDocument
    @ObservedObject var controller: NotePDFController
    let initialPage: Int
    func makeUIView(context: Context) -> PDFView {
        let view = BoundedPDFView()
        view.autoScales = true
        view.displayMode = .singlePageContinuous
        view.displayDirection = .vertical
        view.document = document
        view.initialPage = (0..<document.pageCount).contains(initialPage) ? initialPage : 0
        controller.view = view
        context.coordinator.observe(view)
        return view
    }
    func updateUIView(_ view: PDFView, context: Context) {
        if view.document?.documentURL != document.documentURL { view.document = document }
        controller.view = view
    }
    func makeCoordinator() -> Coordinator { Coordinator(controller: controller) }
    final class Coordinator {
        let controller: NotePDFController
        var observers: [NSObjectProtocol] = []
        init(controller: NotePDFController) { self.controller = controller }
        func observe(_ view: PDFView) {
            observers.append(NotificationCenter.default.addObserver(forName: .PDFViewScaleChanged, object: view, queue: .main) { [weak controller] _ in
                DispatchQueue.main.async { controller?.updateZoom() }
            })
            observers.append(NotificationCenter.default.addObserver(forName: .PDFViewPageChanged, object: view, queue: .main) { [weak controller] _ in
                DispatchQueue.main.async { controller?.updatePage() }
            })
        }
        deinit { for observer in observers { NotificationCenter.default.removeObserver(observer) } }
    }
}

/// A digest-matched original page remains visible alongside searchable text.
struct InlinePDFPage: View {
    let source: String
    let text: String
    let page: Int
    let open: () -> Void
    @State private var image: UIImage?
    @State private var unavailable = false
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("Originalseite \(page + 1) · Tabellen, Bilder und Layout").font(.caption.bold())
            if let image = image {
                Button(action: open) {
                    Image(uiImage: image).resizable().scaledToFit()
                }.buttonStyle(.plain).accessibilityLabel("Originalseite \(page + 1); antippen zum Vergrößern")
                    .accessibilityIdentifier("note.inlinePage.\(page)")
            } else if unavailable {
                Text("Originalseite nicht verfügbar. Tabellen und Bilder können hier fehlen.").font(.caption)
            } else { ProgressView("Originalseite wird geladen …") }
        }.task(id: source + "\u{0}" + text + "\u{0}\(page)") {
            image = nil; unavailable = false
            guard let directory = Bundle.main.url(forResource: "note_pdfs", withExtension: nil) else { unavailable = true; return }
            let result: UIImage? = await Task.detached(priority: .userInitiated) {
                guard let url = NotePDFLocator.locate(directory: directory, source: source, text: text),
                      let document = PDFDocument(url: url), (1...100).contains(document.pageCount),
                      (0..<document.pageCount).contains(page), let pdfPage = document.page(at: page) else { return nil }
                let bounds = pdfPage.bounds(for: .mediaBox)
                guard bounds.width > 0, bounds.height > 0 else { return nil }
                let scale = min(720 / bounds.width, 1200 / bounds.height)
                return pdfPage.thumbnail(of: CGSize(width: bounds.width * scale, height: bounds.height * scale), for: .mediaBox)
            }.value
            if !Task.isCancelled { image = result; unavailable = result == nil }
        }
    }
}
