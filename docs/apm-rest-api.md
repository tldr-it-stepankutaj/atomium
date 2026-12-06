# Package registry API

`apm` and *Settings → Install* read packages from the registry API at `https://api.atomium.app/api` (override with
`ATOMIUM_API_URL`, or per request type with `ATOMIUM_PACKAGES_URL`). It is `script/registry-server.js` in the
[apm](https://github.com/tldr-it-stepankutaj/apm) repository. The server reads the index `registry.json` that
[atomium-packages](https://github.com/tldr-it-stepankutaj/atomium-packages) publishes as an asset of its `packages`
GitHub Release, and redirects tarball downloads to that Release.

| Request | Answer |
| --- | --- |
| `GET /packages?q=` | packages matching the filter, latest version of each |
| `GET /packages/search?q=` | search by name, description and keywords |
| `GET /packages/featured` | featured packages |
| `GET /themes/featured` | featured themes |
| `GET /packages/<name>` | one package with all versions (`versions`, `releases.latest`) |

The API is read-only: starring and publishing are not supported. The package pages on
[atomium.app/packages](https://atomium.app/packages) are generated from the same `registry.json`.
