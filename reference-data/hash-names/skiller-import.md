# Verified name fallbacks

`app/verified-hash-names.json` contains verified 32-bit reference-name facts from
Skiller's supplied Hashmap.txt cross-check (December 11, 2026). The import records
the cross-check SHA256 and does not ship the original dump or unused 64-bit names.
No licence was supplied for the dump; this import records identifier/name facts
and does not claim to relicense that source.

Each imported token recomputes to its ID using lowercase or exact-case JOAAT.
Recorded collisions are separate: an explicit recorded decision and matching
namespace are required for a collision fallback; otherwise the old label remains.
Existing game-English labels take priority. Readable fallbacks are derived from
internal names, so they are not claims of exact shop names or variant descriptions.

Vehicle/weapon compatibility, ambiguous-part exclusions, grant recipes, outfit
contents, unlocks and save-writing rules are unchanged. The generated upstream
compatibility tables are not modified. `scripts/import-hash-names.py` rebuilds the
runtime reference file from a supplied cross-check JSON.
