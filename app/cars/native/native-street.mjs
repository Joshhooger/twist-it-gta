import { completeDefinition } from './vehicle-policy.mjs';
import { NATIVE_NAMES, BLANK_NAME, BORROWED_NAMES } from './nickname-labels.mjs';
// Native "no garage" vehicles for the GTA VI Car Giver.
// Builds stock vehicles from Malygos's native presets (HTOS-web PR #12) and stores them
// with no garage, like cars the player picked up on the street, so Scooter Bros can deliver them.
// In-game tested 2026-11-23: 160 generated vehicles saved and loaded; the phone lists vehicles up to
// a 40-vehicle total and Scooter Bros delivers them.
//
// Aircraft: the phone leaves aircraft out of the delivery list, and one parked in a garage gets stuck in
// the roof. The fix found 2026-11-23 is to give the aircraft row the inventory id of a land vehicle the
// player does not own (the phone decides what to list from that id) while the vehicle data itself stays
// the aircraft. Scooter Bros then drops the real aircraft on the nearest road, and a jet can take off from
// it. A nickname ("Flying <word>") is written so the entry does not read as the borrowed car.
// Confirmed on PS5: Buzzard, Lazer, Duster; a real car sharing the borrowed id still delivers correctly.
import { mintNativeVehicle, garageProfiles } from "./nvm2.mjs";
import { experimentalVehicles } from "./native-catalog.mjs";
import { LANDSTALKER_XL } from "./landstalker-xl.mjs";
const deliveryPresets = Object.freeze([LANDSTALKER_XL, ...experimentalVehicles]);

export const VEHICLE_LIMIT = 40;            // the phone list stops at 40 vehicles
const BLOCKED_CLASSES = new Set(["Aircraft", "Watercraft", "Trains", "Trailers", "Unclassified"]);
const AIRCRAFT_NAMES = new Set(["Buzzard", "Cargobob", "Valkyrie", "lazer"]);   // aircraft filed under Military
// Scooter Bros nickname words, as the game stores them (hash of the label, from the GTA VI label table).
const NICK_FIRST = { Flying: 85553288 };
const NICK_SECOND = { Machine: 1404761145, Beast: 3911333855, Monster: 3707569851, Wagon: 3418122854,
  Hammer: 2176810729, Cruiser: 448402357, Rider: 240150593, Dream: 416972973, Rocket: 990643568,
  Whale: 2496602763, Shark: 2190640229, Eagle: 3109335733, Hawk: 3021738190, Angel: 4135797467,
  Tiger: 2927573053, Snake: 1120149194, Panther: 1881956732, Dolphin: 3254837649,
  Bird: 427872747, Rat: 2113932330, Bat: 3787623550, Spider: 639641825, Crow: 1361734225,
  Owl: 2948715080, Goose: 3698965452, Duck: 3277602852, Pigeon: 534772467, Turtle: 2732451294,
  Rabbit: 93448477, Mouse: 780258465, Cat: 2433870751, Dog: 668095695, Horse: 1045665661,
  Goat: 1909443099, Monkey: 2046445964, Crab: 773011103, Fish: 2625948152, Fox: 1492081830,
  Bear: 4071823047 };
const T0 = "$0xfc8f2620", T1 = "$0x6ebbccb1", TABLES = [T0, T1, "$0xc500ddf4", "$0x9098d12e", "$0x1085013f"];
const C = { id1: "$0xb4bfeab1", parent: "$0xc5730137", id2: "$0xbe8e255c", id3: "$0x12ae4287",
  carId: "$0xd65b1f97", garage: "$0xb4ca9f4d", owner2: "$0xc63eb2eb", flag: "$0x63b44f39",
  nick1: "$0xb3d46c50", nick2: "$0xa5a2cfed" };
const B = x => BigInt(x.r ?? x), u32 = x => BigInt.asUintN(32, B(x));

