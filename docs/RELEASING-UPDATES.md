# GitHub release notifications

Twist It checks the public `Joshhooger/twist-it-gta` GitHub Releases API once after startup. A newer stable Windows release offers Download update and Later. Settings has Check for updates. Offline startup checks stay quiet; manual checks explain failures. If another dialog is open, the startup offer waits for it to close.

Download update opens the approved GitHub installer URL in the user's browser. It does not execute an installer, close Twist It, cancel jobs, or install silently. Users finish active jobs, close the app and run the downloaded installer. Existing older builds without this code cannot acquire the check automatically; distribute this first update normally.

## Publishing a release

1. Assign a new numeric version (`major.minor.patch`) consistently in the app and build manifests. Build and test the final changes. Commit the exact source before packaging; preserve GPL corresponding-source and all component notices.
2. Create a release in `Joshhooger/twist-it-gta` with a matching tag such as `v2.2.2`, clear release notes, the tested installer and corresponding source. The Windows asset must be named `Twist-It-GTA-<version>-Setup.exe` (optional extra filename labels are accepted).
3. Publish as a stable release, not a draft or prerelease. The startup check ignores drafts/prereleases, older/equal versions, and releases without a matching uploaded Windows installer. GitHub's latest-release endpoint determines the offered release; a source-only latest release will not offer an installer.
4. Confirm the installed earlier version offers it. Downloading remains the user's choice. Do not publish an untested release merely to exercise the notification.

The GitHub check sends no save files, accounts, API keys or local paths. It uses a fixed public API endpoint, ten-second timeout, response size limit, request deduplication and short cache. Download URLs must belong to this repository's GitHub release-download path and are selected again in the main process; renderer-supplied URLs are never accepted. This is an update notification and browser download flow, not Electron's automatic installer updater or proof of binary authenticity.

Verification: `node scripts/test-release-updates.cjs` uses fake responses and opens no browser or network connection.
