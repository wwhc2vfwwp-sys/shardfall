#!/bin/sh
# Builds build/Shardfall.app (M chips and Intel) and a zip to send.
set -e
cd "$(dirname "$0")/.."
python3 src/build.py
APP=build/Shardfall.app
rm -rf "$APP"; mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
for a in arm64 x86_64; do swiftc -O -target $a-apple-macos12.3 mac/main.swift mac/Updater.swift mac/Uninstall.swift -o build/Shardfall-$a; done
lipo -create build/Shardfall-arm64 build/Shardfall-x86_64 -output "$APP/Contents/MacOS/Shardfall"
cp mac/Info.plist "$APP/Contents/"
cp Shardfall.html mac/VERSION mac/update_key.pub "$APP/Contents/Resources/"
swiftc mac/make_icon.swift -o build/make_icon
build/make_icon build/icon.iconset
iconutil -c icns build/icon.iconset -o "$APP/Contents/Resources/icon.icns"
codesign --force --sign - "$APP"
ditto -c -k --keepParent "$APP" build/Shardfall-mac.zip
