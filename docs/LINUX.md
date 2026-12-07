# Linux editor edition

Use the Linux x64 AppImage from GitHub Releases, or the tar.gz fallback. Requires Python 3.10+ and normal Electron desktop libraries (GTK 3, NSS, ALSA, GBM). The Python backend and corresponding source are included. No Windows runtime is needed.

Make the AppImage executable and open it as your normal user. If FUSE is unavailable, use --appimage-extract-and-run, or extract tar.gz and run twist-it-gta while keeping its resources beside it. TWIST_PYTHON can select another Python interpreter.

Download/export console saves in GarlicTransfer, open the ZIP in Twist It, edit and export, then transfer it using GarlicTransfer. Integrated PS5 transport is not enabled in this edition. Service encryption/decryption/resigning requires your own service key; local decoded editing works offline.

## Updates

The app checks the latest stable GitHub release at startup. Settings > Check for updates also checks manually. It offers a Linux AppImage. Download it, finish active work, close the old app, replace your old AppImage with the downloaded one, and open it. Linux does not install the Windows small-update package. Existing Linux builds predating update support need this release downloaded once manually.

## Build

From a clean public source checkout on Linux: npm ci --ignore-scripts; node scripts/build-linux.cjs; node node_modules/electron-builder/cli.js --linux --x64 --config electron-builder.linux.json. Staging requires fresh build/linux-app and build/linux-backend folders. Source bundles record their exact commit; platform-specific release assets can have different source commits, each included inside its package.
