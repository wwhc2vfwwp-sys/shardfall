#!/bin/sh
# Packs and signs one release into build/release/. Raise mac/VERSION first. Publishes nothing.
set -e
cd "$(dirname "$0")/.."
sh mac/build_app.sh
swiftc mac/sign.swift mac/Updater.swift -o build/sign
build/sign release "$HOME/Library/Application Support/Shardfall-signing/key" Shardfall.html "$(cat mac/VERSION)" build/release
cp build/Shardfall-mac.zip build/release/
echo "Release $(cat mac/VERSION) is in build/release/"
