"""Check a decrypted GTA VI save package and explain likely problems in plain words.

    report = diagnose(path_or_bytes, "can't withdraw money and Jason has no guns")
    print(report["text"])

Read-only: nothing is changed. Works on a decrypted ZIP (GarlicSaves / Twist It), a single
SARC000x, or memory.dat. Each check is independent, so one broken save doesn't hide the rest.
"""
import io
import json
import os
import re
import struct
import sys
import zipfile
from datetime import datetime, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import gta6_money as money  # noqa: E402

try:
    import gta6_weapons as weapons  # repo name
except ImportError:  # Twist It GTA ships it as weapons.py
    import weapons  # noqa: F401

NAMES = {0: "Lucia", 1: "Jason"}
VEHICLES = "$0x6ebbccb1"
OWNER = "$0xfb1eff6a"
PERSONAL = {120274932: "Jason", -799506017: "Lucia", 3495461279: "Lucia"}
LOW_ROOM = 60   # free item slots below this: cars/guns will mostly be refused

TOPICS = {
    "bank": r"withdraw|transfer|family|frozen|stuck|can'?t spend|cant spend|bank|money|atm|balance",
    "room": r"car|vehicle|room|space|limit|full|can'?t add|cant add|deliver|scooter",
    "guns": r"gun|weapon|jason|lucia|variant|gold|locker|ammo",
    "cash": r"cash|wallet|pocket",
    "stats": r"skill|stat|stamina|strength|cardio|focus|meter",
    "load": r"continue|load|slot|autosave|old save|didn'?t change|nothing changed|no change",
    "health": r"health|armou?r",
    "crash": r"crash|freez|froze|won'?t load|wont load|doesn'?t load|corrupt|black screen|loading screen|stuck loading|error|ce-?\d{4,}|kicked|closes|restart",
}
# a crash/corruption complaint makes every structural problem relevant
TOPIC_ALSO = {"crash": {"load", "room", "guns", "bank", "integrity"}}


def _sfo(b):
    try:
        magic, ver, kt, dt, n = struct.unpack_from("<4sIIII", b, 0)
        out = {}
        for i in range(n):
            ko, fmt, ln, mx, do = struct.unpack_from("<HHIII", b, 20 + 16 * i)
            k = b[kt + ko:b.index(b"\0", kt + ko)].decode()
            v = b[dt + do:dt + do + ln]
            out[k] = v.rstrip(b"\0").decode("utf-8", "ignore") if fmt in (0x204, 0x004) else v
        return out
    except Exception:
        return {}


def _saved_time(sfo):
    raw = sfo.get("PARAMS")
    if not isinstance(raw, (bytes, bytearray)):
        return None
    for o in range(0, len(raw) - 3):
        v = struct.unpack_from("<I", raw, o)[0]
        if 1_700_000_000 < v < 2_100_000_000:
            return datetime.fromtimestamp(v, timezone.utc)
    return None


def _members(data):
    if data[:2] == b"PK":
        z = zipfile.ZipFile(io.BytesIO(data))
        return [(i.filename, z.read(i)) for i in z.infolist() if not i.is_dir()]
    return [("save", data)]


def _inventories(data):
    for (_, _, _, off, size) in weapons._blocks(data):
        raw = data[off:off + size]
        if b'"$0xd3f59a5e"' in raw:
            try:
                return json.loads(raw)["$0x7a47cb05"]["$0xd3f59a5e"]["$0x789bdd41"]
            except (KeyError, TypeError, ValueError):
                continue
    return None


def _guns(data):
    named = set()
    try:
        named = {int(k, 16) for k in weapons.load_unlocks()["named_variants"]}
    except Exception:
        pass
    invs = _inventories(data)
    out = {}
    if not invs:
        return out
    for ci in (0, 1):
        if ci >= len(invs):
            continue
        inv = invs[ci]
        info = {"ok": True}
        try:
            rs = weapons.check(inv)
        except Exception as e:  # index already broken: the editor refuses these
            out[NAMES[ci]] = {"ok": False, "error": str(e)}
            continue
        roots = [r for r in rs if r["table"] == 3]
        info["weapons"] = len(roots)
        info["variants"] = sum(1 for r in rs if r["table"] == 1 and (r["data"][weapons.SPEC] & 0xffffffff) in named)
        info["roster"] = len(weapons.arr(inv.get("$0x62edb0ef")) or [])
        want = 0xc0000002 if ci == 0 else 0xc0000003
        other = 0xc0000003 if ci == 0 else 0xc0000002
        info["wrong_tag"] = sum(1 for r in roots if (r["data"].get("$0x37cd3fc1", 0) & 0xffffffff) == other)
        info["tag_ok"] = (inv.get("$0x3e226822", 0) & 0xffffffff) == want
        out[NAMES[ci]] = info
    return out


