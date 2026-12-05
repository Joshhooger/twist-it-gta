# PS5 cloud-download allocation correction — 2.2.1

An edited/resigned save could transfer to a console and upload to PS Plus, then fail to download with CE-100028-1 despite ample SSD space. One affected package declared less storage than its encrypted images actually occupied. Correcting those declarations, re-encrypting and verifying the returned files produced a successful user-reported cloud download. This is a confirmed remedy for that case, not every occurrence of the error.

## The measured mismatch

Use the image's **actual byte length**, not its outer ZIP's compressed size:

```text
declared_bytes = (SAVEDATA_BLOCKS + SYSTEM_BLOCKS) * 65536
actual_bytes   = PFS block_count * block_size_bytes
```

Working controls matched. In the affected images, the actual size exceeded the declaration by exactly one `SYSTEM_BLOCKS` region. For example:

```text
SAVEDATA_BLOCKS = 32
SYSTEM_BLOCKS   = 64
declared       = 6,291,456 bytes
actual image   = 10,485,760 bytes (160 blocks)

correct SAVEDATA_BLOCKS = 160 - 64 = 96
new declaration        = (96 + 64) * 65536 = 10,485,760
```

This is not the earlier compressed-versus-uncompressed packing hypothesis. The failed control's manual slots were already compressed; additional template padding did not fix that cloud download. Do not describe compression fallback as the observed cause in this case.

## Twist It behavior

For users: choose the receiving player and click **Fix cloud download**. The app decrypts an encrypted input, checks/corrects allocation, and re-encrypts for that captured player automatically. A decoded input skips decryption. One visible job shows progress, resumes after restart, and keeps the original with one Undo on success. Accepted child job IDs are retained; uncertain submissions are not duplicated. Stopping waiting stops the local chain, not an already accepted remote job.

Before **Encrypt edits**, `ps5_allocation.normalize` checks every available PS5 SFO against its `chives.json` image geometry. Matching declarations are untouched. Only the observed extra-system-region pattern is repaired, with matching PS5 PFS version/mode/system-region metadata. The helper changes only the bytes of `SAVEDATA_BLOCKS`. Gameplay, account, `SYSTEM_BLOCKS`, opaque `PARAMS`, icons, keystones and ASAV templates are preserved by this helper. Existing separately authorized save-icon preparation still runs as before.

The preparation is staged, revision-guarded and undoable. Unknown inconsistencies are refused before any service submission. The encrypted result is also refused if its reported outer image sizes differ from the checked source geometry. Missing geometry is explicitly reported as unchecked and is never invented. Tests cover no-ops, the known repair, malformed tables, unknown geometry, atomic failure, idempotence, gameplay preservation, Undo and a final revision race. No live service is used by these tests.

**Direct Resign on an already encrypted ZIP cannot inspect or correct its hidden SFO locally.** For an existing encrypted problem save, use **Fix cloud download** (or the manual Decrypt → Encrypt edits route). The separate Fix cloud download action clearly runs those steps; the existing Resign button retains its ownership-only behavior. Sending an externally prepared encrypted ZIP unchanged also does not inspect its allocation. A backend-side repair is needed to cover all clients and direct resign jobs.

## Handoff for Garlic / earthonion

The public worker already derives geometry using `SAVEDATA_BLOCKS + SYSTEM_BLOCKS` in [`chives_sfo_geometry`](https://github.com/earthonion/garlic-worker/blob/78e7a6f67174e0ce1fc59080f2b00e4c261ab2b5/src/ps5/chives_io.c). Apply a consistency check to the **final actual image geometry and real final SFO**, not only to uploaded JSON or an extracted physical SFO.

For the observed PS5 pattern:

```text
if actual_blocks == savedata_blocks + system_blocks:
    leave unchanged
elif actual_blocks == savedata_blocks + 2 * system_blocks:
    require trusted, matching PS5 PFS/system-region geometry
    savedata_blocks = actual_blocks - system_blocks
else:
    refuse or investigate; do not guess
```

Run this after the final image layout is established and before final SFO/PS5PARAM write-back, in both encryption/rebuild and direct-resign paths. Finalize the corrected **real PS5 metadata blob**, then read it back. Patching only a visible `sce_sys/param.sfo`, `chives.json`, export manifest or transfer catalogue is not enough if the effective PS5PARAM differs.

Preserve ownership, keystone, unrelated fields, padding rules and original images. Do not truncate or inflate images merely to force a formula, apply the PS5 rule to PS4, or fabricate fields for zeroed/unsupported metadata. Re-read the final image size and effective SFO and require agreement before publishing the result. Log before/after block counts without credentials or personal account IDs.

Validate on a backed-up copy: inspect owners and allocation, compare decrypted gameplay bytes, transfer, upload to PS Plus and download again. Keep an untouched working control. This identifies a concrete consistency repair; it does not establish which earlier component first introduced the mismatch or guarantee compatibility for every game/PFS layout.
