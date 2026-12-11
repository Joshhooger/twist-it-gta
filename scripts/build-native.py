"""Compile the existing editing operations with Nuitka, without changing source saves."""
from pathlib import Path
import shutil, subprocess, re, json, sys,hashlib
ROOT=Path(__file__).resolve().parents[1]
APP=ROOT/'app'; BUILD=ROOT/'build'; STAGE=BUILD/'core-src'
data_files=['variant-kit-ids.json','weapon-catalog.json','weapons-library.json','weapon-unlocks.json','clothing-catalog.json','compendium-data.json','gun-finishes.json','mod-names.json','tools-library.json','outfits-library.json','looks-library.json','verified-hash-names.json']
tracked=[*APP.glob('*.py'),*[APP/name for name in data_files],APP/'assets/save-icon.png',APP/'cars/game-vehicle-roster.json']
fingerprint=lambda:{p.relative_to(APP).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in tracked}
source_hashes=fingerprint()
STAGE.mkdir(parents=True,exist_ok=True)
for file in APP.glob('*.py'):
    text=file.read_text(encoding='utf-8')
    if file.name=='backend.py':
        text=text.replace("spec=importlib.util.spec_from_file_location('money',ROOT/'gta6_money.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)", 'import gta6_money as m')
        text=text.replace(" spec=importlib.util.spec_from_file_location(name,ROOT/(name+'.py'));mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod);return mod",' return importlib.import_module(name)')
        text=text.replace('importlib.util','importlib')
    if file.name in ('vehicle_mods.py','weapon_mods.py','levels.py','progress.py','ammo.py'):
        text=text.replace('import importlib.util','import importlib')
        old="    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, name + '.py'))\n    mod = importlib.util.module_from_spec(spec)\n    spec.loader.exec_module(mod)\n    return mod"
        assert old in text
        text=text.replace(old,'    return importlib.import_module(name)')
    assert 'spec_from_file_location' not in text
    target=STAGE/('console_helper.py' if file.name=='console-transfer.py' else file.name)
    target.write_text(text,encoding='utf-8')
for file in APP.glob('*.json'):shutil.copy2(file,STAGE/file.name)
(STAGE/'assets').mkdir(exist_ok=True)
shutil.copy2(APP/'assets/save-icon.png',STAGE/'assets/save-icon.png')
# car_care.py maps vehicle rows to models with the game roster.
(STAGE/'cars').mkdir(exist_ok=True);shutil.copy2(APP/'cars/game-vehicle-roster.json',STAGE/'cars/game-vehicle-roster.json')
(STAGE/'twist_core.py').write_text('''import sys,json
import backend
import console_helper
if __name__ == '__main__':
    try:
        request=json.load(sys.stdin)
        result=console_helper.main(request) if '--console' in sys.argv else backend.main(request)
        print(json.dumps({'ok':True,'data':result}))
    except Exception as error:
        print(json.dumps({'ok':False,'error':str(error)}))
        sys.exit(1)
''',encoding='utf-8')
modules=[p.stem for p in STAGE.glob('*.py') if p.stem!='twist_core']
# Upstream console helpers are imported from the user's GarlicTransfer at runtime.
# Include their standard-library imports explicitly, without bundling upstream code.
modules+=['argparse','tempfile','uuid','shutil','subprocess','sqlite3','contextlib']
cmd=[sys.executable,'-m','nuitka','--mode=standalone','--mingw64','--assume-yes-for-downloads','--jobs=4','--python-flag=no_docstrings','--windows-console-mode=force','--output-filename=twist-core.exe','--output-dir='+str(BUILD/'native'),'--report='+str(BUILD/'native-report.xml')]
cmd+=['--include-module='+name for name in modules]
cmd+=['--include-data-files='+str(STAGE/name)+'='+name for name in data_files]
cmd+=['--include-data-files='+str(STAGE/'assets/save-icon.png')+'=assets/save-icon.png']
cmd+=['--include-data-files='+str(STAGE/'cars/game-vehicle-roster.json')+'=cars/game-vehicle-roster.json']
cmd+=[str(STAGE/'twist_core.py')]
subprocess.run(cmd,cwd=STAGE,check=True)
assert source_hashes==fingerprint(),'Source changed during compilation; rebuild before packaging'
(BUILD/'native-source-manifest.json').write_text(json.dumps(source_hashes,indent=2),encoding='utf-8')
print('Native core ready:',BUILD/'native/twist_core.dist/twist-core.exe')