def _vehicles(save):
    inv = save.inventories.get(0)
    if inv is None:
        return {}
    tbl = inv.raw.get(VEHICLES)
    if not isinstance(tbl, dict):
        return {}
    owners = money._arr(tbl.get(OWNER)) or []
    count = len(money._arr(next(iter(tbl.values()))) or [])
    personal = []
    for v in owners:
        x = v if isinstance(v, int) else 0
        if x in PERSONAL:
            personal.append(PERSONAL[x])
    return {"count": count, "personal": personal}


def _integrity(data, s, r):
    """Structural problems that can crash the game or make a load fail."""
    f = r["facts"]
    invs = _inventories(data)
    seen, dup, shared = set(), 0, 0
    for ci, inv in enumerate(invs or []):
        try:
            rows = weapons.check(inv)
        except Exception:
            rows = []          # a damaged index is reported by the guns check
        mine = set()
        for row in rows:
            v = row["data"].get(weapons.ID)
            if v in mine: dup += 1
            elif v in seen and isinstance(v, int) and v >= 8_600_000_000_000_000_000: shared += 1
            mine.add(v)
        seen |= mine
        try:
            ros = weapons.arr(inv.get("$0x62edb0ef")) or []
        except ValueError:
            ros = []
        vals = [int(x["$data"], 16) if isinstance(x, dict) else x & 0xffffffff for x in ros]
        if len(vals) != len(set(vals)):
            r["problems"].append(("integrity", f"{NAMES.get(ci, ci)}'s weapon roster has duplicate entries."))
    if dup:
        r["problems"].append(("integrity", f"{dup} item IDs are used twice inside one character. A bad edit did this; the game may crash or drop items. Start again from an unedited backup."))
    if shared:
        r["problems"].append(("guns", f"{shared:,} of Jason's added items reuse Lucia's item IDs (a bug in editor versions before 2026-11-25). That is the likely reason added guns work for Lucia but not Jason. Fix: run All guns again in the current editor; it gives them their own IDs (not yet confirmed in game)."))
    # who edited it (fingerprints)
    marks = []
    inv0 = s.inventory(0)
    if f.get("old_stacks", 0) > 3:
        marks.append("an older money editor (many $85k stacks)")
    if any(inv0.id3[p] == money.ID3_BIG_STACK for p in range(len(inv0.value))):
        marks.append("a $999M-style bank ($1.5M items: this or another editor)")
    ours = sum(1 for v in seen if isinstance(v, int) and v >= 8_600_000_000_000_000_000)
    if ours:
        marks.append(f"this editor's guns or bank ({ours:,} items with its IDs)")
    if marks:
        r["notes"].append(("edited", "Signs of editing: " + "; ".join(marks) + "."))


def _stats(data):
    """Headline statistics, if the stats block reads cleanly. Never fatal to a check."""
    try:
        import stats_named
        rows = stats_named.read(data)
    except Exception:
        return {}
    named = [r for r in rows if r.get("on_screen")]
    out = {}
    for want in ("Standout Vehicles Found", "Unique Weapon Variants Found", "Gym Exercises Completed"):
        hit = [r for r in named if r["label"] == want and r["who"] == "Total"]
        if hit:
            out[want] = hit[0]["value"]
    return {"total": len(rows), "named": len(named), "headline": out}

