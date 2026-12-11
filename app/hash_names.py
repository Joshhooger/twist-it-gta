"""Verified reference-name fallbacks. Names never determine compatibility or writes."""
import functools, json, re
from pathlib import Path

@functools.lru_cache(maxsize=1)
def library():
    return json.loads((Path(__file__).parent/'verified-hash-names.json').read_text(encoding='utf-8'))

def _joaat(text):
    h=0
    for b in text.encode('utf-8'):
        h=(h+b)&0xffffffff;h=(h+(h<<10))&0xffffffff;h^=h>>6
    h=(h+(h<<3))&0xffffffff;h^=h>>11
    return (h+(h<<15))&0xffffffff

def token(value, prefix=''):
    if type(value) is not int or not -2**31<=value<=0xffffffff:return ''
    key=str(value&0xffffffff);lib=library();names=lib['names'].get(key,[])
    if key in lib['collisions']:
        row=lib['collisions'][key]
        if not prefix or row.get('resolution')!='use-skiller':return ''
        names=row['names']
    matches=[n for n in names if n.startswith(prefix) and (_joaat(n.lower())==value&0xffffffff or _joaat(n)==value&0xffffffff)]
    return matches[0] if len(matches)==1 else ''

def label(value, prefix):
    text=token(value,prefix)
    if not text:return ''
    text=text[len(prefix):]
    if prefix=='weaponmod_':
        text='_'.join(text.split('_')[2:])  # weapon family/model already shown by the UI
    elif prefix=='vehiclemod_':
        text=re.sub(r'^(?:cmn_|cmm_)','',text)
    elif prefix in ('garment_','cosmetic_'):
        text=re.sub(r'^s\d\d_','',text)
    text=re.sub(r'\b(statmod|lightmod)\b','',text.replace('_',' '))
    text=re.sub(r'\bengine([1-4])\b',r'engine level \1',text)
    words={'stwheel':'steering wheel','respray':'paint','ext':'exterior','int':'interior',
           'hguard':'handguard','pgrip':'grip','rcvr':'receiver','mag':'magazine',
           'sris':'stock riser','accs':'accessory','adv':'advanced','regular':'standard',
           'mdot':'microdot','mholo':'micro holographic','gripver':'vertical grip',
           'flashlarge':'large flashlight','offr':'off-road','mnt':'mount',
           'rt':'right','lt':'left','lwr':'lower','upr':'upper',
           'fr1':'female','mr1':'male','jacketbomber':'bomber jacket','shirtcasual':'casual shirt',
           'shoesneakers':'sneakers','tanktopcasual':'tank top','pantstrack':'track trousers'}
    return ' '.join(words.get(w,w) for w in text.split()).capitalize()
