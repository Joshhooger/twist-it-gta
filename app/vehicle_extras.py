"""Guarded experimental nitrous/customisation and tracker edits using native save modules."""
import json,struct,zlib
import gta6_money as money
import weapons as w
from save_blocks import block,replace

BLOCK=0x7e56d644
NITROUS=0x587b20f4
TABLE='$0x6ebbccb1'
SAVE_KEY='$0xd65b1f97'

def sections(blob):
    if len(blob)<42 or struct.unpack_from('<Q',blob)[0]!=len(blob):raise ValueError('Unknown vehicle record length header')
    at=26;out=[]
    for _ in range(128):
        if at+12>len(blob):break
        tag,size,kind=struct.unpack_from('<III',blob,at)
        if tag==0xffffffff:
            # The word after the END mark is a footer value the game writes (often nonzero), not a
            # length: the marker is always the last 12 bytes. Keep the footer untouched.
            if at+12!=len(blob):raise ValueError('Vehicle END marker is malformed')
            out.append((tag,at,0,kind));return out
        if size>len(blob)-at-12:raise ValueError('Vehicle section extends past its record')
        out.append((tag,at,size,kind));at+=12+size
    raise ValueError('Vehicle section list has no valid END marker')

def _records(data):
    raw=block(data,BLOCK);obj=json.loads(raw)
    if w.dumps(obj)!=raw:raise ValueError('Vehicle records do not round-trip exactly')
    entries=obj['$0x7a47cb05']['$0x7e56d644']['$0x74b31be3']
    return raw,obj,entries

def _vehicle(data,row,model_id):
    save=money.Save(data);inv=save.inventories.get(0)
    if inv is None or TABLE not in inv.raw:raise ValueError('Vehicle inventory missing')
    cols=inv.raw[TABLE];ids=w.arr(cols[w.ID]);models=w.arr(cols[w.SPEC]);keys=w.arr(cols[SAVE_KEY])
    if not isinstance(row,int) or not 0<=row<len(ids):raise ValueError('Refresh the vehicle list')
    if model_id is not None and models[row]&0xffffffff!=int(model_id)&0xffffffff:raise ValueError('Vehicle changed; refresh the list')
    return save,cols,keys[row]&0xffffffff,models[row]&0xffffffff

def _entry(entries,key):
    hits=[x for x in entries if x['$0x1b60404d']&0xffffffff==key]
    if len(hits)!=1:raise ValueError('Expected one customisation record for this vehicle')
    rec=hits[0];blob=bytes(x&255 for x in w.arr(rec['$0x08ccb621']))
    if zlib.crc32(blob)&0xffffffff!=rec['$0x5405a4f4']&0xffffffff:raise ValueError('Existing customisation checksum does not match')
    parts=sections(blob);tables=[s for s in parts if s[0]==1]
    if len(tables)!=1 or tables[0][1]!=26:raise ValueError('Unknown customisation hash table')
    count=struct.unpack_from('<I',blob,38)[0]
    if tables[0][2]!=4+count*4:raise ValueError('Hash-table size/count disagree')
    hashes=list(struct.unpack_from('<%dI'%count,blob,42))
    return rec,blob,hashes

def read(data):
    _,_,entries=_records(data);save=money.Save(data);cols=save.inventories[0].raw.get(TABLE,{})
    models=w.optional(cols.get(w.SPEC));keys=w.optional(cols.get(SAVE_KEY));flags=w.optional(cols.get('$0x28ce0fff'));out=[]
    for row,(model,key) in enumerate(zip(models,keys)):
        item={'row':row,'modelId':model&0xffffffff,'trackerTestAvailable':model&0xffffffff==886023930 and row<len(flags) and flags[row]==48}
        try:
            _,_,hashes=_entry(entries,key&0xffffffff);item.update({'available':True,'nitrous':NITROUS in hashes})
        except (ValueError,KeyError,TypeError) as e:item.update({'available':False,'reason':str(e)})
        out.append(item)
    return {'vehicles':out,'experimental':True}

def add_nitrous(data,row,model_id):
    _vehicle(data,row,model_id);raw,obj,entries=_records(data)
    _,_,key,_=_vehicle(data,row,model_id);rec,blob,hashes=_entry(entries,key)
    if NITROUS in hashes:raise ValueError('This vehicle already carries nitrous')
    end=42+4*len(hashes);new=bytearray(blob[:end]+struct.pack('<I',NITROUS)+blob[end:])
    struct.pack_into('<Q',new,0,len(new));struct.pack_into('<I',new,30,4+4*(len(hashes)+1));struct.pack_into('<I',new,38,len(hashes)+1)
    sections(new);w.arr(rec['$0x08ccb621'])[:]=list(new);rec['$0x5405a4f4']=zlib.crc32(new)&0xffffffff
    result=replace(data,{BLOCK:w.dumps(obj)})
    _,_,returned=_records(result);_,verify,actual=_entry(returned,key)
    if actual!=hashes+[NITROUS] or len(verify)!=len(blob)+4:raise ValueError('Nitrous failed read-back')
    return result,{'row':row,'nitrous':True,'experimental':True,'inventoryUnchanged':True,'sectionsVerified':True}

def tracker_test(data,row,model_id):
    save,cols,_,model=_vehicle(data,row,model_id)
    if model!=886023930:raise ValueError('Tracker experiment is restricted to the stock Schutzen')
    flags=w.arr(cols['$0x28ce0fff'])
    if flags[row]!=48:raise ValueError('Tracker experiment requires VehicleBitSets 48; nothing changed')
    flags[row]=32;result=save.to_bytes()
    if read(result)['vehicles'][row]['trackerTestAvailable']:raise ValueError('Tracker flag did not read back')
    return result,{'row':row,'before':48,'after':32,'experimental':True,'trackerRemovalConfirmed':False}
