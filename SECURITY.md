# Security and release verification

Inspect source, build tooling and dependency lockfiles rather than trusting a filename. A public source repository alone cannot establish that a downloaded executable was built from it. Current main includes later changes than the installers below. Sanitization is documented in SOURCE-PROVENANCE.json.

## Retained original installer hashes

| Installer | SHA-256 |
|---|---|
| Twist-It-GTA-2.0.1-Beta-2-Setup.exe | 9dfc87a9a84d45e4c281e8e67ab42d4409e123561aa8ee82387afe6d01365873 |
| Twist-It-GTA-2.2.0-Setup.exe | 9ad7673bab3caa6b87a92070598fc515afbabad0952f3a4d52a177e59963c7dd |

Windows installers are unsigned. Verify a file locally with `Get-FileHash -Algorithm SHA256 -LiteralPath '<installer>'`. A matching hash establishes identity with the retained artifact, not independent proof of safety.

## Beta 2 recheck, December 3, 2026

The retained installer matched its original release manifest and all 96 extracted payload files matched their recorded SHA-256 values. A Microsoft Defender custom scan with remediation disabled reported no threats (engine 4.18.26100.4; intelligence 1.463.586.0, updated December 3). This is one scan result, not certification or a conclusion about another computer.

The recorded payload does not contain pythonw.exe, a Python399 loader, pythonmemorymodule, injection.py, exec.py, or fake dllhost.exe/calc.exe/charmap.exe files. The build does not install executables into Windows Fonts. Expected runtime components are Electron/Chromium and the bundled editing backend. Source/dependency/build inspection remains necessary; absence of specific filenames does not establish absence of all malicious behaviour.

If a warning is reported, retain the exact SHA-256, download URL, Defender threat name, affected-item paths and timestamps. Do not assume either a false positive or an infection source from a summary screenshot. Do not disable antivirus or add exclusions to bypass a detection.

No credentials, private chats, user profiles or customer saves are published.
