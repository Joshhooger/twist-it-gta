# Twist It GTA: licensing and third-party notices

Twist It GTA is distributed under GNU GPL version 3, together with the applicable additional terms in Save Garage's NOTICE. Its application code includes Save Garage-derived code and tables.

Based on Save Garage by NotHGM (https://github.com/NotHGM/save-garage)

Twist It GTA is a modified version of Save Garage, not the official Save Garage. NotHGM does not make, check or support this version. Original copyrights remain with their authors; Twist It changes are identified in the source and revision history. The unchanged upstream NOTICE is included alongside this file. Support the original project: https://savegarage.dev/support . This is its support link, not a Twist It donation link.

## Application source

The public source and build scripts are at https://github.com/Joshhooger/twist-it-gta . New distributions bundle Corresponding-Source.zip, generated from the exact clean source commit used for that build, and SOURCE.json with the commit and archive hash. The source includes the readable editing core even when the installed core is compiled. GPL rights include modification and redistribution subject to its terms; source is not restricted to inspection or learning.

## Separate component and media notices

The software licence does not relicense separately supplied images, game artwork, marks, data or third-party components beyond the rights their owners granted. Preserve each component's original notices.

- Vehicle images: GTA Wiki, CC BY-NC-SA 3.0, with original game artwork credited to Rockstar Games / Take-Two. See app/assets/vehicles/LICENSE.txt and CREDITS.txt. These images are separate media and are not GPL-licensed.
- Vehicle generator and catalogues: Malygos/SaveRift and their contributors; preserve app/cars/THIRD_PARTY_NOTICES.md, including the Apache-2.0 catalogue notice and generator attribution.
- MIT hash-name data: preserve app/assets/mod-names-LICENSE.txt and reference-data/hash-names/licences/NotHGM-hash-database-MIT.txt.
- Vice Editor / IForgotToSave and Neon Tide: retain their attribution wherever their code or data is used; see component and reference-data notices. This correction does not assert that all code and research are original Twist It work.
- Electron, Node.js, Python and Nuitka retain their respective upstream licences; packaged runtime licence files remain alongside the application. GarlicTransfer is installed and used separately; it is not relicensed by Twist It.

This is a community tool, not endorsed by Rockstar Games, Take-Two, Sony, or the credited upstream authors. No warranty; see LICENSE.

Weapon inventory fixes: ammo row creation and packed variant-state rules based on Save Garage by NotHGM, upstream dcdb5efa49f12a928abc99b80f22f10319478c39, engine/ammo.py and engine/weaponunlocks.py. variant-kit-ids.json is derived from its itemcatalog.py. GPL-3.0 with applicable unchanged NOTICE terms. Modified to use Twist It inventory validation and marked unique IDs. https://github.com/NotHGM/save-garage

## Built-in GarlicTransfer backend

Twist It GTA bundles selected, unchanged GarlicTransfer v0.4.26 backend modules from earthonion/GarlicTransfer, commit c19b5a605cc90375955b4b58b697af3cb91f2732, under GPL-3.0. Integration and the Twist It setup interface are modified/new Twist It code; this is not the official GarlicTransfer application. Upstream: https://github.com/earthonion/GarlicTransfer. Exact selected source, licence, upstream hashes and runtime requirements are in vendor/garlic-transfer and the bundled corresponding source.

The Windows transfer runtime includes Python and its dependencies cryptography and psutil. Their supplied licence files are preserved with the runtime. Public PlayStation title tables retain their own licence in resources/garlic/data/PlayStation-Titles-LICENSE.txt. Sign-in and transfer services remain operated by GarlicSaves; bundling does not change account permissions, quotas or service availability.

## Additional named vehicle configurations

The Pig Police Impaler, Comet S2 Hardtop, Elegy Widebody, Dubsta Widebody, Anime Akane and Cheetah 1010 recipes are adapted from Save Garage engine/garagevariants.py at commit e6cd34b07126572b20a7e3047eb8767d4bae48b3, copyright2026 NotHGM, GPL-3.0 with its NOTICE terms. Exact part order and child item/slot/flag records are preserved; instance IDs and packed-record CRC are generated for the new save. No player save data is included. These additions require in-game testing. See app/cars/save-garage-variants.json and app/legal/Save-Garage-Variants-NOTICE.txt.
