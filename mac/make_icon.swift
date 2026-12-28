import Cocoa
// Draws the app icon: a glowing crystal shard on a night sky.
let out = URL(fileURLWithPath: CommandLine.arguments[1])
try! FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
func color(_ r: CGFloat, _ g: CGFloat, _ b: CGFloat, _ a: CGFloat = 1) -> NSColor { NSColor(srgbRed: r/255, green: g/255, blue: b/255, alpha: a) }
func shape(_ p: [(CGFloat, CGFloat)], _ c: NSColor) { let b = NSBezierPath(); b.move(to: NSPoint(x: p[0].0, y: p[0].1)); p.dropFirst().forEach { b.line(to: NSPoint(x: $0.0, y: $0.1)) }; b.close(); c.setFill(); b.fill() }
for (size, scale) in [16, 32, 128, 256, 512].flatMap({ [($0, 1), ($0, 2)] }) {
    let px = size * scale
    let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: px, pixelsHigh: px, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState(); NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    let t = NSAffineTransform(); t.scale(by: CGFloat(px) / 1024); t.concat()
    let tile = NSBezierPath(roundedRect: NSRect(x: 100, y: 100, width: 824, height: 824), xRadius: 185, yRadius: 185)
    NSGradient(starting: color(58, 40, 82), ending: color(14, 20, 40))!.draw(in: tile, angle: -90)
    NSGradient(starting: color(255, 196, 120, 0.55), ending: color(255, 196, 120, 0))!.draw(fromCenter: NSPoint(x: 512, y: 512), radius: 0, toCenter: NSPoint(x: 512, y: 512), radius: 360, options: [])
    shape([(512, 850), (652, 560), (512, 500)], color(255, 232, 190))
    shape([(512, 850), (372, 560), (512, 500)], color(245, 196, 128))
    shape([(372, 560), (512, 500), (512, 170)], color(200, 122, 92))
    shape([(652, 560), (512, 500), (512, 170)], color(232, 158, 100))
    shape([(292, 520), (342, 420), (322, 320), (260, 430)], color(128, 196, 210))
    shape([(740, 660), (772, 570), (734, 510), (704, 590)], color(150, 214, 190))
    NSGraphicsContext.restoreGraphicsState()
    try! rep.representation(using: .png, properties: [:])!.write(to: out.appendingPathComponent("icon_\(size)x\(size)\(scale == 2 ? "@2x" : "").png"))
}
