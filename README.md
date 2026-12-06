# Atomium

[![CI](https://github.com/tldr-it-stepankutaj/atomium/actions/workflows/ci.yml/badge.svg)](https://github.com/tldr-it-stepankutaj/atomium/actions/workflows/ci.yml)
[![Release](https://github.com/tldr-it-stepankutaj/atomium/actions/workflows/release.yml/badge.svg)](https://github.com/tldr-it-stepankutaj/atomium/actions/workflows/release.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE.md)
[![last commit](https://img.shields.io/github/last-commit/tldr-it-stepankutaj/atomium?color=5B4FE9)](https://github.com/tldr-it-stepankutaj/atomium/commits/main)

Atomium is a hackable text editor for the 21st century, built on [Electron](https://github.com/electron/electron).
It is a community fork of [Atom](https://github.com/atom/atom), which GitHub
[archived in December 2022](https://github.blog/2022-06-08-sunsetting-atom/): the same editor and package
architecture, back under a new name and rebuilt on a modern foundation (TypeScript, current Electron,
N-API native modules, a static package registry).

- **Hackable** – almost everything is a package; themes, languages and UI can all be changed or replaced.
- **Private** – no telemetry, no crash upload, no accounts.
- **Modern** – Electron 45, TypeScript, Tree-sitter and TextMate grammars.

Atomium is an independent project released under the MIT license. It is not affiliated with GitHub.

## Installing

Download the latest build from the [releases page](https://github.com/tldr-it-stepankutaj/atomium/releases/latest).
Files are named `atomium-<version>-<platform>-<arch>.<ext>`; `SHA256SUMS.txt` lists their checksums.

> Release builds may be **unsigned**: Windows installers are not code-signed, and macOS builds are signed only when
> the release workflow has a signing certificate. Gatekeeper and SmartScreen can then warn on first launch
> (macOS: right-click the app → *Open*; Windows: *More info* → *Run anyway*).

### Updates

Atomium checks the latest [GitHub release](https://github.com/tldr-it-stepankutaj/atomium/releases/latest) and offers to
restart into the new version. The download is verified against `SHA256SUMS.txt`
before it is installed. On macOS and Windows the update installs itself; on Linux (and where the install location is
read-only) the release page opens so that you can use the package for your distribution. Bundled packages are updated
separately, from *Settings → Updates* or with `apm upgrade`. `ATOMIUM_RELEASES_API_URL` points the check at another
source.

### macOS

Open `atomium-<version>-mac-arm64.dmg` and drag **Atomium** to **Applications**
(a `.zip` with the same app is available too).

### Windows

Run `AtomiumSetup-<version>-x64.exe`, or unpack `atomium-<version>-windows-x64.zip` (portable, no installer).

### Linux (64-bit)

```sh
sudo apt install ./atomium-<version>-linux-amd64.deb          # Debian, Ubuntu
sudo dnf install ./atomium-<version>-linux-x86_64.rpm         # Fedora, RHEL
```

Or, without root, extract `atomium-<version>-linux-amd64.tar.gz` and run `atomium` from the extracted folder.
The archive needs (Ubuntu names): `git libasound2 libcurl4 libgbm1 libgcrypt20 libgtk-3-0 libnotify4 libnss3
libglib2.0-bin xdg-utils libx11-xcb1 libxcb-dri3-0 libxss1 libxtst6 libxkbfile1`.

## Packages

Atomium's functionality lives in packages. The bundled ones are maintained in
[atomium-packages](https://github.com/tldr-it-stepankutaj/atomium-packages) and are named `atomium-<name>`.
Install more with the editor (*Settings → Install*) or the `apm` command
([apm](https://github.com/tldr-it-stepankutaj/apm)); browse them on [atomium.app/packages](https://atomium.app/packages).
Old community packages that rely on `engines.atom`, `atom-text-editor` selectors or the `atom` global are not
compatible as they are: `apm port <directory>` renames these, then test the package.

## Building from source

Requirements: Node 26, Python 3, a C++ toolchain, and a GitHub token with `read:packages` in `~/.npmrc` (bundled
packages and native libraries are published to GitHub Packages, see [CONTRIBUTING.md](CONTRIBUTING.md)).

```sh
script/build            # output goes to out/
script/build --create-dmg --compress-artifacts     # macOS: dmg + zip (needs `pip install dmgbuild`)
script/test --core-main                            # tests run against the built app
```

`script/build-local.sh` is a one-shot local build. Requirements per platform are in [docs/build-instructions](docs/build-instructions/); more in
[CONTRIBUTING.md](CONTRIBUTING.md) and `CLAUDE.md`.

## Releases

Pushing a tag `vX.Y.Z` builds installers for macOS, Linux and Windows
(`.github/workflows/release.yml`) and publishes a GitHub Release. See the [changelog](CHANGELOG.md).

## Related repositories

| Repository | Purpose |
| --- | --- |
| [atomium](https://github.com/tldr-it-stepankutaj/atomium) | the editor (this repository) |
| [atomium-packages](https://github.com/tldr-it-stepankutaj/atomium-packages) | bundled packages, themes and grammars |
| [atomium-libs](https://github.com/tldr-it-stepankutaj/atomium-libs) | native libraries (text-buffer, oniguruma, tree-sitter, ...) |
| [apm](https://github.com/tldr-it-stepankutaj/apm) | package manager CLI |

## Community and support

See [SUPPORT.md](SUPPORT.md), the [FAQ](https://atomium.app/faq) and the [docs overview](https://atomium.app/docs). Ask questions in
[GitHub Discussions](https://github.com/tldr-it-stepankutaj/atomium/discussions); report bugs as
[issues](https://github.com/tldr-it-stepankutaj/atomium/issues); security problems follow [SECURITY.md](SECURITY.md).
This project adheres to the Contributor Covenant [code of conduct](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE.md). Copyright (c) 2011-2022 GitHub Inc. (original Atom), 2022-present the Atomium contributors.
