"""Checks for app/looks.py. Usage: python test-looks.py <decrypted SARC file or package zip> [slot]"""
import sys,os,zipfile,json
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','app'))
import looks,clothing as c
from save_blocks import block,records
src=sys.argv[1];slot=int(sys.argv[2]) if len(sys.argv)>2 else 6
data=zipfile.ZipFile(src).read('sdimg_SAVEDATASARC%04d/SARC%04d'%(slot,slot)) if src.endswith('.zip') else open(src,'rb').read()
lib=looks._library();ids={e['id'] for e in lib['looks']}
assert len(ids)==len(lib['looks']) and {'vicki','red-hulk'}<=ids
r=looks.read(data);assert len(r['looks'])==len(ids)
def check(after,chosen):
    A=block(after,c.APPEARANCE);B=block(data,c.APPEARANCE)
    assert {'%08x'%x[0] for x in records(data) if block(after,x[0])!=block(data,x[0])}<={'9653b39d','d3f59a5e'}
    for who in ('lucia','jason'):
        a=c._groups(A,c.ACTORS[who]);b=c._groups(B,c.ACTORS[who])
        for i in c.OUTFIT_SLOTS:assert A[a[i]['start']:a[i]['end']]==B[b[i]['start']:b[i]['end']],(who,i)
        same=A[slice(*looks._actor_span(A,c.ACTORS[who]))]==B[slice(*looks._actor_span(B,c.ACTORS[who]))]
        if not chosen[who]:assert same,(who,'Unchosen character changed')
    for who,v in looks.barber_rows(after).items():
        if chosen[who]:
            want=[e for e in lib['looks'] if e['id']==chosen[who]][0]['barber']
            assert all(n==(0 if want[k] is None else 1) for k,n in v.items()),(who,v,want)
after,rep=looks.apply(data,'vicki','red-hulk');assert rep['tested'] is True;check(after,{'lucia':'vicki','jason':'red-hulk'})
for e in lib['looks']:
    chosen={'lucia':None,'jason':None};chosen[e['character']]=e['id']
    after,rep=looks.apply(data,chosen['lucia'],chosen['jason']);assert rep['tested']==([e['id']] in lib['tested']);check(after,chosen)
for bad in ((None,None),('red-hulk',None),(None,'vicki'),('nope',None)):
    try:looks.apply(data,*bad);raise SystemExit('accepted bad choice %r'%(bad,))
    except ValueError:pass
print('looks: %d looks, pair + single-character applies checked'%len(ids))
