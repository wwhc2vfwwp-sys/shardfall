import Foundation
import CryptoKit

var failed = 0
func check(_ ok: Bool, _ name: String) { print(ok ? "ok   \(name)" : "FAIL \(name)"); if !ok { failed += 1 } }

@main struct Tests {
    static func main() throws {
        let fm = FileManager.default
        let root = fm.temporaryDirectory.appendingPathComponent("sf-tests-\(UUID().uuidString)")
        try fm.createDirectory(at: root, withIntermediateDirectories: true)
        defer { try? fm.removeItem(at: root) }
        let bundled = root.appendingPathComponent("bundled.html")
        try Data("v1".utf8).write(to: bundled)
        let key = Curve25519.Signing.PrivateKey(), pub = key.publicKey
        func signed(_ v: Int, _ s: String) throws -> (Data, Manifest) {
            let d = Data(s.utf8), h = sha256hex(d)
            return (d, Manifest(version: v, sha256: h, signature: try key.signature(for: signedText(v, h)).base64EncodedString()))
        }
        let store = Store(dir: root.appendingPathComponent("store"), bundled: bundled, bundledVersion: 1)
        func text() -> String { String(decoding: (try? Data(contentsOf: store.active().url)) ?? Data(), as: UTF8.self) }
        func refused(_ d: Data, _ m: Manifest) -> Bool { do { try store.install(d, m, key: pub); return false } catch { return true } }

        check(store.active().version == 1 && text() == "v1", "fresh start uses the built-in game")
        let (d2, m2) = try signed(2, "v2")
        check(store.offers(m2), "a higher version is offered")
        check(!store.offers(try signed(1, "x").1), "the same version is ignored")
        check(!store.offers(try signed(0, "x").1), "a lower version is ignored")
        check(refused(Data("v".utf8), m2), "a half-finished download is refused")
        check(refused(Data("v?".utf8), m2), "an altered download is refused")
        check(refused(d2, Manifest(version: 9, sha256: m2.sha256, signature: m2.signature)), "a changed version number is refused")
        let other = Curve25519.Signing.PrivateKey()
        check(refused(d2, Manifest(version: 2, sha256: m2.sha256, signature: try other.signature(for: signedText(2, m2.sha256)).base64EncodedString())), "another signer is refused")
        check(store.active().version == 1 && text() == "v1", "refused downloads leave the old version")
        try store.install(d2, m2, key: pub)
        check(store.active().version == 2 && text() == "v2", "a good update becomes active")
        let (d3, m3) = try signed(3, "v3")
        try store.install(d3, m3, key: pub)
        store.rollback()
        check(store.active().version == 2 && text() == "v2", "a version that will not start falls back to the previous one")
        check(!store.offers(m3), "a version that failed is not offered again")
        store.rollback()
        check(store.active().version == 1 && text() == "v1", "falling back twice reaches the built-in game")
        check(Store(dir: root.appendingPathComponent("store"), bundled: bundled, bundledVersion: 5).active().version == 5, "a newer app beats an older download")
        print(failed == 0 ? "All tests passed" : "\(failed) FAILED"); exit(failed == 0 ? 0 : 1)
    }
}
