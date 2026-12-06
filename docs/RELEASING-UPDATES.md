# GitHub release notifications

IMPORTANT (December 6): 2.2.6 is the first bootstrap verified through the actual Electron
in-app offer/install path. 2.2.4 and 2.2.5 use Electron virtual fs to hash app.asar, which
fails and hides the small-update offer. They need a corrected full installer once. The
fix uses original-fs for raw archive hashing while retaining virtual fs for embedded assets.
The initial standalone Node/PowerShell tests did not establish in-app offer compatibility.
Run scripts/test-updater-electron.cjs on every packaged release as well as unit tests.

## Small Windows updates (2.2.4 onward)

2.2.4 bootstraps a signed, optional changed-file updater. Everyone on an earlier version
needs the full installer once. Later releases may include a package for each supported
exact base build. The button says Install update & restart and shows the download size;
Full installer instead and Later remain available. Active save jobs/transfers block install.

Use `node scripts/build-small-update.cjs BASE_PORTABLE NEXT_PORTABLE OUTPUT PRIVATE_KEY_PATH`.
Build both clean committed portable versions first. The tool compares every distributable
file, refuses Electron/runtime changes, bundles only changed app/core/legal/source files,
and signs a manifest with Ed25519. The private key must remain outside Git and releases;
back it up securely. The matching public key is embedded in the base app. Losing that key
requires a full installer to establish a replacement trust key. Never export the key.

Publish both generated assets alongside the full installer in the matching stable GitHub
Release: `Twist-It-GTA-TO-from-FROM-update.json` and `.twupdate`. Names, exact base version,
build ID, Electron version, signature, payload digest and individual before/after hashes
are checked. A mismatched/modified installation or missing/invalid small package falls
back to the full installer. A source push to main never supplies executable updates.

After verification/staging, a local PowerShell helper waits for app exit, checks hashes
again, backs up files and replaces them. The new app must acknowledge completed renderer
startup within 120 seconds; otherwise the helper restores the old files and restarts it.
Backups/status remain in the app's userData/app-updates folder for recovery. Saves,
settings and GarlicTransfer installation are outside the updater's file allowlist.
The helper does not request elevation; installations without write permission need the
full installer. Rollback covers handled apply/startup failures, not a guaranteed recovery
from power loss or the helper being killed mid-copy; use the full installer in that case.
Keep backups while investigating a failed update; no automatic deletion is performed.

Update-package signatures are separate from Windows Authenticode. The installer remains
unsigned unless a Windows signing certificate is supplied. This feature does not change
Windows SmartScreen/antivirus trust. Corresponding source and NOTICE travel in each update.

Tests: `node scripts/test-small-updates.cjs` checks signatures, tampering, bad paths,
wrong bases/runtime, payload integrity, real Windows apply and startup-failure rollback.
It uses synthetic local files and never updates the user's installed app.

Twist It checks the public `Joshhooger/twist-it-gta` GitHub Releases API once after startup. A newer stable Windows release offers Download update and Later. Settings has Check for updates. Offline startup checks stay quiet; manual checks explain failures. If another dialog is open, the startup offer waits for it to close.

Download update opens the approved GitHub installer URL in the user's browser. It does not execute an installer, close Twist It, cancel jobs, or install silently. Users finish active jobs, close the app and run the downloaded installer. Existing older builds without this code cannot acquire the check automatically; distribute this first update normally.

## Publishing a release

1. Assign a new numeric version (`major.minor.patch`) consistently in the app and build manifests. Build and test the final changes. Commit the exact source before packaging; preserve GPL corresponding-source and all component notices.
2. Create a release in `Joshhooger/twist-it-gta` with a matching tag such as `v2.2.2`, clear release notes, the tested installer and corresponding source. The Windows asset must be named `Twist-It-GTA-<version>-Setup.exe` (optional extra filename labels are accepted).
3. Publish as a stable release, not a draft or prerelease. The startup check ignores drafts/prereleases, older/equal versions, and releases without a matching uploaded Windows installer. GitHub's latest-release endpoint determines the offered release; a source-only latest release will not offer an installer.
4. Confirm the installed earlier version offers it. Downloading remains the user's choice. Do not publish an untested release merely to exercise the notification.

The GitHub check sends no save files, accounts, API keys or local paths. It uses a fixed public API endpoint, ten-second timeout, response size limit, request deduplication and short cache. Download URLs must belong to this repository's GitHub release-download path and are selected again in the main process; renderer-supplied URLs are never accepted. This is an update notification and browser download flow, not Electron's automatic installer updater or proof of binary authenticity.

Verification: `node scripts/test-release-updates.cjs` uses fake responses and opens no browser or network connection.


## Bootstrap note: 2.2.4 to 2.2.5

The 2.2.4 release checker requires a genuine installer asset before it evaluates a signed
small-update manifest. Therefore the first hotfix includes a real full-installer fallback
as well as the small package; users choosing Install update & restart download only the
package. Never use an empty/renamed old installer to bypass this requirement.

From 2.2.5, the checker also accepts an uploaded manifest whose filename matches the
current base version and newer target. The main process offers it only after signature,
exact-build and installed-file verification. A patch-only release may omit the installer.
Without a matching verified patch or installer, no unusable install offer is shown.
Publish packages for each supported base or provide a genuine full installer for the rest.