// Special delivery identities remain separate from ordinary land vehicles.
function borrowedIdentity(v) {
  return BORROWED_NAMES.has(v.name) || AIRCRAFT_NAMES.has(v.name) || BLOCKED_CLASSES.has(v.category);
}
export function landPresets() {
  return deliveryPresets.filter(v=>completeDefinition(v)&&!borrowedIdentity(v))
    .map(v=>({name:v.name,category:v.category,model:String(v.model>>>0),inventoryType:v.inventoryType>>>0,...(v.make?{make:v.make}:{}),recipeSource:"native"}));
}
export function aircraftPresets() {
  return deliveryPresets.filter(v=>completeDefinition(v)&&borrowedIdentity(v)&&!!NATIVE_NAMES[v.name])
    .map(v=>({name:v.name,category:v.category||"Aircraft",model:String(v.model>>>0),aircraft:true,recipeSource:"native"}));
}

// --- fuel -------------------------------------------------------------------
// A vehicle's data holds optional sections after a 26-byte header: 4-byte kind, 4-byte size,
// 4-byte flags, then the body, ending with 0xFFFFFFFF. Section 5's first float is the fuel
// level, 0..1. The game only writes it while a vehicle is live, so a vehicle it has never
// spawned has no section 5 and arrives on whatever fuel the game feels like giving it
// (a generated Lazer turned up critically low). Writing the 12-byte form the game itself
// uses - kind 5, size 12, flags 1, [fuel, 0, 0] - starts it with a full tank.
const FUEL_KIND = 5, FUEL_FULL = 1.0, PLATE_KIND = 7, PLATE_LEN = 8;
// Every vehicle this tool builds is plated DF6669 - the maker's tag, so a car handed out by the
// Car Giver is recognisable in game. The middle two characters sit behind the emblem, so the
// plate reads DF6669. Existing-car editing needs a per-car blob write and CRC update;
// the old blanket claim that owned plates cannot change is superseded by the plate findings.
export const SIGNATURE_PLATE = "DF6  669";
const BLOB = "$0x08ccb621", CRC = "$0x5405a4f4";
let CRC_TABLE = null;
function crc32(b) {
  if (!CRC_TABLE) { CRC_TABLE = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC_TABLE[n] = c >>> 0; } }
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < b.length; i++) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ b[i]) & 255];
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
const blobArr = e => (e[BLOB].$data ?? e[BLOB]);
function blobBytes(e) { return Uint8Array.from(blobArr(e).map(v => Number(B(v)) & 255)); }
// Give a vehicle a full tank. Returns "added" | "set" | "unchanged".
function setFuelFull(e, mk) {
  const arr = blobArr(e); let b = blobBytes(e);
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let p = 26, insertAt = -1;
  while (p + 12 <= b.length) {
    const kind = dv.getUint32(p, true);
    if (kind === 0xFFFFFFFF) { if (insertAt < 0) insertAt = p; break; }
    const size = dv.getUint32(p + 4, true);
    if (kind === FUEL_KIND) {                                  // already there: just top it up
      if (size >= 4) { const cur = dv.getFloat32(p + 12, true); if (cur >= FUEL_FULL) return "unchanged";
        const f = new Uint8Array(4); new DataView(f.buffer).setFloat32(0, FUEL_FULL, true);
        for (let i = 0; i < 4; i++) { b[p + 12 + i] = f[i]; arr[p + 12 + i] = mk(f[i]); }
        writeCrc(e, b, mk); return "set"; }
      return "unchanged";
    }
    if (kind > FUEL_KIND && insertAt < 0) insertAt = p;
    p += 12 + size;
  }
  if (insertAt < 0) return "unchanged";
  const sec = new Uint8Array(24), sv = new DataView(sec.buffer);
  sv.setUint32(0, FUEL_KIND, true); sv.setUint32(4, 12, true); sv.setUint32(8, 1, true);
  sv.setFloat32(12, FUEL_FULL, true);
  const nb = new Uint8Array(b.length + 24);
  nb.set(b.subarray(0, insertAt), 0); nb.set(sec, insertAt); nb.set(b.subarray(insertAt), insertAt + 24);
  new DataView(nb.buffer).setUint32(0, nb.length, true);        // the header's length field
  arr.length = 0; for (const x of nb) arr.push(mk(x));
  writeCrc(e, nb, mk); return "added";
}
// Write the existing eight-byte plate field and record CRC; do not infer gameplay caching rules here.
// 8 characters; the middle two are where the emblem sits, so "DF6  669" shows as DF6669.
export function normalisePlate(text) {
  const up = String(text == null ? "" : text).toUpperCase().replace(/[^A-Z0-9 ]/g, "");
  return up.length >= PLATE_LEN ? up.slice(0, PLATE_LEN) : up.padEnd(PLATE_LEN, " ");
}
function setPlate(e, text, mk) {
  const arr = blobArr(e), b = blobBytes(e);
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let p = 26, at = -1;
  while (p + 12 <= b.length) {
    const kind = dv.getUint32(p, true); if (kind === 0xFFFFFFFF) break;
    const size = dv.getUint32(p + 4, true);
    if (kind === PLATE_KIND) { if (size !== PLATE_LEN) return false; at = p + 12; break; }
    p += 12 + size;
  }
  if (at < 0) return false;
  const plate = normalisePlate(text);
  for (let i = 0; i < PLATE_LEN; i++) { const c = plate.charCodeAt(i) & 255; b[at + i] = c; arr[at + i] = mk(c); }
  writeCrc(e, b, mk); return true;
}
function writeCrc(e, bytes, mk) {
  const c = crc32(bytes), signed = BigInt(e[CRC].r) < 0n;
  e[CRC] = mk(signed ? BigInt.asIntN(32, BigInt(c)) : c);
}
// Fill every vehicle's tank in a save. Returns { bytes, filled }.
export function fillTanks(G, bytes, lib) {
  const s = G.open(bytes, lib), baseline = new Set(s.validate());
  if (!s.cars.length) return { bytes, filled: 0 };
  const mk = n => { const o = Object.create(Object.getPrototypeOf(s.cars[0][CRC])); o.r = String(n); return o; };
  let filled = 0;
  for (const e of s.cars) if (setFuelFull(e, mk) !== "unchanged") filled++;
  if (!filled) return { bytes, filled: 0 };
  const out = s.toBytes();
  const after = G.open(out, lib).validate().filter(x => !baseline.has(x));
  if (after.length) throw new Error("Safety check failed, nothing changed: " + after.join(", "));
  return { bytes: out, filled };
}

