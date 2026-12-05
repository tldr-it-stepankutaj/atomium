# Changelog

All notable changes to Atomium are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project follows
[Semantic Versioning](https://semver.org/). History of the original Atom editor is in the
[upstream repository](https://github.com/atom/atom/releases).

## [Unreleased]

## [1.0.0] - 2026-12-05

First release of Atomium, a community continuation of the archived Atom editor.

### Added
- Release pipeline driven by tags (`vX.Y.Z`): macOS `.dmg` (purple background, drag to Applications) and `.zip`,
  Linux `.deb`, `.rpm` and `.tar.gz`, Windows installer and `.zip`, plus `SHA256SUMS.txt`.
- `json:format` command (and menu/keymap entries) in `atomium-language-json`; syntax highlighting for Go and JSON.
- Redesigned *About* page (Atomium logo, community and release-notes links, support QR code) and a trimmed
  *Welcome* guide.
- `apm outdated` / `apm upgrade` also handle bundled packages (a newer version installed into
  `~/.atomium/packages` shadows the bundled copy).
- Static, server-less package registry and a build that no longer depends on the old Atom services.

### Changed
- Renamed to **Atomium** everywhere: `atomium` global, `atomium-*` custom elements, `atomium://` URI scheme,
  `ATOMIUM_HOME`, bundle id `com.github.atomium`, user data in `~/.atomium`. A legacy `atom` alias keeps
  `require('atom')` working for third-party npm dependencies.
- Code base converted from JavaScript/CoffeeScript to TypeScript (transpiled with esbuild; `tsc` only type-checks).
- Runtime updated to Electron 45 (Node 24); build tooling runs on Node 26. Dependencies updated to current
  versions; native addons made context-aware.
- Bundled packages and native libraries moved to the `atomium-packages` and `atomium-libs` repositories and are
  installed from GitHub Packages (`@tldr-it-stepankutaj/atomium-*`).
- Lint is now `tsc --noEmit` plus stylelint (Less parsed with `postcss-less`); ESLint and Babel were removed.

### Removed
- All telemetry: `metrics`, `exception-reporting`, the telemetry consent setting and Welcome pane, the
  `metrics-reporter` service. Crash minidumps are stored locally only.
- Auto-update (there is no update server); install newer releases manually.
- The `github` and `dalek` packages from the bundle (the GitHub panel does not work yet; the package stays in
  `atomium-packages`).
- Teletype and Git/GitHub sections from the Welcome guide.

### Fixed
- Tree-sitter grammars failed to load from the packaged app (`asar.unpacked` path).
- Build: V8 snapshot generation (`mksnapshot` binaries extracted incompletely on Node 26), npm 12 install-script
  and git-dependency policies, Windows `npm.cmd` spawning, ripgrep unpacking on Windows.
- Settings → Install showed stale package versions (cache lowered from 12 h to 10 min).

[1.0.0]: https://github.com/tldr-it-stepankutaj/atomium/releases/tag/v1.0.0
