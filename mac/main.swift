import Cocoa
import WebKit
import CryptoKit

let env = ProcessInfo.processInfo.environment
let resources = Bundle.main.resourceURL!
let defaultFeed = "https://github.com/wwhc2vfwwp-sys/shardfall/releases/latest/download/"
let feed = URL(string: env["SHARDFALL_FEED"] ?? defaultFeed)!
let selfTest = env["SHARDFALL_SELFTEST"] != nil

func read(_ name: String) -> String {
    ((try? String(contentsOf: resources.appendingPathComponent(name), encoding: .utf8)) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
}
let store = Store(
    dir: env["SHARDFALL_DIR"].map { URL(fileURLWithPath: $0) }
        ?? FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("Shardfall"),
    bundled: resources.appendingPathComponent("Shardfall.html"),
    bundledVersion: Int(read("VERSION")) ?? 1)
let publicKey = try! Curve25519.Signing.PublicKey(rawRepresentation: Data(base64Encoded: read("update_key.pub"))!)

/// Serves the active game from one fixed address, so saved progress survives updates.
final class GamePages: NSObject, WKURLSchemeHandler {
    func webView(_ w: WKWebView, start task: WKURLSchemeTask) {
        guard let data = try? Data(contentsOf: store.active().url) else { return task.didFailWithError(BadDownload()) }
        task.didReceive(URLResponse(url: task.request.url!, mimeType: "text/html", expectedContentLength: data.count, textEncodingName: "utf-8"))
        task.didReceive(data)
        task.didFinish()
    }
    func webView(_ w: WKWebView, stop task: WKURLSchemeTask) {}
}

final class App: NSObject, NSApplicationDelegate, WKUIDelegate {
    var window: NSWindow!, web: WKWebView!, health: Timer?

    func applicationDidFinishLaunching(_ n: Notification) {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(GamePages(), forURLScheme: "shardfall")
        config.mediaTypesRequiringUserActionForPlayback = []
        config.preferences.isElementFullscreenEnabled = true
        web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1280, height: 720), configuration: config)
        web.uiDelegate = self
        window = NSWindow(contentRect: web.frame, styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = "Shardfall"; window.backgroundColor = .black; window.contentView = web
        window.collectionBehavior = [.fullScreenPrimary]; window.center(); window.isRestorable = false
        window.makeKeyAndOrderFront(nil); window.makeFirstResponder(web)
        NSApp.activate(ignoringOtherApps: true)
        if env["SHARDFALL_WINDOWED"] == nil && !selfTest { window.toggleFullScreen(nil) }
        load()
        if !selfTest { checkForUpdates(askedByUser: false) }
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ a: NSApplication) -> Bool { true }

    // Lets the game hold the mouse for looking around.
    @objc(_webViewDidRequestPointerLock:completionHandler:)
    func pointerLock(_ w: WKWebView, handler: @escaping (Bool) -> Void) { handler(true) }

    func load() {
        web.load(URLRequest(url: URL(string: "shardfall://game/index.html")!))
        health?.invalidate()
        var seconds = 0
        health = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [self] t in
            seconds += 1
            web.evaluateJavaScript("!!window.__sf && !document.getElementById('play').disabled") { [self] ready, _ in
                guard t.isValid else { return }
                if ready as? Bool == true { t.invalidate(); if selfTest { report() } }
                else if seconds >= 60 {
                    t.invalidate()
                    if store.active().url != resources.appendingPathComponent("Shardfall.html") { store.rollback(); load() }
                    else if selfTest { print("SELFTEST not ready"); exit(1) }
                }
            }
        }
    }

    func fetch(_ name: String, _ done: @escaping (Data?) -> Void) {
        var r = URLRequest(url: feed.appendingPathComponent(name)); r.cachePolicy = .reloadIgnoringLocalCacheData
        URLSession.shared.dataTask(with: r) { data, response, error in
            let ok = error == nil && (response as? HTTPURLResponse)?.statusCode == 200
            DispatchQueue.main.async { done(ok ? data : nil) }
        }.resume()
    }

    @objc func menuCheck() { checkForUpdates(askedByUser: true) }

    /// On launch this stays silent unless there is something new.
    func checkForUpdates(askedByUser: Bool, done: @escaping (String) -> Void = { _ in }) {
        guard feed.scheme == "https" || feed.host == "127.0.0.1" else { return done("refused") }
        fetch("version.json") { [self] data in
            guard let data, let m = try? JSONDecoder().decode(Manifest.self, from: data) else {
                if askedByUser { tell("Could not check for updates", "Check your internet connection and try again.") }
                return done("unreachable")
            }
            guard store.offers(m) else {
                if askedByUser { tell("You are up to date", "Version \(store.active().version) is the newest.") }
                return done("none")
            }
            if env["SHARDFALL_AUTOUPDATE"] == nil {
                let a = NSAlert()
                a.messageText = "A new version of Shardfall is ready"
                a.informativeText = "Version \(m.version), about 24 MB. Your saved progress is kept."
                a.addButton(withTitle: "Update now"); a.addButton(withTitle: "Later")
                if a.runModal() != .alertFirstButtonReturn { return done("later") }
            }
            fetch("Shardfall.html") { [self] game in
                do {
                    guard let game else { throw BadDownload() }
                    try store.install(game, m, key: publicKey)
                    load(); done("installed \(m.version)")
                } catch {
                    tell("The update did not work", "The download was incomplete or not genuine. Your current version is unchanged.")
                    done("rejected")
                }
            }
        }
    }

    @objc func menuUninstall() {
        let a = NSAlert()
        a.alertStyle = .critical
        a.messageText = "Uninstall Shardfall?"
        a.informativeText = "The app, your saved progress and its downloaded updates will move to the Trash. You can get them back until you empty the Trash."
        a.addButton(withTitle: "Cancel"); a.addButton(withTitle: "Uninstall")
        if a.runModal() != .alertSecondButtonReturn { return }
        health?.invalidate()
        web.load(URLRequest(url: URL(string: "about:blank")!))
        let left = uninstall(home: FileManager.default.homeDirectoryForCurrentUser, app: Bundle.main.bundleURL) {
            try FileManager.default.trashItem(at: $0, resultingItemURL: nil)
        }
        if left.isEmpty { tell("Shardfall is uninstalled", "Empty the Trash to remove it for good.") }
        else { tell("Some things could not be moved", "Drag these to the Trash yourself:\n\n" + left.map(\.path).joined(separator: "\n")) }
        NSApp.terminate(nil)
    }

    func tell(_ title: String, _ text: String) {
        if selfTest { return }
        let a = NSAlert(); a.messageText = title; a.informativeText = text; a.runModal()
    }

    /// Automated check: optionally update, then print what is running and quit.
    var reported = false
    func report() {
        if reported { return }
        let finish = { [self] (update: String) in
            web.evaluateJavaScript("(()=>{const old=localStorage.getItem('shardfall.selftest');localStorage.setItem('shardfall.selftest','kept');return JSON.stringify({earlierSave:old,title:document.title,marker:document.documentElement.dataset.marker||null,webgl:!!document.querySelector('canvas'),lock:!!document.body.requestPointerLock})})()") { r, _ in
                print("SELFTEST update=\(update) version=\(store.active().version) \(r as? String ?? "?")")
                fflush(stdout)
                web.takeSnapshot(with: nil) { image, _ in
                    if let path = env["SHARDFALL_SNAPSHOT"], let tiff = image?.tiffRepresentation {
                        try? NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: path))
                    }
                    DispatchQueue.main.asyncAfter(deadline: .now() + 2) { NSApp.terminate(nil) }
                }
            }
        }
        reported = true
        if env["SHARDFALL_AUTOUPDATE"] == nil { return finish("off") }
        checkForUpdates(askedByUser: false) { result in
            DispatchQueue.main.asyncAfter(deadline: .now() + (result.hasPrefix("installed") ? 20 : 0)) { finish(result) }
        }
    }
}

let app = NSApplication.shared
let delegate = App()
app.delegate = delegate
app.setActivationPolicy(.regular)

let bar = NSMenu()
func menu(_ title: String, _ items: [NSMenuItem]) {
    let top = NSMenuItem(); let m = NSMenu(title: title); items.forEach(m.addItem); top.submenu = m; bar.addItem(top)
}
func item(_ title: String, _ action: Selector, _ key: String, _ flags: NSEvent.ModifierFlags = .command) -> NSMenuItem {
    let i = NSMenuItem(title: title, action: action, keyEquivalent: key); i.keyEquivalentModifierMask = flags; return i
}
let check = item("Check for Updates…", #selector(App.menuCheck), ""); check.target = delegate
let remove = item("Uninstall Shardfall…", #selector(App.menuUninstall), ""); remove.target = delegate
menu("Shardfall", [check, remove, .separator(), item("Hide Shardfall", #selector(NSApplication.hide(_:)), "h"), item("Quit Shardfall", #selector(NSApplication.terminate(_:)), "q")])
menu("View", [item("Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control])])
menu("Window", [item("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"), item("Close", #selector(NSWindow.performClose(_:)), "w")])
app.mainMenu = bar
app.run()
