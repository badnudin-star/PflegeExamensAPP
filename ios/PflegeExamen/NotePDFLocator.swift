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
struct NoteHeadingEntry: Decodable {
    let digest: String
    let headings: [NoteHeading]
    let pageEnds: [Int]?
}
enum NoteHeadingIndex {
    static func load(directory: URL, source: String, text: String) -> [NoteHeading] {
        loadLayout(directory: directory, source: source, text: text)?.headings ?? []
    }
    static func loadLayout(directory: URL, source: String, text: String) -> NoteHeadingEntry? {
        guard let name = NotePDFLocator.fileName(source),
              let data = try? Data(contentsOf: directory.appendingPathComponent("note_headings.json")),
              data.count <= 4 * 1024 * 1024,
              let entries = try? JSONDecoder().decode([String: NoteHeadingEntry].self, from: data),
              let entry = entries[name], entry.digest == NotePDFLocator.textDigest(text),
              entry.headings.count <= 1000 else { return nil }
        let lines = text.components(separatedBy: "\n")
        let pages = entry.pageEnds ?? []
        guard pages.count <= 100, pages.allSatisfy({ (0..<lines.count).contains($0) }),
              zip(pages, pages.dropFirst()).allSatisfy({ $0.0 <= $0.1 }) else { return nil }
        var previous = -1
        for heading in entry.headings {
            guard heading.line > previous, heading.line < lines.count, (0..<100).contains(heading.page),
                  !heading.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
                  lines[heading.line].trimmingCharacters(in: .whitespacesAndNewlines) == heading.text else { return nil }
            previous = heading.line
        }
        return entry
    }
}

struct NoteTextBlock: Identifiable {
    let id: Int
    let text: String
    let heading: Bool
}
// No heuristic headings or source removal; only index positions may become headings.
func noteTextBlocks(_ text: String, headings: [NoteHeading], pageEnds: [Int] = []) -> [NoteTextBlock] {
    guard !text.isEmpty else { return [] }
    let lines = text.components(separatedBy: "\n")
    let headingLines = Set(headings.map(\.line))
    let pageBreaks = Set(pageEnds.map { $0 + 1 })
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
        if pageBreaks.contains(index) { flush() }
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

func notePagesAfterBlocks(_ blocks: [NoteTextBlock], pageEnds: [Int]) -> [Int: [Int]] {
    var result: [Int: [Int]] = [:]
    var page = 0
    for block in blocks {
        let end = block.id + block.text.filter { $0 == "\n" }.count
        while page < pageEnds.count && pageEnds[page] <= end {
            result[block.id, default: []].append(page)
            page += 1
        }
    }
    return result
}
