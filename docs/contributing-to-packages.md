# Contributing to packages

Bundled packages (themes, language grammars, `tree-view`, `settings-view`, `welcome`, ...) live in
[atomium-packages](https://github.com/tldr-it-stepankutaj/atomium-packages), one folder per package. Read its
[CONTRIBUTING.md](https://github.com/tldr-it-stepankutaj/atomium-packages/blob/main/CONTRIBUTING.md): it explains how to
try a change in the editor, the rules for packages and the release flow (bump `version`, push, CI publishes).

Your own package does not need to be there. Create it with `apm init`, publish it from your own repository, and convert
a package written for the original Atom editor with `apm port` ([apm](https://github.com/tldr-it-stepankutaj/apm)).
