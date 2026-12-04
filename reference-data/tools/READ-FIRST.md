# Screenshot tool reference — December 3, 2026

All nine shown tools have known game-item identifiers. See tool-items.csv. Hashes independently recomputed with Twist It's JOAAT.

Metal Detector's previously unnamed native item 0xd17e2826 matches weaponspec_tool_detector_default exactly, corroborated by Neon Tide's weapons.rs. Existing Twist It already has a captured recipe for that spec. Binoculars hightech 0xa120af7b and flashlight 0xeba4bbde are also captured in the weapon library. Binoculars default is a separate spec 0x9b1c613c without a captured recipe in the present Twist It library.

Crowbar/prybar tool 0x7f0af9fe (tool_crowbar) and melee crowbar 0xd39bacd9 (weaponspec_melee_crowbar_01a) are distinct items; the latter has a captured weapon recipe. Do not assume an image's Crowbar button grants one rather than the other without its implementation.

Source facts: Save Garage itemnames.py recognises tool_crowbar, tool_key_cloner and tool_screwdriver, and known weapon-tool specs. Save Garage savedit.py exposes acquired flags for metal detector, binoculars and flashlight but explicitly says these may not put the gadget into inventory. Vice Editor's names/hashdb mappings corroborate those tools. Twist It handoff already documents all nine item IDs from slotid_tool corpus scans (slot 0xc4de1c03).

Twist It currently has generic named statistics, captured weapon-tool recipes and an experimental tool_flags.py path (four named tool flags plus three unmapped flags). It does not have this screenshot's complete per-tool Give interface. Item possession, tool flags and acquired statistics are separate; naming a hash or setting acquired is not proof of working gameplay. No saves or builds changed for this check.

Source links:
- https://github.com/NeonTideVI/neon-tide/blob/a0e5b85908c9e8386690d9d868c82f582e79dcf4/neon-save-editor/src/weapons.rs
- https://github.com/NotHGM/save-garage/blob/86a3856ab3bdd790a2f59502a2cc3caec14a8ec6/engine/itemnames.py
- https://github.com/NotHGM/save-garage/blob/86a3856ab3bdd790a2f59502a2cc3caec14a8ec6/engine/savedit.py
- https://github.com/I-Forgot-To-Save/Vice-Editor/tree/c16e84d077515f20d471acb1b6147f5562dba514

Preserve original source notices recorded in reference-data/hash-names/licences. These reference files do not add a runtime implementation or grant action. The app separately includes Save Garage-derived code under GPL-3.0 and NOTICE.
