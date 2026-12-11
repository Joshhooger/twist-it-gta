"""Capture one appearance preset from a locally tested decrypted save package.

Usage: capture-tested-look.py package.zip slot character id name description kind
kind is full, face or body. Does not store the package path or other save blocks.
"""
import json, os, sys, zipfile
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'app'))
import looks, clothing

def main(args):
    source, slot, who, ident, name, description, kind = args
    if who not in clothing.ACTORS or kind not in ('full', 'face', 'body'):
        raise ValueError('Choose a valid character and full, face or body')
    n = int(slot)
    with zipfile.ZipFile(source) as archive:
        data = archive.read('sdimg_SAVEDATASARC%04d/SARC%04d' % (n, n))
    raw = looks.block(data, clothing.APPEARANCE)
    actor = raw[slice(*looks._actor_span(raw, clothing.ACTORS[who]))].decode()
    library = looks._library()
    if any(e['id'] == ident for e in library['looks']):
        raise ValueError('Preset id already exists')
    library['looks'].append(dict(id=ident, character=who, name=name,
        description=description, kind=kind, set='tested-preset', actor=actor))
    library.setdefault('tested', []).append([ident])
    with open(looks.LIBRARY, 'w', encoding='utf-8') as f:
        json.dump(library, f, separators=(',', ':'))
    print('Captured', ident)

if __name__ == '__main__':
    main(sys.argv[1:])
