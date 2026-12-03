"""Non-personal product marker for newly allocated inventory instance IDs."""
PREFIX='86000006669'
MIN_ID=int(PREFIX+'00000000')
MAX_ID=int(PREFIX+'99999999')

def is_twist_id(value):
    return isinstance(value,int) and not isinstance(value,bool) and MIN_ID<=value<=MAX_ID

def allocate(used):
    candidate=MIN_ID
    while candidate in used:
        candidate+=1
        if candidate>MAX_ID:raise ValueError('Twist It instance-ID namespace is full')
    used.add(candidate)
    return candidate

def scan(data):
    """Detect surviving marked rows, without claiming author/account ownership."""
    import json,struct
    if data[:4]!=b'JSAV':raise ValueError('Choose decoded JSAV data')
    counts={'vehicles':0,'weapons':0,'otherRows':0}
    count=struct.unpack_from('<I',data,8)[0]+struct.unpack_from('<I',data,12)[0]
    for i in range(count):
        _,_,_,offset,size=struct.unpack_from('<5I',data,16+20*i)
        raw=data[offset:offset+size]
        if b'"$0xd3f59a5e"' not in raw:continue
        inventories=json.loads(raw)['$0x7a47cb05']['$0xd3f59a5e']['$0x789bdd41']
        for inventory in inventories:
            for key,table in inventory.items():
                if not isinstance(table,dict) or '$0xb4bfeab1' not in table:continue
                ids=table['$0xb4bfeab1'];ids=ids.get('$data',[]) if isinstance(ids,dict) else ids
                kind='vehicles' if key=='$0x6ebbccb1' else 'weapons' if key=='$0xc500ddf4' else 'otherRows'
                counts[kind]+=sum(is_twist_id(v) for v in ids or [])
    return {'prefix':PREFIX,'containsMarkedItems':any(counts.values()),**counts}
