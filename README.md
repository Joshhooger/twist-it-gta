# Twist It GTA

Readable source for the Twist It GTA VI save editor, released under GNU GPL version 3, with Save Garage’s applicable NOTICE terms. Windows 2.2 is the latest distributed installer; this main snapshot also includes subsequent experimental aircraft-name, engine-level-4 and actual inventory-tool improvements. Those later changes are in a locally tested portable, not the original 2.2 installer.

## What it does

- Edit bank/cash, player levels/body/vitals, statistics, progress, vehicles, weapon parts, clothing and outfits.
- Compare/copy supported content between saves and keep original files plus Undo.
- Use your own GarlicSaves credentials for optional decrypt/encrypt/resign jobs; use the installed GarlicTransfer backend on Windows.
- Linux x64 packages include an isolated Python runtime and built-in GarlicTransfer. Chromebook Linux networking still needs device testing.
- Offline Assistant works locally. Optional Gemini requests require your own key and opt-in.

## Inspecting the code

`app/main.cjs` is Electron's main process; `app/preload.cjs` exposes the guarded IPC bridge. `app/engine.cjs` stages edits/Undo, and `app/backend.py` dispatches the readable Python save operations. `app/inventory_tools.py` and `app/tools-library.json` implement actual tool inventory grants. `app/car_care.py` contains registration and upgrade writes. The renderer CSP disables renderer networking and remote scripts. All third-party references/notices remain in their component folders.

## Linux build

With Node.js 22+/npm, Python 3.10+ and Electron's normal desktop libraries installed:

```sh
npm ci --ignore-scripts
python3 scripts/prepare-linux-python.py
node scripts/build-linux.cjs
node node_modules/electron-builder/cli.js --linux --x64 --config electron-builder.linux.json
```

Outputs: `dist/linux`. Linux packages include the current transfer backend; no separate GarlicTransfer install is required. The Debian installer adds a normal application launcher. Linux update checks offer `.deb` for installed copies and AppImage for AppImage copies; updates require installing the new package.

## Windows build

Use Node.js/npm and the Python build environment prepared by `scripts/prepare-python-build.py`. Install the pinned build requirements noted there. Compile with `python scripts/build-native.py`, then run `node scripts/build-protected.cjs`. Its historical filename remains for compatibility; current JavaScript is readable and is not obfuscated.

Set `TWIST_PORTABLE_TEMPLATE` to an extracted official Electron 28.3.3 Windows x64 distribution, with `electron.exe` renamed `Twist It GTA.exe`. The template must contain Electron's runtime files, not a user profile. Set `TWIST_BUILD_ID` to a fresh ID when building repeatedly. Native source fingerprints must match before packaging. Create the installer with `node node_modules/electron-builder/cli.js --prepackaged <portable-folder> --win nsis --x64 --config electron-builder.json`.

Tests that accept save fixtures require your own decoded copies. No saves or credentials are distributed here. Keep backups; experimental edits need gameplay testing.

## Privacy and provenance

This is a fresh-history source snapshot. Private repository history, support conversations, release logs, fixture paths, customer names, donor provenance, profiles, credentials and raw customer saves are excluded. Captured vehicle plate text is neutralized and its CRC recomputed. Generic recipient examples are substituted. Original game names/IDs, required credits and component notices are preserved. `SOURCE-PROVENANCE.json` records the source revision and sanitization scope. The money-editor repository and private Kimi conversations are outside this repository.

## Licensing and credits

Twist It GTA is released under the **GNU General Public License version 3**, together with the applicable additional terms in [NOTICE](NOTICE). See [LICENSE](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md). You may modify and redistribute the application under those terms. Separately licensed media, assets and components retain their original terms.

Built with information and code from [Save Garage](https://github.com/NotHGM/save-garage).

Based on Save Garage by NotHGM (https://github.com/NotHGM/save-garage)

Includes Save Garage code and tables, with modifications. This is not the official Save Garage. NotHGM does not make, check or support Twist It GTA.

Save Garage-derived code and tables are present in `app/`, including the levels and activity-completion modules; attribution is not limited to `reference-data/`. Our earlier description was inaccurate and was corrected on December 4, 2026. See [the correction record](docs/LICENSING-CORRECTION-2026-12-04.md).

New build scripts bundle `Corresponding-Source.zip` from the exact clean source commit, plus `SOURCE.json`, GPL text and the unchanged Save Garage NOTICE. In-app legal notices are available before opening a save, and from Credits. Older installers predate this correction and are superseded; do not assume the current source archive reproduces those historical binaries.

Other credits include Malygos/SaveRift, Skiller, Xeno, IForgotToSave, Neon Tide and the authors identified in component notices:

- https://www.saverift.com/
- https://www.xenoverse2saveeditor.fun/

Prebuilt outfits (December 4): Clothing has 48 captured outfit variants, added to empty slots with matching missing wardrobe items and Undo. Unknown outfits are numbered. Individual variants remain experimental. See docs/PREBUILT-OUTFITS-2026-12-04.md. The separate 2.2 Outfits Test installer includes this update; the original 2.2 installer does not.

Outfits Test 2 corrects the layout to ten saved slots. Group 25 is the worn outfit and is preserved. First Outfits Test installer superseded.

Export filenames retain the uploaded base name and end in `-edited-dec` or `-edited-enc`, derived from the current package format. Old terminal format labels are removed; collision numbers precede the suffix.

December 4 outfit update: 56 variants (34 Lucia, 22 Jason), including the additional named options from in-game observations. Names are character-specific; descriptive user names are marked in the reference data.

### Built-in transfer test

Windows test builds include GarlicTransfer v0.4.26 backend components. Sign in with GarlicSaves inside Twist It (browser approval returns the installation key automatically), discover the PS5, pair it and load its players before downloading a save. Existing Garlic settings and pairings can be copied into a separate Twist It profile; the original settings remain unchanged. This integration is not the official GarlicTransfer application. See THIRD_PARTY_NOTICES.md and vendor/garlic-transfer/UPSTREAM.json. Build tooling verifies every vendored file and the separate Python runtime before packaging; set TWIST_GARLIC_PYTHON to the pinned 0.4.26 runtime folder. No sign-in, console metadata or pairing credentials belong in source/distributables.

Local development: named car parts, model-compatible police equipment, paint/plates, trunk contents, earned reward repairs and bounded weapon-variant replacement use the credited Save Garage feature engine pinned in app/vendor/save-garage/UPSTREAM.json. These integrations remain experimental pending in-game tests. Existing confirmed quick upgrades remain available. No Garage Studio or 3D game assets are bundled by this integration.

## Version 2.3

PS5 transfer is built in for Windows. Existing GarlicTransfer setup is imported on a normal first launch when supported; new users can sign in directly. [Changes since 2.2](docs/RELEASE-2.3.0.md). Use the full installer for this release.
