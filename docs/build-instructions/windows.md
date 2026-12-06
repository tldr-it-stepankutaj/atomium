# Building Atomium on Windows

Requirements: Node 26, Python 3, Git for Windows (the build scripts run in Git Bash), Visual Studio Build Tools with the
C++ workload, and a GitHub token with `read:packages` in `%USERPROFILE%\.npmrc` (bundled packages are installed from
GitHub Packages, see [CONTRIBUTING.md](../../CONTRIBUTING.md)).

```sh
node script/build                                                  # output goes to out/
node script/build --create-windows-installer --compress-artifacts  # Squirrel setup .exe and .zip
```

Windows builds are not code-signed, so SmartScreen shows a warning when you run the installer.
Use `%SystemRoot%\System32\tar.exe` for zip archives: GNU `tar` from Git Bash reads `C:\...` as `host:path`.
