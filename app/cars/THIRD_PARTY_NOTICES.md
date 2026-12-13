# Third-party notices

## SaveRift GTA VI catalog
Vehicle internal names and categories in `car_library.json` (`srInternal`, `srCategory`) come from
https://github.com/SaveRift/SaveRift-Ecosystem/tree/main/ecosystem/plugins/gta-vi/data

    SaveRift GTA VI game connector and public catalog scaffold
    Copyright 2026 SaveRift contributors
    Licensed under the Apache License, Version 2.0.

    Grand Theft Auto and related marks are the property of their respective owners.
    This community project is not affiliated with Rockstar Games, Take-Two
    Interactive, Microsoft or Sony Interactive Entertainment.

Apache License 2.0: https://www.apache.org/licenses/LICENSE-2.0
Changes: only the vehicle model-name and category fields were extracted, converted to a model-hash lookup table.

## Vehicle generator
The native vehicle generator and its 259-preset catalog (`native/nvm2.mjs`, `native/native-catalog.mjs`, `native/landstalker-xl.mjs`) are by Malygos (https://www.saverift.com/, GitHub: ggrande), from HTOS-web pull request #12, used with his involvement.

## Additional named vehicle configurations

The Pig Police Impaler, Comet S2 Hardtop, Elegy Widebody, Dubsta Widebody, Anime Akane and Cheetah 1010 recipes are adapted from Save Garage engine/garagevariants.py at commit e6cd34b07126572b20a7e3047eb8767d4bae48b3, copyright2026 NotHGM, GPL-3.0 with its NOTICE terms. Exact part order and child item/slot/flag records are preserved; instance IDs and packed-record CRC are generated for the new save. No player save data is included. These additions require in-game testing. See app/cars/save-garage-variants.json and app/legal/Save-Garage-Variants-NOTICE.txt.

Additional local feature integration uses Save Garage engine modules at 75fc819a1835f741d8160f9084acf416edb48a61, retained with GPL-3.0, NOTICE and per-file provenance in app/vendor/save-garage. Twist It is an unofficial modified version; NotHGM does not make, check or support it.
