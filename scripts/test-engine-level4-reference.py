"""Read game-written Schutzen upgrades and test guarded engine replacement on memory-only copies."""
from pathlib import Path
import sys, json, zipfile, hashlib, struct, zlib
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'app'))
import car_care as c, weapons as w, vehicle_extras as vx, gta6_money as m
from save_blocks import replace, records, block

fixture=Path(sys.argv[1]);digest=hashlib.sha256(fixture.read_bytes()).hexdigest()
with zipfile.ZipFile(fixture) as z:
    member=next(n for n in z.namelist() if n.endswith('/SARC0000'));data=z.read(member)
car=next(v for v in c.read(data)['vehicles'] if v['token']=='schutzen')
save=m.Save(data);inv=c._inv(save);rows,_,reg=c._walk(inv)
vid=w.arr(inv[c.VEH][w.ID])[car['row']];key=w.arr(inv[c.VEH][c.SAVEKEY])[car['row']]&0xffffffff
_,_,entries=vx._records(data);_,game_blob,words=vx._entry(entries,key)
for kind,u in c.UPGRADES.items():
    slot=c.J('slotid_vmod_schutzen_base_'+u['slot'])
    children=[r['data'] for r in rows if reg[r['data'][w.PARENT]]==vid and r['data'][w.CAT]&0xffffffff==slot]
    assert len(children)==1 and children[0][w.SPEC]&0xffffffff==u['item']
    assert children[0][c.QTY]==1 and children[0][c.FLAG] is False
    assert words.count(u['word'])==1 and car['upgrades'][kind]['installed']
    assert car['upgrades'][kind]['experimental']==(kind=='engine')

low_item,low_word=next(iter(c.ENGINE_WORDS.items()));high=c.UPGRADES['engine'];slot=c.J('slotid_vmod_schutzen_base_engine')
def variant(item,duplicate=False):
    save=m.Save(data);inv=c._inv(save);rows,_,reg=c._walk(inv)
    engine=next(r for r in rows if reg[r['data'][w.PARENT]]==vid and r['data'][w.CAT]&0xffffffff==slot)
    col=w.arr(inv[w.TABLES[engine['table']-1]][w.SPEC]);col[engine['position']]=c._store(col,item)
    if duplicate:c._insert_child(inv,vid,c.MAIN,{w.SPEC:low_item,w.CAT:slot,c.QTY:1,c.FLAG:False},w._all_ids(save.block[m.K_ROOT][m.K_PARENT][m.K_INVENTORIES]))
    inv_data=save.to_bytes();_,obj,entries=vx._records(inv_data);rec,blob,words=vx._entry(entries,key)
    new=bytearray(blob)
    for i,n in enumerate(words):
        if n==high['word']:struct.pack_into('<I',new,42+4*i,low_word)
    w.arr(rec['$0x08ccb621'])[:]=list(new);rec['$0x5405a4f4']=zlib.crc32(new)&0xffffffff
    return replace(inv_data,{vx.BLOCK:w.dumps(obj)})

low=variant(low_item);before=c._inv(m.Save(low));before_serials=dict(zip(w.arr(before[c.VEH][w.ID]),w.arr(before[c.VEH][c.SERIAL])))
changed,report=c.add_upgrade(low,car['row'],car['modelId'],'engine')
after=c._inv(m.Save(changed));row=report['row'];assert w.arr(after[c.VEH][w.ID])[row]==vid
rows,_,reg=c._walk(after);engines=[r for r in rows if reg[r['data'][w.PARENT]]==vid and r['data'][w.CAT]&0xffffffff==slot]
assert len(engines)==1 and engines[0]['data'][w.SPEC]&0xffffffff==high['item']
_,_,entries=vx._records(changed);_,blob,words=vx._entry(entries,key)
assert words.count(high['word'])==1 and low_word not in words and blob[-12:]==game_blob[-12:]
assert report['experimental'] is True
for ident,serial in zip(w.arr(after[c.VEH][w.ID]),w.arr(after[c.VEH][c.SERIAL])):
    assert (serial!=before_serials[ident]) if ident==vid else (serial==before_serials[ident])
for entry in records(low):
    if entry[0] not in {c._inv_block(low),vx.BLOCK,c.TRACKING}:assert block(low,entry[0])==block(changed,entry[0])
for test,fragment in [(variant(0x12345678),'not mapped'),(variant(low_item,True),'Multiple engine')]:
    try:c.add_upgrade(test,car['row'],car['modelId'],'engine');raise AssertionError('Unsafe engine accepted')
    except ValueError as e:assert fragment in str(e),str(e)
assert hashlib.sha256(fixture.read_bytes()).hexdigest()==digest
result={'gameWrittenSchutzenFourUpgradesMatched':True,'knownLowerEngineReplaced':True,'oldEngineWordRemoved':True,'singleLevel4RowAndWord':True,'otherVehicleSerialsUnchanged':True,'footerPreserved':True,'unrelatedBlocksPreserved':True,'unknownEngineRefused':True,'duplicateEngineSlotRefused':True,'engineExperimentalExplicit':True,'originalUnchanged':True,'serviceJobs':0,'syntheticReplacementNotGameplayTest':True}
(ROOT/'build/engine-level4-reference-report.json').write_text(json.dumps(result,indent=2))
print(json.dumps(result,indent=2))
