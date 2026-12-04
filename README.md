# Twist It GTA

Readable source for the Twist It GTA VI save editor, published for inspection and learning. Windows 2.2 is the latest distributed installer; this main snapshot also includes subsequent experimental aircraft-name, engine-level-4 and actual inventory-tool improvements. Those later changes are in a locally tested portable, not the original 2.2 installer.

## What it does

- Edit bank/cash, player levels/body/vitals, statistics, progress, vehicles, weapon parts, clothing and outfits.
- Compare/copy supported content between saves and keep original files plus Undo.
- Use your own GarlicSaves credentials for optional decrypt/encrypt/resign jobs; use the installed GarlicTransfer backend on Windows.
- Linux editor packages use Python 3.10+ and import/export through GarlicTransfer separately.
- Offline Assistant works locally. Optional Gemini requests require your own key and opt-in.

## Inspecting the code

`app/main.cjs` is Electron's main process; `app/preload.cjs` exposes the guarded IPC bridge. `app/engine.cjs` stages edits/Undo, and `app/backend.py` dispatches the readable Python save operations. `app/inventory_tools.py` and `app/tools-library.json` implement actual tool inventory grants. `app/car_care.py` contains registration and upgrade writes. The renderer CSP disables renderer networking and remote scripts. All third-party references/notices remain in their component folders.

## Linux build

With Node.js 18+/npm, Python 3.10+ and Electron's normal desktop libraries installed:

```sh
npm ci --ignore-scripts
node scripts/build-linux.cjs
node node_modules/electron-builder/cli.js --linux --x64 --config electron-builder.linux.json
```

Outputs: `dist/linux`. Linux staging intentionally keeps console transport in GarlicTransfer.

## Windows build

Use Node.js/npm and the Python build environment prepared by `scripts/prepare-python-build.py`. Install the pinned build requirements noted there. Compile with `python scripts/build-native.py`, then run `node scripts/build-protected.cjs`. Its historical filename remains for compatibility; current JavaScript is readable and is not obfuscated.

Set `TWIST_PORTABLE_TEMPLATE` to an extracted official Electron 28.3.3 Windows x64 distribution, with `electron.exe` renamed `Twist It GTA.exe`. The template must contain Electron's runtime files, not a user profile. Set `TWIST_BUILD_ID` to a fresh ID when building repeatedly. Native source fingerprints must match before packaging. Create the installer with `node node_modules/electron-builder/cli.js --prepackaged <portable-folder> --win nsis --x64 --config electron-builder.json`.

Tests that accept save fixtures require your own decoded copies. No saves or credentials are distributed here. Keep backups; experimental edits need gameplay testing.

## Privacy and provenance

This is a fresh-history source snapshot. Private repository history, support conversations, release logs, fixture paths, customer names, donor provenance, profiles, credentials and raw customer saves are excluded. Captured vehicle plate text is neutralized and its CRC recomputed. Generic recipient examples are substituted. Original game names/IDs, required credits and component notices are preserved. `SOURCE-PROVENANCE.json` records the source revision and sanitization scope. The money-editor repository and private Kimi conversations are outside this repository.

## Licensing and credits

Source is published for inspection and learning. Component-specific licences and permissions still apply; publication does not relicense third-party code or data or grant additional rights. See `app/cars/THIRD_PARTY_NOTICES.md`, the asset notices and `reference-data/hash-names/licences/`. A single blanket licence for all material is not asserted. Credits include Malygos/SaveRift, Skiller, Xeno, IForgotToSave, NotHGM and the other authors credited in those files.

- https://www.saverift.com/
- https://www.xenoverse2saveeditor.fun/

Based on Save Garage by NotHGM (https://github.com/NotHGM/save-garage), for the explicitly attributed reference facts in reference-data only. This is an independent Twist It project and is not an official Save Garage release or author endorsement.

Prebuilt outfits (December 4): Clothing has 48 captured outfit variants, added to empty slots with matching missing wardrobe items and Undo. Unknown outfits are numbered. Individual variants remain experimental. See docs/PREBUILT-OUTFITS-2026-12-04.md. The separate 2.2 Outfits Test installer includes this update; the original 2.2 installer does not.

Outfits Test 2 corrects the layout to ten saved slots. Group 25 is the worn outfit and is preserved. First Outfits Test installer superseded.

Export filenames retain the uploaded base name and end in `-edited-dec` or `-edited-enc`, derived from the current package format. Old terminal format labels are removed; collision numbers precede the suffix.

December 4 outfit update: 56 variants (34 Lucia, 22 Jason), including the additional named options from in-game observations. Names are character-specific; descriptive user names are marked in the reference data.