function deriveProfiles(G, bytes) {
  const s = G.open(bytes, { cars: [], garages: [] });
  const id1 = s.col(T0, C.id1), id2 = s.col(T0, C.id2), id3 = s.col(T0, C.id3), par = s.col(T0, C.parent);
  const rowOf = new Map(id1.map((v, k) => [String(B(v)), k]));
  const up = k => { const id = s.reg[Number(B(par[k]))]; return id ? rowOf.get(String(B(id))) ?? -1 : -1; };
  const found = [];
  for (let k = 0; k < id3.length; k++) {
    if (B(id3[k]) !== 1220699669n) continue;
    const it = up(k); if (it < 0 || B(id3[it]) !== 2372380198n) continue;
    const pr = up(it); if (pr < 0 || B(id3[pr]) !== 3919519363n) continue;
    const garage = Number(u32(id2[pr])), inter = Number(u32(id2[it]));
    if (!garageProfiles.some(p => p.garage === garage)) garageProfiles.push({ garage, intermediateTag: inter, garageValue: 0xE3D4F136 });
    found.push(garage);
  }
  return found;
}

// What the save allows before anything is changed.
export function plan(G, bytes, lib) {
  const s = G.open(bytes, lib);
  const vehicles = s.carRows().length, indexUsed = Math.max((s.inv["$0xabb1e011"].$data ?? s.inv["$0xabb1e011"]).length, s.reg.length);
  const owned = new Set(s.cars.map(e => s.modelOf(e)));
  const template = s.carRows().find(k => { const d = s.describeRow(k); return d.garage === "0" && d.hasData; });
  const garages = deriveProfiles(G, bytes);
  const slotsLeft = Math.max(0, VEHICLE_LIMIT - vehicles);
  const itemRoom = slotsLeft; // No observed total inventory ceiling; the delivery cap remains separate.
  const problems = [];
  if (template === undefined) problems.push("This save has no vehicle outside a garage to copy the no-garage settings from. Take any car out of a garage in game, save, and try again.");
  if (!garages.length) problems.push("This save has no owned garage the generator can work through.");
  if (!slotsLeft) problems.push(`This save already has ${vehicles} vehicles. The phone only lists ${VEHICLE_LIMIT}.`);
  const land = landPresets();
  // an aircraft needs a spare land-vehicle inventory id to borrow
  const usedIds = new Set(s.carRows().map(k => String(u32(s.col(T1, C.id2)[k]))));
  const masks = landPresets().filter(p => !usedIds.has(String(p.inventoryType)));
  const air = aircraftPresets().map(p=>({...p,blocked:masks.length?null:"No spare land-vehicle identity is available for this vehicle."}));
  return { vehicles, slotsLeft, itemRoom, maxAdd: Math.min(slotsLeft, itemRoom), owned, problems,
    choices: land.concat(air) };
}

