# Twist It GTA 2.2.10 - Irredeemable test build

Adds a separate experimental Set Irredeemable button on Player. Choose Lucia or Jason, read the permanent-state warning and acknowledge keeping an untouched backup. Writes profile score -100 and breaking-point level 3 only for that character in the selected save slot.

The game describes Irredeemable as permanent; changing the score alone may not undo it. Restore an untouched earlier save to recover. This specific button has not yet been confirmed in game. No reset-breaking-point button is included.

Acknowledgment is enforced by the backend and resets on file, slot, revision or character changes. Existing revision checks, edited-copy output and Undo remain. This does not change the regular raw score control or map unconfirmed Violent/Psycho thresholds.

Save Garage supplied the reference field mapping and witnessed state through the user's report; the bounded two-field writer is implemented in Twist It's player module. Existing GPL and component notices remain bundled.
