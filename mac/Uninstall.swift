import Foundation

/// Moves the app and everything it has stored to the Trash. Returns what could not be moved.
/// The list is fixed and exact, so nothing else (such as the signing key) is ever touched.
func uninstall(home: URL, app: URL, toTrash: (URL) throws -> Void) -> [URL] {
    let id = "game.shardfall.mac"
    let stored = ["Application Support/Shardfall", "WebKit/\(id)", "Caches/\(id)", "HTTPStorages/\(id)",
                  "HTTPStorages/\(id).binarycookies", "Preferences/\(id).plist", "Saved Application State/\(id).savedState"]
        .map { home.appendingPathComponent("Library/\($0)") }
    return (stored + [app]).filter { url in
        guard FileManager.default.fileExists(atPath: url.path) else { return false }
        do { try toTrash(url); return false } catch { return true }
    }
}