// Adds the named presets with no garage. Returns { bytes, added, skipped }. Never returns a save that failed checks.
export function addStreetVehicles(G, bytes, lib, names, plates) {
  const p = plan(G, bytes, lib);
  if (p.problems.length) throw new Error(p.problems.join(" "));
  const wanted = [...new Set(names)];
  if (wanted.length > p.maxAdd) throw new Error(`Only ${p.maxAdd} more vehicle(s) fit in this save.`);
  const baseline = new Set(G.open(bytes, lib).validate());
  const empty=new Set(G.open(bytes,lib).garages().filter(g=>!g.car).map(g=>String(g.hash)));
  const garage=deriveProfiles(G,bytes).find(g=>empty.has(String(g)));
  if(!garage)throw new Error("The generator needs one empty owned garage slot to work through.");
  let src = bytes; const added = [], skipped = [], nicknames = {};
  const nickWords = Object.keys(NICK_SECOND); let nickUsed = 0;
  const prev = globalThis.ALLOW_OCCUPIED; globalThis.ALLOW_OCCUPIED = true;
  try {
    for (const name of wanted) {
      const preset = deliveryPresets.find(v => v.name === name);
      const isAir = aircraftPresets().some(x => x.name === name);
      const info = preset && (landPresets().find(x => x.name === name) || aircraftPresets().find(x => x.name === name));
      if (!info) { skipped.push(name + " (not a supported vehicle)"); continue; }

      try {
        const n0 = G.open(src, lib).tableLen(T0);
        const r = mintNativeVehicle(src, { engine: G, preset, allowGarageTrial: true, garageId: "0x" + garage.toString(16).toUpperCase().padStart(8,"0") });
        const v = G.open(r.bytes, lib);
        const proto = Object.getPrototypeOf(v.col(T1, C.garage)[0]); const mk = s => { const o = Object.create(proto); o.r = String(s); return o; };
        const newId = BigInt(parseInt(r.report.vehicleId, 16));
        const k = v.col(T1, C.carId).findIndex(x => u32(x) === newId);
        const ref = v.carRows().find(j => { const d = v.describeRow(j); return d.garage === "0" && d.hasData && u32(v.col(T1, C.carId)[j]) !== newId; });
        if (k < 0 || ref === undefined) throw new Error("could not place it");
        v.col(T1, C.garage)[k] = mk(0); v.col(T1, C.owner2)[k] = mk(0); v.col(T1, C.flag)[k] = mk("true");
        v.col(T1, C.parent)[k] = mk(v.col(T1, C.parent)[ref].r);
        if (isAir) {
          // borrow a free land vehicle's inventory id so the phone lists it, and label it so it reads as an aircraft
          const used = new Set(v.carRows().map(j => String(u32(v.col(T1, C.id2)[j]))));
          const mask = landPresets().find(x => !used.has(String(x.inventoryType)));
          if (!mask) throw new Error("no spare vehicle id left to borrow");
          v.col(T1, C.id2)[k] = mk(BigInt.asIntN(32, BigInt(mask.inventoryType)));
          const label=NATIVE_NAMES[name];
          if(label){
            v.col(T1,C.nick1)[k]=mk(BigInt.asIntN(32,BigInt(label)));
            v.col(T1,C.nick2)[k]=mk(BigInt.asIntN(32,BigInt(BLANK_NAME)));
            nicknames[name]=name;
          }else{
            const word=nickWords[nickUsed++ % nickWords.length];
            v.col(T1,C.nick1)[k]=mk(BigInt.asIntN(32,BigInt(NICK_FIRST.Flying)));
            v.col(T1,C.nick2)[k]=mk(BigInt.asIntN(32,BigInt(NICK_SECOND[word])));
            nicknames[name]="Flying "+word;
          }
        }
        // drop the temporary garage records the generator adds
        // start it with a full tank: the game hands unspawned vehicles whatever fuel it likes
        try { const ne = v.cars[v.cars.length - 1];
          if (ne) { setFuelFull(ne, mk); setPlate(ne, (plates && plates[name]) || SIGNATURE_PLATE, mk); }
        } catch (err) { /* fuel and plates are niceties */ }
        const removed = new Map(TABLES.map(t => [t, new Set()])), gone = new Set();
        for (let j = n0; j < v.tableLen(T0); j++) { removed.get(T0).add(j); gone.add(String(B(v.col(T0, C.id1)[j]))); }
        v.dropRows(removed, gone);
        if (preset.modRows) {
          const rowId = B(v.col(T1,C.id1)[k]), used = v.allIds();
          let parent = v.reg.findIndex(x=>B(x)===rowId);
          if(parent<0){v.reg.push(mk(rowId));parent=v.reg.length-1;}
          let next=8600000666900000000n;
          for(const part of preset.modRows){
            while(used.has(next))next++;
            if(next>8600000666999999999n)throw new Error('Twist It instance-ID namespace is full');
            const id=next++;used.add(id);
            v.appendRow(T0,{[C.id1]:mk(id),[C.parent]:mk(parent),[C.id2]:mk(BigInt.asIntN(32,BigInt(part.item))),[C.id3]:mk(BigInt.asIntN(32,BigInt(part.slot))),"$0xe3fead7a":mk(1),[C.flag]:mk(part.selected)});
          }
        }
        src = v.toBytes(); added.push(name); p.owned.add(info.model);
      } catch (e) { skipped.push(name + " (" + e.message.slice(0, 80) + ")"); }
    }
  } finally { globalThis.ALLOW_OCCUPIED = prev; }
  const after = G.open(src, lib), newProblems = after.validate().filter(x => !baseline.has(x));
  if (newProblems.length) throw new Error("Safety check failed, nothing changed: " + newProblems.join(", "));
  if (after.carRows().length > VEHICLE_LIMIT) throw new Error("Safety check failed: over the vehicle limit.");
  return { bytes: src, added, skipped, nicknames };
}


