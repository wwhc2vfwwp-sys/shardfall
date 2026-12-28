import Foundation
import CryptoKit

/// Describes one published version of the game.
struct Manifest: Codable { let version: Int; let sha256: String; let signature: String }
struct BadDownload: Error {}

func sha256hex(_ d: Data) -> String { SHA256.hash(data: d).map { String(format: "%02x", $0) }.joined() }
/// What gets signed: the version number is included so it cannot be swapped.
func signedText(_ version: Int, _ hash: String) -> Data { Data("shardfall \(version) \(hash)".utf8) }

func verify(_ data: Data, _ m: Manifest, key: Curve25519.Signing.PublicKey) -> Bool {
    guard sha256hex(data) == m.sha256, let sig = Data(base64Encoded: m.signature) else { return false }
    return key.isValidSignature(sig, for: signedText(m.version, m.sha256))
}

/// Keeps the downloaded game and the one before it. The app's built-in game is the last resort.
final class Store {
    private let dir: URL, bundled: URL, bundledVersion: Int
    private let fm = FileManager.default
    init(dir: URL, bundled: URL, bundledVersion: Int) {
        self.dir = dir; self.bundled = bundled; self.bundledVersion = bundledVersion
        try? fm.createDirectory(at: dir, withIntermediateDirectories: true)
    }
    private func file(_ n: String) -> URL { dir.appendingPathComponent(n) }
    private func number(_ n: String) -> Int? {
        (try? String(contentsOf: file(n), encoding: .utf8)).flatMap { Int($0.trimmingCharacters(in: .whitespacesAndNewlines)) }
    }
    private var failedVersions: [Int] {
        ((try? String(contentsOf: file("failed"), encoding: .utf8)) ?? "").split(separator: "\n").compactMap { Int($0) }
    }
    func active() -> (url: URL, version: Int) {
        if let v = number("current.version"), v > bundledVersion, fm.fileExists(atPath: file("current.html").path) {
            return (file("current.html"), v)
        }
        return (bundled, bundledVersion)
    }
    func offers(_ m: Manifest) -> Bool { m.version > active().version && !failedVersions.contains(m.version) }
    func install(_ data: Data, _ m: Manifest, key: Curve25519.Signing.PublicKey) throws {
        guard offers(m), verify(data, m, key: key) else { throw BadDownload() }
        try data.write(to: file("new.html"), options: .atomic)
        if active().url != bundled { move("current", to: "previous") } else { remove("previous") }
        try fm.moveItem(at: file("new.html"), to: file("current.html"))
        try String(m.version).write(to: file("current.version"), atomically: true, encoding: .utf8)
    }
    /// The active download would not start: drop it and go back one.
    func rollback() {
        guard active().url != bundled else { return }
        let bad = failedVersions + [active().version]
        try? bad.map(String.init).joined(separator: "\n").write(to: file("failed"), atomically: true, encoding: .utf8)
        remove("current"); move("previous", to: "current")
    }
    private func remove(_ n: String) { for e in ["html", "version"] { try? fm.removeItem(at: file("\(n).\(e)")) } }
    private func move(_ a: String, to b: String) {
        remove(b)
        for e in ["html", "version"] { try? fm.moveItem(at: file("\(a).\(e)"), to: file("\(b).\(e)")) }
    }
}
