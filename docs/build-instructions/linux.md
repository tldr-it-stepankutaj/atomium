# Building Atomium on Linux

Requirements: Node 26, Python 3, Git, a C++ toolchain and a GitHub token with `read:packages` in `~/.npmrc` (bundled
packages are installed from GitHub Packages, see [CONTRIBUTING.md](../../CONTRIBUTING.md)).

Debian and Ubuntu:

```sh
sudo apt-get install -y build-essential git python3 libsecret-1-dev libx11-dev libxkbfile-dev libgtk-3-dev \
  libnss3 libasound2-dev
sudo apt-get install -y xvfb      # to run the tests on a machine without a display (xvfb-run -a script/test --core-main)
sudo apt-get install -y fakeroot rpm      # only for --create-debian-package / --create-rpm-package
```

Then:

```sh
script/build                                         # output goes to out/atomium-*
script/build --create-debian-package --create-rpm-package --compress-artifacts
```

The same steps run in CI (`.github/workflows/ci.yml` and `release.yml`).