function plateOf(entry){
 const b=blobBytes(entry),dv=new DataView(b.buffer,b.byteOffset,b.byteLength);
 for(let p=26;p+12<=b.length;){const kind=dv.getUint32(p,true),size=dv.getUint32(p+4,true);if(kind===0xffffffff)break;if(p+12+size>b.length)return null;if(kind===7&&size===8)return new TextDecoder().decode(b.subarray(p+12,p+20));p+=12+size;}return null;
}
export function readPlates(G,bytes,lib){const v=G.open(bytes,lib);return v.carRows().map(k=>{const d=v.describeRow(k),e=d.hasData?v.entryFor(d.carId):null;return {row:k,carId:String(d.carId),name:d.name,garage:d.garage,plate:e?plateOf(e):null};});}
export function changePlate(G,bytes,lib,carId,plate){const v=G.open(bytes,lib),row=v.carRows().find(k=>String(v.describeRow(k).carId)===String(carId));if(row===undefined)throw new Error("That car is not in this save");const d=v.describeRow(row),e=d.hasData?v.entryFor(d.carId):null;if(!e)throw new Error("That car has no stored look to keep, so its plate cannot be changed");const proto=Object.getPrototypeOf(v.col(T1,C.garage)[0]),mk=n=>{const o=Object.create(proto);o.r=String(n);return o;};if(!setPlate(e,plate,mk))throw new Error("Could not write the plate on that car");return {bytes:v.toBytes(),name:d.name,plate:normalisePlate(plate)};}
export { changePlate as setPlate };
