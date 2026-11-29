import Foundation
import CryptoKit

// The manifest is produced by bundle_note_pdfs.py only after comparing PDF text
// against the exact bundled catalog. A stale PDF must never replace newer text.
enum NotePDFLocator {
    static func fileName(_ source: String) -> String? {
        let prefix = "Lernzettel: "
        guard source.hasPrefix(prefix) else { return nil }
        let name = String(source.dropFirst(prefix.count))
        guard name.range(of: #"^[A-Za-z0-9_]+\.pdf$"#, options: .regularExpression) != nil else { return nil }
        return name
    }
    static func textDigest(_ text: String) -> String {
        SHA256.hash(data: Data(text.utf8)).map { String(format: "%02x", $0) }.joined()
    }
    static func locate(directory: URL, source: String, text: String) -> URL? {
        guard let name = fileName(source),
              let manifest = try? Data(contentsOf: directory.appendingPathComponent("manifest.json")),
              manifest.count <= 1024 * 1024,
              let hashes = try? JSONDecoder().decode([String: String].self, from: manifest) else { return nil }
        let digest = textDigest(text)
        let url = directory.appendingPathComponent(name)
        guard hashes[name] == digest, FileManager.default.fileExists(atPath: url.path) else { return nil }
        return url
    }
}

// Font-derived positions are only trusted for the exact text they were built from.
struct NoteHeading: Decodable, Identifiable, Equatable {
    let line: Int
    let page: Int
    let text: String
    var id: Int { line }
}
private struct NoteHeadingEntry: Decodable {
    let digest: String
    let headings: [NoteHeading]
}
enum NoteHeadingIndex {
    static func load(directory: URL, source: String, text: String) -> [NoteHeading] {
        guard let name = NotePDFLocator.fileName(source),
              let data = try? Data(contentsOf: directory.appendingPathComponent("note_headings.json")),
              data.count <= 4 * 1024 * 1024,
              let entries = try? JSONDecoder().decode([String: NoteHeadingEntry].self, from: data),
              let entry = entries[name], entry.digest == NotePDFLocator.textDigest(text),
              entry.headings.count <= 1000 else { return [] }
        let lines = text.components(separatedBy: "\n")
        var previous = -1
        for heading in entry.headings {
            guard heading.line > previous, heading.line < lines.count, (0..<100).contains(heading.page),
                  !heading.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
                  lines[heading.line].trimmingCharacters(in: .whitespacesAndNewlines) == heading.text else { return [] }
            previous = heading.line
        }
        return entry.headings
    }
}

struct NoteTextBlock: Identifiable {
    let id: Int
    let text: String
    let heading: Bool
}
// No heuristic headings or source removal; only index positions may become headings.
func noteTextBlocks(_ text: String, headings: [NoteHeading]) -> [NoteTextBlock] {
    guard !text.isEmpty else { return [] }
    let lines = text.components(separatedBy: "\n")
    let headingLines = Set(headings.map(\.line))
    var blocks: [NoteTextBlock] = []
    var pending: [String] = []
    var start = 0
    func flush() {
        if !pending.isEmpty {
            blocks.append(NoteTextBlock(id: start, text: pending.joined(separator: "\n"), heading: false))
            pending.removeAll()
        }
    }
    for (index, line) in lines.enumerated() {
        if headingLines.contains(index) && !line.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            flush()
            blocks.append(NoteTextBlock(id: index, text: line, heading: true))
        } else {
            if pending.isEmpty { start = index }
            pending.append(line)
            if pending.count == 30 { flush() }
        }
    }
    flush()
    return blocks
}
