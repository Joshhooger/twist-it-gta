## New captured choices and export names

56 total variants: 34 Lucia, 22 Jason. Added Lucia Loungewear, Beach, Minimalist, Underwear, Party, Work and Unknown outfit 19 (police-style, name unconfirmed); Jason Hiker. Character-specific observed labels retained; Loungewear and Minimalist are user descriptions. Known non-displaying Lucia groups CE89D667 and DE981511 are not included. Exported copies use the original base name plus -edited-dec or -edited-enc, with collision numbers before that suffix.

## Corrected slot layout — December 4

There are **10 saved outfit slots**, not 11. Group 25 is the currently worn outfit. Prebuilt additions, donor copying and ownership merges exclude it. First Outfits Test installer (build 20261204T122811Z) is superseded by Outfits Test 2. Tests explicitly refuse group 25 as a copy target and exercise a full set of ten saved slots with the current outfit left untouched. The 48 captured configurations remain available as recipes; some variants are still not validated in-game.

# Prebuilt outfits — December 4, 2026

Clothing → Prebuilt outfits → Load outfits → choose character → choose outfit → Add outfit. Uses the first empty saved-outfit slot, adds captured matching missing wardrobe leaves and keeps filled slots. Whole-group copy with ownership additions was reported confirmed in game in the December 4 handoff; individual captured variants remain experimental. Unknown names follow the user’s numbered Unknown outfit convention.

48 variants: 27 Lucia, 21 Jason. Names may differ from the game wardrobe label. Data contains appearance groups and non-instance wardrobe values only; original saves and donor identities are excluded. No name-table rewrite or build-your-own garment assembly.

The add is one guarded transaction/Undo, with entry and final-inspection revision checks. It refuses a full wardrobe, a duplicate outfit, wrong-character selection and incompatible missing-item schemas. Inventory preorder is repaired only in the selected character when inserting missing leaves. Existing row values, other characters, other outfit groups and unrelated blocks are checked after writing.

## Captured choices

| Character | Outfit | Description |
|---|---|---|
| Jason | Diver | Jason saved outfit · 7 recorded pieces |
| Jason | Doctor | Jason saved outfit · 5 recorded pieces |
| Jason | Football | Jason saved outfit · 6 recorded pieces |
| Jason | Hazmat | Jason saved outfit · 4 recorded pieces |
| Jason | Mechanic | Jason saved outfit · 3 recorded pieces |
| Jason | Nudist 2 | Jason saved outfit · 1 recorded pieces · version 1 |
| Jason | Nudist 2 | Jason saved outfit · 2 recorded pieces · version 2 |
| Jason | Officer XXX | Jason saved outfit · 4 recorded pieces |
| Jason | Unknown outfit 1 | Jason saved outfit · 8 recorded pieces |
| Jason | Unknown outfit 2 | Jason saved outfit · 8 recorded pieces |
| Jason | Unknown outfit 3 | Jason saved outfit · 6 recorded pieces |
| Jason | Unknown outfit 4 | Jason saved outfit · 4 recorded pieces |
| Jason | Unknown outfit 5 | Jason saved outfit · 5 recorded pieces |
| Jason | Unknown outfit 6 | Jason saved outfit · 1 recorded pieces |
| Jason | Unknown outfit 7 | Jason saved outfit · 7 recorded pieces |
| Jason | Unknown outfit 8 | Jason saved outfit · 6 recorded pieces |
| Jason | Unknown outfit 9 | Jason saved outfit · 8 recorded pieces |
| Jason | Unknown outfit 10 | Jason saved outfit · 8 recorded pieces |
| Jason | Patient | Jason saved outfit · 7 recorded pieces |
| Jason | Police | Jason saved outfit · 6 recorded pieces |
| Jason | SWAT | Jason saved outfit · 6 recorded pieces |
| Lucia | Colossus | Lucia saved outfit · 7 recorded pieces |
| Lucia | Combat Ready | Lucia saved outfit · 12 recorded pieces |
| Lucia | Diver | Lucia saved outfit · 6 recorded pieces |
| Lucia | Everyday Casual | Lucia saved outfit · 7 recorded pieces · version 1 |
| Lucia | Everyday Casual | Lucia saved outfit · 7 recorded pieces · version 2 |
| Lucia | Fishing Gear | Lucia saved outfit · 7 recorded pieces · version 1 |
| Lucia | Fishing Gear | Lucia saved outfit · 6 recorded pieces · version 2 |
| Lucia | Hazmat | Lucia saved outfit · 5 recorded pieces |
| Lucia | Leonida Woman | Lucia saved outfit · 6 recorded pieces |
| Lucia | Minimalist | Lucia saved outfit · 7 recorded pieces · version 1 |
| Lucia | Minimalist | Lucia saved outfit · 6 recorded pieces · version 2 |
| Lucia | Nudist 2 | Lucia saved outfit · 2 recorded pieces · version 1 |
| Lucia | Nudist 2 | Lucia saved outfit · 2 recorded pieces · version 2 |
| Lucia | Nurse | Lucia saved outfit · 5 recorded pieces |
| Lucia | Officer XXX | Lucia saved outfit · 9 recorded pieces |
| Lucia | Unknown outfit 11 | Lucia saved outfit · 4 recorded pieces |
| Lucia | Unknown outfit 12 | Lucia saved outfit · 5 recorded pieces |
| Lucia | Unknown outfit 13 | Lucia saved outfit · 5 recorded pieces |
| Lucia | Unknown outfit 14 | Lucia saved outfit · 8 recorded pieces |
| Lucia | Unknown outfit 15 | Lucia saved outfit · 2 recorded pieces |
| Lucia | Unknown outfit 16 | Lucia saved outfit · 8 recorded pieces |
| Lucia | Unknown outfit 17 | Lucia saved outfit · 8 recorded pieces |
| Lucia | Unknown outfit 18 | Lucia saved outfit · 6 recorded pieces |
| Lucia | Patient | Lucia saved outfit · 1 recorded pieces |
| Lucia | Police | Lucia saved outfit · 7 recorded pieces |
| Lucia | Prisoner | Lucia saved outfit · 5 recorded pieces |
| Lucia | SWAT | Lucia saved outfit · 13 recorded pieces |

## Verification

All 48 variants passed source edit/read-back, missing-item additions, wrong-character, duplicate, full-slot and unknown-schema checks. All existing row values and unrelated blocks are checked by the writer. Engine tests passed single Undo and stale-entry/final-inspection guards. Packaged UI verified Add/Undo, character selection, numbered unknowns, stale clearing and 1400/1050-pixel layouts; zero renderer errors. No live service jobs or original saves changed. Individual variants still need in-game feedback. Include outfits-library.json in native data and fingerprints. Existing distributed installers are retained.