def check_save(name, data):
    r = {"name": name, "problems": [], "notes": [], "facts": {}}
    try:
        money._check_header(data)
        s = money.Save(data)
    except Exception as e:
        r["problems"].append(("load", f"The save doesn't open cleanly: {e}. Editing it is unsafe; get a fresh decrypted copy."))
        return r
    f = r["facts"]
    inv = s.inventory(0)
    f["bank"] = inv.bank
    f["items"] = inv.items_used
    f["item_limit"] = money.SAFE_ITEM_LIMIT
    led = money.ledger_balance(data)
    f["ledger"] = led
    try:
        f["withdrawable"] = money.bank_is_withdrawable(inv)
        acct, slots = money._tier_plan(inv)
        f["old_stacks"] = sum(1 for p in range(len(inv.value)) if inv._parent_pos(p) == slots.get(864635288))
    except money.SaveError as e:
        f["withdrawable"] = None
        r["notes"].append(("bank", f"No usable bank account: {e}"))
    f["cash"] = {NAMES[c]: s.inventories[c].cash for c in s.inventories if c in NAMES}
    for c, inv_c in s.inventories.items():
        ok, why = inv_c.check_index()
        if not ok:
            r["problems"].append(("load", f"{NAMES.get(c, c)}'s item index is broken ({why}). Editors refuse this save; it came from a bad edit."))

    if led is not None and led != inv.bank:
        r["problems"].append(("bank", f"The bank shows ${inv.bank:,} but the game only lets ${led:,} be spent: an editor raised the balance without updating the bank history. Fix: run it through Max shared bank (or any bank edit) in the current editor; the money is kept."))
    if f.get("withdrawable") is False:
        r["problems"].append(("bank", f"The bank is in the old layout ({f.get('old_stacks', 0):,} separate $85k stacks). It can be spent in shops, but ATM withdrawals and family-account transfers stay frozen. Fix: run it through Max shared bank in the current editor; it rebuilds the bank and keeps the money."))
    free = money.SAFE_ITEM_LIMIT - inv.items_used
    f["free_items"] = free
    if free < LOW_ROOM:
        cause = " The old bank layout is what's using them up; rebuilding it frees most of them." if f.get("withdrawable") is False else " Lower the bank a little or sell items to free room."
        r["problems"].append(("room", f"Only {max(free, 0)} free item slots out of {money.SAFE_ITEM_LIMIT:,}: the money editor allocation budget is exhausted. This is not a game inventory limit.{cause}"))
    for who, amount in f["cash"].items():
        if not amount:
            r["notes"].append(("cash", f"{who} has no cash in hand, so Max cash can't top it up (pick up any cash in game first)."))

    _integrity(data, s, r)
    guns = _guns(data)
    f["guns"] = guns
    for who, g in guns.items():
        if not g.get("ok"):
            r["problems"].append(("guns", f"{who}'s weapon list is damaged ({g.get('error')}); the editor won't add guns to it."))
            continue
        if not g["tag_ok"]:
            r["problems"].append(("guns", f"{who}'s inventory has the wrong character tag."))
        if g["wrong_tag"] > 2:
            r["problems"].append(("guns", f"{g['wrong_tag']} of {who}'s weapons are tagged as the other character's."))
        if g["weapons"] < 20:
            r["notes"].append(("guns", f"{who} has only {g['weapons']} weapons; All guns would add the rest."))
    if len(guns) == 2:
        a, b = guns.get("Lucia", {}), guns.get("Jason", {})
        if a.get("ok") and b.get("ok") and min(a["weapons"], b["weapons"]) >= 60:
            r["notes"].append(("guns", f"Both characters have their guns in the save (Lucia {a['weapons']} weapons / {a['variants']} variants, Jason {b['weapons']} / {b['variants']}). If one looks empty in game, check the load path, where they're looking (variants only show at a locker under the base gun), and whether that character is in a fixed-loadout mission."))
    f["stats"] = _stats(data)
    veh = _vehicles(s)
    if veh:
        f["vehicles"] = veh["count"]
        if veh["personal"]:
            r["notes"].append(("room", "Personal vehicles: " + ", ".join(veh["personal"]) + " (these can't be replaced from the phone)."))
    return r


