# Save Garage vehicle audit — December12, 2026

Compared Save Garage at e6cd34b07126572b20a7e3047eb8767d4bae48b3 with Twist It native presets, explicit Landstalker XL and recorded build coverage. Names alone were not used to decide recipe identity.

Added six experimental named configurations: Comet S2 Hardtop, '90 Elegy Widebody, Dubsta Widebody, Pig Police '95 Impaler SZ, Anime Akane, Cheetah 1010. Full parts and child item/slot/flag tuples are retained in app/cars/save-garage-variants.json. Pig Police uses model e3788bb1, configuration f28ebc27, spec40826429, item866fc728:169 parts including roof c8351e9e, six child records. No owned game-written Pig Police control is known; in-game confirmation required. Source parts and metadata are not a claim that every feature spawns correctly.

Also found19 mission-version recipes and8 further stock models from the game-data stock table; these are reference-only in this audit. Mission variants need separate compatibility testing; the game-data stock recipes use configuration0, which Twist It's native generator does not currently support. No invented positive configuration or borrowed identity was substituted. The standard garagestock table's237 model builds are covered across existing native/recorded definitions, although compatibility still depends on the target save.

Three Street Blazer names (Azalea, Chrome and Tormentor) already exist with different configuration hashes. Another71 existing recipes have differing item/spec mappings relative to Save Garage, some of which may reflect different delivery identities. These differences were not assumed to be bugs and existing tested definitions were preserved.

See save-garage-vehicle-audit-2026-12-12.json for names/IDs of remaining references. Save Garage copyright/licence/NOTICE requirements are retained; the newly imported data's exact NOTICE is bundled separately in app/legal/Save-Garage-Variants-NOTICE.txt as well as the existing unchanged root NOTICE.
