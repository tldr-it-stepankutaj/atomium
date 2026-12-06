# Atomium docs

A full user manual is not published yet; the [documentation overview](https://atomium.app/docs) on the website lists
what exists. In this repository:

- [Contributing](../CONTRIBUTING.md): reporting bugs, development setup, checks, commit messages and pull requests.
- [Building from source](build-instructions/): requirements per platform ([Linux](build-instructions/linux.md),
  [macOS](build-instructions/macOS.md), [Windows](build-instructions/windows.md)).
- [Contributing to packages](contributing-to-packages.md) and the package registry API ([apm-rest-api.md](apm-rest-api.md)).
- [Native profiling on macOS](native-profiling.md).
- [RFCs](rfcs/): design documents inherited from Atom. They describe the original editor; some no longer apply.
- `CLAUDE.md` in the repository root: architecture and toolchain notes (TypeScript migration, snapshot, native addons).

The original Atom Flight Manual is archived upstream. It is still a useful reference for the editor and package API,
but parts of it do not apply to Atomium (names, the `atomium` global, `engines.atomium`).
