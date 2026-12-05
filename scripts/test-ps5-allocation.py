"""Offline allocation regressions; optional real package via ALLOCATION_FIXTURE."""
from pathlib import Path
import sys, unittest, struct, json, os, tempfile
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'app'))
import ps5_allocation as A

def sfo(saved=32, system=64):
    keys=b'SAVEDATA_BLOCKS\0SYSTEM_BLOCKS\0ACCOUNT_ID\0PARAMS\0'
    names=['SAVEDATA_BLOCKS','SYSTEM_BLOCKS','ACCOUNT_ID','PARAMS']
    values=[saved.to_bytes(8,'little'),system.to_bytes(8,'little'),b'12345678',b'opaque metadata!']
    kt=20+16*len(names);dt=kt+len(keys);records=b'';payload=b''
    for name,value in zip(names,values):
        records+=struct.pack('<HHIII',keys.index(name.encode()+b'\0'),0x004,len(value),len(value),len(payload));payload+=value
    return struct.pack('<5I',0x46535000,0x101,kt,dt,len(names))+records+keys+payload

def entries(saved=32, system=64, blocks=160):
    top='sdimg_SAVEDATASARC0000'
    meta={'platform':'PS5','encrypted_name':top,'original_image_size_bytes':blocks*65536,
          'pfs':{'version':2,'mode_raw':13,'block_count':blocks,'block_size_bytes':65536,'fs_ext':system}}
    return [(top+'/SARC0000',b'untouched gameplay'),(top+'/sce_sys/param.sfo',sfo(saved,system)),
            (top+'/chives.json',json.dumps(meta).encode()),(top+'/chives.dat',b'untouched template')]

class Allocation(unittest.TestCase):
    def test_only_observed_field_changes_and_idempotent(self):
        original=entries();after,r=A.normalize(original);self.assertEqual(r['repaired'],1)
        for (n,b),(n2,new) in zip(original,after):
            self.assertEqual(n,n2)
            if n.endswith('param.sfo'):
                at,ln,_=A._fields(b)['SAVEDATA_BLOCKS']
                self.assertEqual(int.from_bytes(new[at:at+ln],'little'),96)
                self.assertEqual(new[:at]+new[at+ln:],b[:at]+b[at+ln:])
            else:self.assertEqual(new,b)
        again,r=A.normalize(after);self.assertFalse(r['changed']);self.assertEqual(again,after)

    def test_matching_native_and_autosave_remain_identical(self):
        for saved,system,total in [(64,64,128),(48,48,96),(160,160,320)]:
            original=entries(saved,system,total);after,r=A.normalize(original)
            self.assertEqual(original,after);self.assertFalse(r['changed'])

    def test_unknown_pattern_and_inconsistent_geometry_refused(self):
        with self.assertRaisesRegex(ValueError,'Unrecognized'):A.normalize(entries(blocks=159))
        bad=entries();meta=json.loads(bad[2][1]);meta['original_image_size_bytes']+=1
        bad[2]=(bad[2][0],json.dumps(meta).encode())
        with self.assertRaisesRegex(ValueError,'geometry'):A.normalize(bad)
        bad=entries();meta=json.loads(bad[2][1]);meta['pfs']['fs_ext']=0;bad[2]=(bad[2][0],json.dumps(meta).encode())
        with self.assertRaisesRegex(ValueError,'Unrecognized'):A.normalize(bad)

    def test_missing_geometry_is_explicitly_unchecked(self):
        original=[p for p in entries() if not p[0].endswith('chives.json')]
        after,r=A.normalize(original);self.assertEqual(after,original);self.assertEqual(len(r['unchecked_missing_geometry']),1)

    def test_invalid_and_duplicate_sfo_refused(self):
        for b in [b'',sfo()[:30],b'bad!'+sfo()[4:]]:
            with self.assertRaises(ValueError):A._fields(b)
        bad=bytearray(sfo());bad[36:38]=bad[20:22]
        with self.assertRaisesRegex(ValueError,'Duplicate'):A._fields(bytes(bad))

    def test_backend_failure_has_no_partial_output(self):
        import backend
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);files=entries()+[(n.replace('SARC0000','SARC0001'),b) for n,b in entries(blocks=159)]
            # The second companion must name its own folder before its allocation is checked.
            files=[(n,json.dumps({**json.loads(b),'encrypted_name':'sdimg_SAVEDATASARC0001'}).encode() if n.endswith('SARC0001/chives.json') else b) for n,b in files]
            backend.write_zip(p/'input.zip',files)
            with self.assertRaises(ValueError):backend.main({'op':'prepare_encryption','input':str(p/'input.zip'),'output':str(p/'output.zip')})
            self.assertFalse((p/'output.zip').exists())

    @unittest.skipUnless(os.environ.get('ALLOCATION_FIXTURE'),'optional private fixture')
    def test_real_package(self):
        import backend
        original=backend.members(os.environ['ALLOCATION_FIXTURE']);after,r=A.normalize(original)
        self.assertGreater(r['repaired'],0)
        for (n,b),(n2,new) in zip(original,after):
            if not n.endswith('param.sfo'):self.assertEqual(b,new)
        self.assertFalse(A.normalize(after)[1]['changed'])

if __name__=='__main__':unittest.main()
