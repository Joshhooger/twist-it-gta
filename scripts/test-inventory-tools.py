"""Tool grants: real reference reads, memory-copy removal, exact preservation and optional native parity."""
from pathlib import Path
import sys, json, zipfile, hashlib, subprocess
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/'app'))
import inventory_tools as T, weapons as w, gta6_money as m
from clothing import _walk
from save_blocks import records,block

fixture=Path(sys.argv[1]);digest=hashlib.sha256(fixture.read_bytes()).hexdigest()
with zipfile.ZipFile(fixture) as z:
    member=next(n for n in z.namelist() if n.endswith('/SARC0000'));data=z.read(member)
assert all(t['owned'] for c in T.read(data)['characters'] for t in c['tools'])
def stripped(data,remove_container=False):
    save=m.Save(data);specs={n for t in T.TOOLS.values() for n in t['equivalentSpecs']}
    for ci,inv in save.inventories.items():
        if ci not in (0,1):continue
        raw=inv.raw;rs,order,reg=_walk(raw);gone={r['data'][w.ID] for r in rs if r['data'][w.SPEC]&0xffffffff in specs or remove_container and w.ident(r)==w.CONTAINER}
        while True:
            new=gone|{r['data'][w.ID] for r in rs if reg[r['data'][w.PARENT]] in gone}
            if new==gone:break
            gone=new
        mapping={}
        for ti,table in enumerate(w.TABLES,1):
            if table not in raw:continue
            ids=w.optional(raw[table][w.ID])
            if not ids:mapping[ti]={};continue
            keep=[i for i,n in enumerate(ids) if n not in gone]
            mapping[ti]={old:new for new,old in enumerate(keep)}
            for col in raw[table].values():arr=w.arr(col);arr[:]=[arr[i] for i in keep]
        w.arr(raw[w.INDEX])[:]=[(mapping[n&15][n>>4]<<4)|(n&15) for n in order if n>>4 in mapping[n&15]]
        _walk(raw)
    return save.to_bytes()

base=stripped(data);keys=list(T.TOOLS);empty=T.read(base);assert not any(t['owned'] for c in empty['characters'] for t in c['tools'])
single,rep=T.give(base,'jason',['flashlight']);read=T.read(single)
assert read['characters'][1]['tools'][3]['owned'] and not any(t['owned'] for t in read['characters'][0]['tools'])
before=m.Save(base);after=m.Save(single);assert before.inventories[0].raw==after.inventories[0].raw
def check_unchanged(before,after):
    code=before.records[before.block_no][0]
    for rec in records(base):
        if rec[0]!=code:assert block(base,rec[0])==block(after.to_bytes(),rec[0])
check_unchanged(before,after)
full,rep=T.give(base,'both',keys);assert len(rep['added'])==26 and not rep['unlockFlagsChanged']
assert all(t['owned'] for c in T.read(full)['characters'] for t in c['tools'])
ids=[]
for ci,inv in m.Save(full).inventories.items():
    if ci in (0,1):_walk(inv.raw)
    ids.extend(r['data'][w.ID] for r in w.rows(inv.raw))
new=set(ids)-w._all_ids([v.raw for v in before.inventories.values()]);assert len(new)==30
assert all(str(n).startswith('86000006669') for n in new);assert len(new)==len(set(new))
check_unchanged(before,m.Save(full))
for character,keys0,blob,fragment in [('both',keys,full,'already'),('bad',['flashlight'],base,'Choose'),('jason',['bad'],base,'known'),('lucia',['metal_detector'],stripped(data,True),'container')]:
    try:T.give(blob,character,keys0);raise AssertionError('Invalid/no-op grant accepted')
    except ValueError as e:assert fragment.lower() in str(e).lower(),str(e)
partial,rep=T.give(single,'both',keys);assert len(rep['added'])==25 and len(rep['alreadyOwned'])==1
# unlock values: a tool whose flag is 0 gets the game's own value; other flags and blocks stay
import tool_flags as F
from save_blocks import replace as _rep
def setflag(blob,spec,value):
    ch={}
    for code in F.BLOCKS:
        o=json.loads(block(blob,code));hit=0
        for t in F.tables(o):
            ids=w.arr(t['$0xc17a88eb']);vals=w.arr(t['$0xd681b464'])
            for i,x in enumerate(ids):
                if F._number(x)&0xffffffff==spec:vals[i]=value;hit+=1
        if hit:ch[code]=w.dumps(o)
    assert ch,'flag not present';return _rep(blob,ch)
def flag(blob,spec):
    return [v for code in F.BLOCKS for t in F.tables(json.loads(block(blob,code))) for x,v in zip(w.arr(t['$0xc17a88eb']),w.arr(t['$0xd681b464'])) if F._number(x)&0xffffffff==spec]
off=setflag(setflag(base,0xee916660,0),0xb1a3c751,0)
got,rep=T.give(off,'jason',['snap_gun','slim_jim','police_scanner'])
assert set(flag(got,0xee916660))=={6} and set(flag(got,0xb1a3c751))=={6} and rep['unlockFlagsSet']==['Slim jim','Snap gun'],rep
assert flag(got,0xcbbc1170)==flag(off,0xcbbc1170) and flag(got,0x80718941)==flag(off,0x80718941)
assert block(got,0x6df5d2cf)==block(setflag(base,0xb1a3c751,0),0x6df5d2cf)
build=ROOT/'build';build.mkdir(exist_ok=True);rawfile=build/'inventory-tools-stripped.jsav';rawfile.write_bytes(base)
testzip=build/'inventory-tools-stripped.zip'
with zipfile.ZipFile(fixture) as src,zipfile.ZipFile(testzip,'w',zipfile.ZIP_DEFLATED) as dst:
    for info in src.infolist():dst.writestr(info,base if info.filename==member else src.read(info))
(build/'inventory-tools-fixture.json').write_text(json.dumps({'zip':str(testzip),'raw':str(rawfile),'member':member}))
report={'referenceToolsPresentForBothCharacters':True,'singleGrantKeepsOtherCharacter':True,'flashlightChildPartsIncluded':True,'bulkAdds26Tools30Rows':True,'unlockValueSetWhenOff':True,'missingOnly':True,'originalRowsAndOtherBlocksPreserved':True,'uniqueMarkedIds':True,'alreadyOwnedRefused':True,'missingContainerRefused':True,'acquiredAndUnlockFlagsUnchanged':True,'networkJobs':0}
if len(sys.argv)>2:
    core=Path(sys.argv[2]);out=build/'inventory-tools-native.zip'
    q={'op':'inventory_tools_give','input':str(testzip),'member':member,'output':str(out),'character':'both','tool_keys':keys,'acknowledged':True}
    p=subprocess.run([str(core)],input=json.dumps(q),text=True,encoding='utf-8',capture_output=True);result=json.loads(p.stdout);assert result['ok'],result
    with zipfile.ZipFile(out) as z:assert z.read(member)==full
    report['nativeByteParity']=True
assert hashlib.sha256(fixture.read_bytes()).hexdigest()==digest
report['originalUnchanged']=True;(build/'inventory-tools-report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
