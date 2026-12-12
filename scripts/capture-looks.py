"""Build app/looks-library.json from donor saves (decrypted JSAV files).
Usage: python capture-looks.py <folder with donor .jsav files>
Each look stores the donor's whole appearance entry for one character (block 0x9653b39d)."""
import sys,os,json,glob
APP=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','app');sys.path.insert(0,APP)
import clothing as c
import clothing_catalog as cc,weapons as w
BARBER={0x68146fbf:'hair style',0xc428c925:'hair colour',0x1eeeb258:'beard',0x104ddb0a:'beard colour',0xda736954:'chest hair'}
def barber(data,who):
    _,_,_,inv,ward,ch=cc.inventory(data,who);out={n:None for n in BARBER.values()}
    for r in ch:
        k=r['data'][w.CAT]&0xffffffff
        if k in BARBER:out[BARBER[k]]='%08x'%(r['data'][w.SPEC]&0xffffffff)
    return out
from save_blocks import block
# id, character, name, description, donor save, tested
LOOKS=[
 ('vicki','lucia','Vicki','Vicki\'s face, magenta hair buns and tattooed body','f3e04b6af99f'),
 ('mandy','lucia','Mandy','Mandy\'s face and tattooed body, ombre hair','17b9ab19a543'),
 ('mandy-face','lucia','Mandy face, Lucia body','Mandy\'s face on Lucia\'s own body','b8b9c7cfb959'),
 ('andy','lucia','Andy','Andy\'s face, braids and body','b020d69281cf'),
 ('lucia-curvy','lucia','Curvy body','Curvier body, Vicki\'s head with different hair','754b6e4425e1'),
 ('lucia-heavier','lucia','Heavier build','Lucia with a heavier build','adc930d32a79'),
 ('lucia-dark-thick','lucia','Darker, thicker body','Lucia\'s head on a darker, thicker body','974f9a33b8cd'),
 ('lucia-body-swap','lucia','Body swap','Larger chest, more muscular build, two-tone ponytail','410247517a5a'),
 ('red-hulk','jason','Red hulk','Red hulk face, hair, beard and body','f3e04b6af99f'),
 ('bigfoot','jason','Swamp Bigfoot','Full Bigfoot creature body','0f7c87db2fac'),
 ('monkey','jason','Monkey','Full monkey model','b020d69281cf'),
 ('bodybuilder','jason','Bodybuilder','Different face and bodybuilder body','44845ba8d648'),
 ('jason-black-male','jason','Black male model','Different face and body','b8b9c7cfb959'),
 ('jason-wider','jason','Wider build','Jason with a much wider body','974f9a33b8cd'),
 ('jason-bearded','jason','Bearded','Jason with a full beard','adc930d32a79'),
]
def actor_text(data,actor):
    raw=block(data,c.APPEARANCE);root,_=c.P(raw).val(0)
    nodes=c.get(c.get(c.get(root,'$0x7a47cb05')[3],'$0x9653b39d')[3],'$0x32fe6867')[3]
    hits=[(s,e) for s,e,n in nodes[1] if c.u(raw,(c.get(n,'$key')[1],c.get(n,'$key')[2]))==actor]
    assert len(hits)==1;s,e=hits[0];return raw[s:e].decode()
def main(folder):
    out=[];sets={}
    for ident,who,name,desc,donor in LOOKS:
        f=glob.glob(os.path.join(folder,'*'+donor+'*.jsav'));assert len(f)==1,donor
        raw=open(f[0],'rb').read();text=actor_text(raw,c.ACTORS[who])
        sets.setdefault(donor,'set-%d'%(len(sets)+1))
        out.append({'id':ident,'character':who,'name':name,'description':desc,'set':sets[donor],'barber':barber(raw,who),'actor':text})
    path=os.path.join(APP,'looks-library.json')
    json.dump({'note':'Character looks from donor saves. Each actor is the donor\'s whole appearance entry for that character. Tested in game: Vicki + Red hulk together, Mandy alone, Andy alone. The other looks are untested on other saves.','tested':[['vicki','red-hulk'],['mandy'],['andy']],'looks':out},open(path,'w'),separators=(',',':'))
    print(path,os.path.getsize(path),len(out))
if __name__=='__main__':main(sys.argv[1])
