import Foundation
import CryptoKit
// Owner's tool. `sign key <secretFile> <publicFile>` makes the key once; `sign release <secretFile> <game> <version> <outDir>` signs a release.
@main struct Sign {
    static func main() throws {
        let a = Array(CommandLine.arguments.dropFirst())
        let secret = URL(fileURLWithPath: a[1])
        if a[0] == "key" {
            let fm = FileManager.default
            if !fm.fileExists(atPath: secret.path) {
                try fm.createDirectory(at: secret.deletingLastPathComponent(), withIntermediateDirectories: true)
                fm.createFile(atPath: secret.path, contents: Curve25519.Signing.PrivateKey().rawRepresentation, attributes: [.posixPermissions: 0o600])
            }
            let key = try Curve25519.Signing.PrivateKey(rawRepresentation: Data(contentsOf: secret))
            try key.publicKey.rawRepresentation.base64EncodedString().write(toFile: a[2], atomically: true, encoding: .utf8)
        } else {
            let key = try Curve25519.Signing.PrivateKey(rawRepresentation: Data(contentsOf: secret))
            let game = try Data(contentsOf: URL(fileURLWithPath: a[2])), version = Int(a[3])!, out = URL(fileURLWithPath: a[4])
            try FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
            let hash = sha256hex(game)
            let m = Manifest(version: version, sha256: hash, signature: try key.signature(for: signedText(version, hash)).base64EncodedString())
            try game.write(to: out.appendingPathComponent("Shardfall.html"))
            try JSONEncoder().encode(m).write(to: out.appendingPathComponent("version.json"))
        }
    }
}
