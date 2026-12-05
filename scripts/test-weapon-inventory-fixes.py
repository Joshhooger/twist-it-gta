"""Run against a local decrypted ZIP copy; never writes the fixture or uses a service."""
import sys, json, zipfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'app'))
import weapon_inventory_fixes as fixes
import weapons as w
import ammo
from provenance import is_twist_id
from save_blocks import block,replace,records

def unchanged_blocks(a,b,allowed):
    aa={r[0]:a[r[3]:r[3]+r[4]] for r in records(a)}
    bb={r[0]:b[r[3]:r[3]+r[4]] for r in records(b)}
    assert all(bb[k]==v for k,v in aa.items() if k not in allowed)

def check(data):
    out,added=fixes.add_missing_ammo(data,[1]);obj,invs=fixes.inventory(data);_,after=fixes.inventory(out)
    assert invs[0]==after[0] and invs[2:]==after[2:]
    old={r['data'][w.ID] for inv in invs for r in w.rows(inv)}
    for row in w.rows(after[1]):
        if row['data'][w.ID] not in old:assert is_twist_id(row['data'][w.ID])
    unchanged_blocks(data,out,{fixes.INV})
    again,extra=fixes.add_missing_ammo(out,[1]);assert again==out and extra==[]
    assert {r['type'] for r in ammo.read(out)['ammo'] if r['inv']==1}>=set(fixes.ORDINARY)
    fixed,rep=fixes.repair_variants(data);again,rep2=fixes.repair_variants(fixed)
    assert again==fixed and rep2['variantsFixed']==0
    unchanged_blocks(data,fixed,{r[0] for r in records(data) if b'"$0xc17a88eb"' in data[r[3]:r[3]+r[4]]})
    # Malformed packed arrays must fail before a result is returned.
    for r in records(data):
        raw=block(data,r[0])
        if b'"$0xc17a88eb"' not in raw:continue
        doc=json.loads(raw);p=doc['$0x7a47cb05']['$0x%08x'%r[0]]
        ids=fixes.typed(p['$0xc17a88eb'],'int_array')
        if len(ids)<2:continue
        ids[1]=ids[0]
        try:fixes.repair_variants(replace(data,{r[0]:w.dumps(doc)}))
        except ValueError:pass
        else:raise AssertionError('Duplicate unlock IDs accepted')
        break
    # Force one known owned/listed variant to 128: repair must preserve that high bit.
    known={int(k,16) for k in json.loads((Path(fixes.__file__).parent/'variant-kit-ids.json').read_text())['nonBaseVariantKits']}
    owned={row['data'][w.SPEC]&0xffffffff for inv in invs[:2] for row in w.rows(inv)}&known
    highbit=False
    for r in records(data):
        raw=block(data,r[0])
        if b'"$0xc17a88eb"' not in raw:continue
        doc=json.loads(raw);p=doc['$0x7a47cb05']['$0x%08x'%r[0]];ids=fixes.typed(p['$0xc17a88eb'],'int_array');states=fixes.typed(p['$0xd681b464'],'char_array')
        for i,k in enumerate(ids):
            if k&0xffffffff not in owned:continue
            states[i]=128;forced=replace(data,{r[0]:w.dumps(doc)});repaired,report=fixes.repair_variants(forced)
            assert json.loads(block(repaired,r[0]))['$0x7a47cb05']['$0x%08x'%r[0]]['$0xd681b464']['$data'][i]==143
            highbit=True;break
        if highbit:break
    return len(added),rep['variantsFixed'],highbit

total=added=variants=high=0
with zipfile.ZipFile(sys.argv[1]) as z:
    for info in z.infolist():
        if info.is_dir():continue
        data=z.read(info)
        if data[:4]!=b'JSAV':continue
        a,v,h=check(data);total+=1;added+=a;variants+=v;high+=h
assert total
print(json.dumps({'slotsTested':total,'missingAmmoRowsAdded':added,'ownedVariantsRepaired':variants,'highBitPreservationCases':high,'idempotence':True,'unselectedInventoryAndUnrelatedBlocksUnchanged':True,'duplicateIdsRefused':True,'serviceJobs':0}))