def diagnose(src, description=""):
    data = src if isinstance(src, (bytes, bytearray)) else open(src, "rb").read()
    desc = (description or "").lower()
    topics = [t for t, rx in TOPICS.items() if re.search(rx, desc)]
    for t in list(topics):
        topics += [x for x in TOPIC_ALSO.get(t, ()) if x not in topics]
    members = _members(bytes(data))
    meta, saves, other = {}, [], []
    for n, b in members:
        top = n.split("/", 1)[0]
        if n.endswith("sce_sys/param.sfo"):
            meta[top] = _sfo(b)
        elif b[:4] == b"JSAV" and "chives" not in n:
            saves.append((n, b))
        elif b[:4] == b"\x02\x00\x00\x00" and len(b) > 1024 * 1024:
            other.append(n)
    report = {"topics": topics, "saves": [], "package": []}
    if other and not saves:
        report["package"].append(("load", "This package is still encrypted. Decrypt it first (Twist It Finish → Decrypt, or GarlicSaves), then check again."))
    if not saves and not other:
        report["package"].append(("load", "No GTA VI save found in this file."))
    names = [n.split("/")[-1] for n, _ in saves]
    has_mem = any(x == "memory.dat" for x in names)
    has_slot = any(x.startswith("SARC") for x in names)
    if has_slot and not has_mem:
        report["package"].append(("load", "Only slot saves are here, no memory.dat. In game they must use Load Game on that slot; Continue loads the autosave, which this edit didn't touch."))
    if has_mem and not has_slot:
        report["package"].append(("load", "Only the autosave (memory.dat) is here: Continue loads it, Load Game on a slot won't show the edit."))
    for n, b in saves:
        r = check_save(n, b)
        top = n.split("/", 1)[0]
        sfo = meta.get(top, {})
        r["mission"] = sfo.get("SUBTITLE") or sfo.get("TITLE") or ""
        t = _saved_time(sfo)
        r["saved"] = t.isoformat() if t else None
        report["saves"].append(r)
    if "stats" in topics:
        report["package"].append(("stats", "Skills and special meters are marked experimental: that edit isn't working reliably in game yet, so this is a known issue rather than something wrong with their save."))
    report["text"] = _text(report)
    return report


def _text(rep):
    lines = []
    focus = set(rep["topics"])
    all_problems = [(s["name"].split("/")[-1], t, m) for s in rep["saves"] for (t, m) in s["problems"]]
    pkg = rep["package"]
    likely = [x for x in pkg if not focus or x[0] in focus or x[0] == "load"] + [(f"{n}: {m}") for n, t, m in all_problems if not focus or t in focus]
    lines.append("LIKELY CAUSE" + ("S" if len(likely) > 1 else ""))
    if likely:
        for x in likely:
            lines.append("  • " + (x[1] if isinstance(x, tuple) else x))
    elif focus and all_problems:
        lines.append("  • Nothing matches what they described directly; the problems below are the best leads.")
    else:
        lines.append("  • Nothing in the save explains it" + (" (looked at: " + ", ".join(sorted(focus)) + ")" if focus else "") + ". It's probably how or where they're checking in game" + (", or something outside the save (for a crash: game version, a mod tool's own bug, or a damaged upload; re-encrypt and upload again)" if "crash" in focus else "") + ".")
    other = [x for x in pkg if focus and x[0] not in focus and x[0] != "load"] + [(f"{n}: {m}") for n, t, m in all_problems if focus and t not in focus]
    if other:
        lines.append("")
        lines.append("OTHER PROBLEMS FOUND")
        for x in other:
            lines.append("  • " + (x[1] if isinstance(x, tuple) else x))
    lines.append("")
    lines.append("SAVES IN THIS FILE")
    for s in rep["saves"]:
        f = s["facts"]
        name = s["name"].split("/")[-1]
        when = ""
        if s.get("saved"):
            when = " · saved " + datetime.fromisoformat(s["saved"]).strftime("%b %d %H:%M UTC")
        lines.append(f"  {name}" + (f" — {s['mission']}" if s.get("mission") else "") + when)
        if "bank" in f:
            lay = {True: "withdrawable layout", False: "OLD layout (withdrawals frozen)", None: "no bank account"}[f.get("withdrawable")]
            led = "" if f.get("ledger") in (None, f["bank"]) else f" · spendable only ${f['ledger']:,}"
            lines.append(f"    bank ${f['bank']:,} · {lay}{led}")
            lines.append(f"    items {f['items']:,} of {f['item_limit']:,} ({f.get('free_items', 0):,} free)" + (f" · {f['vehicles']} vehicles" if f.get("vehicles") is not None else ""))
            lines.append("    cash " + ", ".join(f"{k} ${v:,}" for k, v in f["cash"].items()))
        for who, g in (f.get("guns") or {}).items():
            if g.get("ok"):
                lines.append(f"    {who}: {g['weapons']} weapons, {g['variants']} named variants, roster {g['roster']}")
        st = f.get("stats") or {}
        if st.get("total"):
            lines.append(f"    stats {st['named']:,} on screen of {st['total']:,} tracked")
            for k, v in st.get("headline", {}).items():
                lines.append(f"      {k}: {v}")
        for t, m in s["notes"]:
            if not focus or t in focus or t == "edited":
                lines.append("    note: " + m)
    return "\n".join(lines)


if __name__ == "__main__":
    p = sys.argv[1]
    print(diagnose(p, " ".join(sys.argv[2:]))["text"])
