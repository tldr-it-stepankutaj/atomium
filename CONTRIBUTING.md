# Contributing to Atomium

Thanks for taking the time to contribute! This document covers the editor repository; the other
repositories link here.

| Repository | What goes there |
| --- | --- |
| [atomium](https://github.com/tldr-it-stepankutaj/atomium) | editor core (`src/`), build and release scripts, keymaps, menus, static styles |
| [atomium-packages](https://github.com/tldr-it-stepankutaj/atomium-packages) | bundled packages, themes, language grammars |
| [atomium-libs](https://github.com/tldr-it-stepankutaj/atomium-libs) | native libraries (text-buffer, oniguruma, tree-sitter, ...) |
| [apm](https://github.com/tldr-it-stepankutaj/apm) | the `apm` package manager CLI |

By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md). Questions belong in
[Discussions](https://github.com/tldr-it-stepankutaj/atomium/discussions), not in issues.

## Reporting bugs

Search existing issues first, then open one with the bug template. Include the Atomium version
(*Atomium → About*), your OS, the exact steps, what you expected and what happened. Run
`atomium --dev` or open the developer tools (*View → Developer → Toggle Developer Tools*) for console errors.
Security problems: see [SECURITY.md](SECURITY.md), never a public issue.

## Suggesting enhancements

Open an issue (or a Discussion for early ideas) describing the problem first, then the proposed behavior.
Many features are better as a package than as core code; packages can be developed in
[atomium-packages](https://github.com/tldr-it-stepankutaj/atomium-packages) or in your own repository.

## Development setup

Requirements: Node 26 (build tooling), Python 3, a C++ toolchain (Xcode CLT, `build-essential` with
`libsecret-1-dev libx11-dev libxkbfile-dev libgtk-3-dev`, or Visual Studio Build Tools), Git.

Bundled packages and native libraries are installed from GitHub Packages, which requires authentication even
for reading. Create a token with `read:packages` and add it to `~/.npmrc`:

```
//npm.pkg.github.com/:_authToken=<your token>
```

(`.npmrc` in the repository already maps the `@tldr-it-stepankutaj` scope to that registry.) Then:

```sh
script/build            # bootstraps dependencies and builds into out/
script/build-local.sh   # one-shot local build (add --clean to start from scratch)
out/Atomium.app/Contents/MacOS/Atomium        # macOS; Linux: out/atomium-*/atomium
```

Run from a checkout in dev mode with `--dev`; `--resource-path "$PWD"` makes the app load the source tree.
`npm install` is deliberately a no-op; use the scripts in `script/`. See `CLAUDE.md` for the architecture and the
toolchain notes (TypeScript migration, snapshot, native addons).

### Checks

```sh
script/lint                 # tsc --noEmit + stylelint (Less) + coffeelint (dot-atomium)
npm run typecheck           # type check only
script/test --core-main     # main-process specs (Mocha), against a built app
script/test --core-renderer # renderer specs (Jasmine); one Atomium process per spec file
out/Atomium*.app/Contents/MacOS/Atomium --resource-path "$PWD" --test spec/workspace-spec.ts   # single spec
```

CI (`.github/workflows/ci.yml`) runs lint, a build and the main-process tests on Linux, macOS and Windows.

## Pull requests

1. Fork, branch from `main`, keep the change focused.
2. Add or update specs for behavior changes (`spec/`); keep lint and type check green.
3. Use a Conventional Commits title and add a line to `CHANGELOG.md` under *Unreleased* (user-visible changes only).
4. Open the pull request, fill in the template, and link the issue it closes.
5. Be ready to iterate on review comments; maintainers merge when CI is green and a review is approved.

Changes to bundled packages or native libraries go to their own repositories; a package version bump there is
what makes it available to the editor (and its alias must be bumped in `package.json` here, followed by
`npm install --package-lock-only --ignore-scripts` to keep the lock file in sync).

## Style

- **Commits**: Conventional Commits (see [Commit messages](#commit-messages-and-branch-rules)); body explains *why*. Reference issues (`Fixes #123`).
- **TypeScript**: new code is TypeScript; files carry `// @ts-nocheck` during the migration, so remove the pragma
  and fix types when you touch a file you can. Prettier config: `singleQuote: true`.
- **CoffeeScript** survives only for user-package compatibility (runtime, `dot-atomium/`); do not add new `.coffee`.
- **Less**: use the UI variables (`@text-color`, ...) so themes keep working.
- **Specs**: `describe`/`it` with clear sentences; use the helpers in `spec/` (`waitsForPromise`, `advanceClock`).
- **Docs**: Markdown, wrapped sensibly; public API is documented with `donna`/`joanna` comments.

## Releases (maintainers)

1. Update `CHANGELOG.md` (move *Unreleased* to the new version with the date) and `version` in `package.json`.
2. Make sure `ci.yml` is green on `main`.
3. `git tag vX.Y.Z && git push --tags`. `release.yml` builds `.dmg/.zip`, `.deb/.rpm/.tar.gz`, the Windows installer
   and `.zip`, then creates the GitHub Release with `SHA256SUMS.txt`. Required secret: `PACKAGES_TOKEN`
   (classic token with `repo` and `read:packages`).

Code signing and notarization are not set up yet (they need Apple and Windows certificates stored as secrets).

## Commit messages and branch rules

### Format

Commit messages and pull request titles follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<optional scope>): <summary>

<optional body: what and why, wrapped at ~72 characters>

<optional footer: Fixes #123, BREAKING CHANGE: ...>
```

| Type | Use for |
| --- | --- |
| `feat` | a new user-visible feature |
| `fix` | a bug fix |
| `docs` | documentation only |
| `style` | formatting, whitespace (no code change) |
| `refactor` | code change that neither fixes a bug nor adds a feature |
| `perf` | performance improvement |
| `test` | adding or fixing tests |
| `build` | build system, dependencies, packaging |
| `ci` | CI / workflow configuration |
| `chore` | maintenance that fits nowhere else (version bumps, tooling) |
| `revert` | reverting an earlier commit |

Rules: lowercase type, optional scope in parentheses (a package, module or area, e.g. `tree-view`, `install`),
a colon and a space, then a short imperative summary without a trailing period, ideally up to 72 characters.
Mark a breaking change with `!` after the type (`feat(api)!: drop the legacy option`) or a `BREAKING CHANGE:` footer.

Examples:

```
feat(language-json): add json:format command
fix(tree-view): keep selection after rename
docs: describe the release process
build(deps): bump esbuild to 0.25
ci: run commit lint on pull requests
chore: release 1.0.2
```

### How it is checked

- The **Commit lint** workflow runs on every pull request. It checks every commit in the PR and the PR title
  (with squash merging the title becomes the commit on `main`, so it matters most). The rules are in
  `.commitlintrc.json` (the `@commitlint/config-conventional` preset).
- To check locally before you push, enable the bundled hook once: `git config core.hooksPath .githooks`.
- If the check fails, read the message in the workflow log. Fix the title by editing the PR; fix a commit message with
  `git commit --amend` (last commit) or `git rebase -i` (older ones) and `git push --force-with-lease` on your branch.
- Merge commits, reverts and `fixup!`/`squash!` commits created by git are tolerated locally; squash them before merging.

### Branch rules

`main` is protected: changes arrive through pull requests, and force pushes and branch deletion are blocked.
Only the repository owner can bypass this. Keep pull requests small and use the pull request template.

## License

By contributing you agree that your contributions are licensed under the [MIT license](LICENSE.md).
