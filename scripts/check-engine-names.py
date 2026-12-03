"""Fail packaging if the owned-car display-name integration is lost."""
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]

def check(app):
    app = Path(app)
    engine = (app / 'engine.cjs').read_text(encoding='utf-8')
    for fragment in ["const {carNames}=require('./car-names.cjs');",
                     "const cn=carNames(bytes,lib,",
                     "const f=cn.get(String(dd.carId))||{};",
                     "const name=f.name||dd.name;",
                     "make:mk(name)", "category:f.category||"]:
        assert fragment in engine, f'{app}: missing name integration: {fragment}'
    helper = (app / 'car-names.cjs').read_text(encoding='utf-8')
    for fragment in ['L.get(w)', 'names[String(model)]', 'module.exports={carNames}']:
        assert fragment in helper, f'{app}: missing name resolver: {fragment}'
    assert (app / 'cars/native/native-street.bundle.js').is_file()
    assert (app / 'cars/car_library.json').is_file()
    print(f'PASS owned-car name integration: {app}')

if __name__ == '__main__':
    for app in sys.argv[1:] or [ROOT/'app']:
        check(app)
