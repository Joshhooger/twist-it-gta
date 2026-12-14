"""Import factual names from Skiller's typed TSV; never infer grant recipes.

Usage: python scripts/import-skiller-map.py /path/to/Hashmap-updated.txt
The input stays outside the repository. Decimal mission indexes and 64-bit IDs
are not mixed into the verified JOAAT32 table.
"""
import csv,hashlib,io,json,re,sys
from collections import Counter
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];APP=ROOT/'app'
sys.path.insert(0,str(APP))
from hash_names import _joaat

def build(raw,existing):
    names={k:list(v) for k,v in existing['names'].items()};collisions=dict(existing['collisions'])
    recipes={};missions={};types=Counter();verified=set();excluded=0;extra=0
    for row in csv.DictReader(io.StringIO(raw.decode('utf-8-sig')),delimiter='\t'):
        ident,kind,name=row['ID'],row['Type'],row['Name']
        if kind=='MissionIndex' and ident.isdecimal():
            missions[ident]=name;continue
        if not re.fullmatch(r'0x[0-9a-fA-F]{8}',ident):continue
        value=int(ident,16);key=str(value)
        if value not in (_joaat(name),_joaat(name.lower())):excluded+=1;continue
        verified.add(key);types[kind]+=1
        if key in collisions:
            r=collisions[key]
            if name not in r['names']:r={**r,'names':r['names']+[name]};collisions[key]=r
        else:
            bucket=names.setdefault(key,[])
            if name not in bucket:bucket.append(name);extra+=1
        if kind=='JOAAT32.VehicleRecipe':recipes.setdefault(key,[]).append(name)
    # Preserve existing namespace decisions. Newly discovered collisions stay
    # unresolved; no new generic interpretation or arbitrary winner is chosen.
    for key,bucket in list(names.items()):
        if len(bucket)>1:collisions[key]={'names':bucket,'resolution':'unresolved'};del names[key]
    digest=hashlib.sha256(raw).hexdigest()
    result={'schema':1,'source':'Skiller Hashmap-updated.txt, December 14, 2026; factual ID/name references; no licence supplied',
      'crosscheckSha256':digest,'policy':existing['policy'],'names':dict(sorted(names.items(),key=lambda x:int(x[0]))),'collisions':collisions}
    refs={'schema':1,'sourceSha256':digest,'policy':'Names only. No parts, compatibility, unlocks or construction records inferred.',
      'recipes':dict(sorted(recipes.items(),key=lambda x:int(x[0]))),'missionIndexes':missions}
    report={'sourceVerified32':len(verified),'excludedNonJoaat32Rows':excluded,'addedNames':extra,'runtimeNamedIds':len(names)+len(collisions),'unambiguousIds':len(names),'collisionIds':len(collisions),'vehicleRecipeReferences':len(recipes),'missionIndexes':len(missions),'verifiedTypes':dict(types)}
    return result,refs,report

if __name__=='__main__':
    result,refs,report=build(Path(sys.argv[1]).read_bytes(),json.loads((APP/'verified-hash-names.json').read_text(encoding='utf-8')))
    (APP/'verified-hash-names.json').write_text(json.dumps(result,separators=(',',':')),encoding='utf-8')
    (APP/'cars/skiller-recipe-references.json').write_text(json.dumps(refs,separators=(',',':')),encoding='utf-8')
    out=ROOT/'docs/skiller-2026-12-14-import.json';out.parent.mkdir(exist_ok=True);out.write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(report,indent=2))
