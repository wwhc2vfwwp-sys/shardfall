# Shardfall Mac App with Updates: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** A double-clickable Shardfall app for M-chip Macs that updates the game from GitHub.

**Architecture:** A small native Swift window showing the packed `Shardfall.html`. The game is served from a fixed internal address so saved progress survives updates. New versions are files attached to GitHub releases.

**Tech Stack:** Swift, Cocoa, WebKit, CryptoKit (Apple command line tools only, no installs).

**Spec:** the design agreed in chat on 2026-12-28 (app, "Update now?", keep the old version if a download is broken, updates from GitHub).

## Global Constraints

- Runs on arm64; also built for x86_64 so it can be tested on the Intel Mac. macOS 12 or later.
- Works without internet. Saved progress is never touched by an update.
- Keeps at most the built-in game, the current download and the previous one.
- Downloads only from this project's GitHub releases over HTTPS.
- Nothing is published without the owner's OK. The signing key never enters the repository.

## Review Focus

- No internet or GitHub unreachable: the game starts normally, with no error box.
- Half-finished or altered download: rejected, old version kept.
- Downloaded version fails to start: falls back to the previous one.
- Release with a lower or equal version number: ignored.
- Saves made before an update are still there after it.

### Task 1: The app

**Files:** Create `mac/main.swift`, `mac/Info.plist`, `mac/build_app.sh`, `mac/icon.png`.
**Produces:** `build/Shardfall.app`; scheme `shardfall://game/index.html` serves the active game file.

- [ ] Window, full screen, Quit menu, sound without a first click, pointer capture for mouse look.
- [ ] Build both chips, join, sign locally. Check: `lipo -archs` prints `x86_64 arm64`.
- [ ] Check: the game starts, a save survives quitting and reopening. Commit.

### Task 2: Updates

**Files:** Create `mac/Updater.swift`, `mac/release.sh`, `mac/tests.swift`.
**Produces:** release assets `version.json` (`{"version": Int, "sha256": String, "signature": String}`) and `Shardfall.html`.
`func isNewer(_ remote: Int, than local: Int) -> Bool`; `func verify(_ data: Data, _ m: Manifest, key: Curve25519.Signing.PublicKey) -> Bool`.

- [ ] Write failing tests for the five Review Focus lines, then the code. Check: all pass.
- [ ] `release.sh` packs, signs and prepares the two files. Commit.

### Task 3: Publish and try a real update

- [ ] Ask the owner, then push the code and publish version 1.
- [ ] Publish version 2 with a visible change; check the app offers it, installs it and keeps the save. Commit.
