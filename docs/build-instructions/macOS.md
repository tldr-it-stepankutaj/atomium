# Building Atomium on macOS

Requirements: Node 26, Python 3, Git, the Xcode command line tools (`xcode-select --install`) and a GitHub token with
`read:packages` in `~/.npmrc` (bundled packages are installed from GitHub Packages, see
[CONTRIBUTING.md](../../CONTRIBUTING.md)).

```sh
script/build                                       # output goes to out/Atomium.app (dev builds: out/Atomium Dev.app)
pip install dmgbuild                               # only for the disk image
script/build --create-dmg --compress-artifacts     # .dmg and .zip
```

Code signing and notarization (`--code-sign`) need an Apple Developer ID certificate and are used only by the release
workflow when its secrets are configured; local builds are unsigned, so macOS asks you to confirm the first launch.
