"""Rebuild verified reference facts from a supplied 32-bit name cross-check.
Usage: python scripts/import-hash-names.py crosscheck.json
No saves are read or edited. Compatibility tables are never regenerated here.
"""
import hashlib, json, sys
from pathlib import Path
APP=Path(__file__).resolve().parents[1]/'app'
sys.path.insert(0,str(APP))
from hash_names import _joaat

def build(raw):
    source=json.loads(raw);names={};collisions={}
    for group in ('newNamesForOurIds','originalTokensForOurLabels'):
        for ident,row in source[group].items():
            value=int(ident,16)
            if not 0<=value<=0xffffffff:raise ValueError('Expected a 32-bit reference ID')
            valid=[]
            for item in row['names']:
                token=item['token']
                if value not in (_joaat(token),_joaat(token.lower())):raise ValueError('Hash does not match '+token)
                if token not in valid:valid.append(token)
            names[str(value)]=valid
    for ident,row in source['disagreements'].items():
        value=int(ident,16)
        if not 0<=value<=0xffffffff:raise ValueError('Expected a 32-bit reference ID')
        valid=[x['token'] for x in row['skiller'] if value in (_joaat(x['token']),_joaat(x['token'].lower()))]
        if row['kind']=='joaat-collision-both-valid':
            collisions[str(value)]={'names':valid,'resolution':row.get('resolution','unresolved')}
            names.pop(str(value),None)
        elif row['kind']=='ours-not-a-joaat-name':names[str(value)]=valid
    return {'schema':1,'source':'Skiller Hashmap.txt, supplied December 11, 2026; verified 32-bit reference facts only',
            'crosscheckSha256':hashlib.sha256(raw).hexdigest(),
            'policy':'Preserve existing English labels. No compatibility, grant, unlock or write recipes inferred. Collision decisions require an explicit namespace context. 64-bit names excluded.',
            'names':names,'collisions':collisions}

if __name__=='__main__':
    result=build(Path(sys.argv[1]).read_bytes())
    (APP/'verified-hash-names.json').write_text(json.dumps(result,separators=(',',':')),encoding='utf-8')
    print('Imported',len(result['names']),'unambiguous IDs and',len(result['collisions']),'collision records')
