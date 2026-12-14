# Skiller reference update — December 14, 2026

Imported ID/name facts from the supplied typed `Hashmap-updated.txt`. The original
dump remains outside the public repository. No licence was supplied with it;
this does not relicense the source. Existing component notices are unchanged.
The input digest and counts are in `skiller-2026-12-14-import.json`.

- 224,328 named 32-bit IDs: 224,318 unambiguous entries and 10 collision records.
  Every imported name recomputes under exact-case or lowercase JOAAT. The 1,240
  nonmatching display labels/other identifiers and all 64-bit entries are excluded.
- Existing English labels take priority. Appearance, compatible vehicle parts and
  weapon parts gain readable fallback names. The newer car customization panel
  also fills missing names for already-compatible option IDs.
- 788 vehicle recipe identifiers are searchable in a collapsed, explicitly
  reference-only list. These names contain no complete construction records.
  No additional vehicle grant is enabled from a name, model prefix or type tag.
- 145 decimal mission indexes are kept as a separate lookup, not JOAAT hashes.
- No weight, calories, physique, gauntness, player-attribute or temperament
  writers/controls were added or changed. Those remain subject to user testing.

Reference checks retain all option IDs/order, compatibility lists, grants,
wardrobe recipes and owned flags. Counts against the previous reference set:
20 more compatible vehicle-part labels, 261 more weapon-part labels and 21 more
clothing labels in the checked catalogue. One real-save car customization
catalogue gained three previously missing compatible labels, with all other
data identical. Both character clothing reads preserved non-name fields and
the source package hash.

This is a source update. Windows needs a fresh native build to incorporate the
expanded Python name data; it is not installed by pushing source to GitHub.
