"""Read console metadata and stage an external upload using installed GarlicTransfer."""
import json,sys,sqlite3
from pathlib import Path

def main(q):
    root=Path(q['resources']).resolve()
    if not (root/'poc/dt_metadata.py').is_file():raise ValueError('Install GarlicTransfer 0.4.0 or newer first')
    sys.path.insert(0,str(root))
    if q['op']=='users':
        metadata=Path(q['metadata']).resolve()
        if metadata.name=='manifest.json':
            from poc.dt_console_manifest import manifest_users
            rows=manifest_users(metadata)
            users=[]
            for row in rows:
                account=row.get('accountId')
                if not isinstance(account,str) or len(account)!=16:continue
                try:
                    if not int(account,16):continue
                except ValueError:continue
                users.append({'id':row['id'],'name':row['name'],'account':account.lower()})
            return {'users':users,'format':'console-manifest','unavailable':len(rows)-len(users)}
        from poc.dt_resign import account_id_hex
        # Upstream handles Unicode/OneDrive SQLite paths with a readable-copy fallback.
        try:
            from poc.dt_resign import _robust_query
        except ImportError:
            _robust_query=None
        sql='SELECT user_id,user_name,login_id,online_id FROM user_info_tbl'
        if _robust_query:rows=_robust_query(metadata,sql)
        else:
            with sqlite3.connect(metadata.as_uri()+'?mode=ro',uri=True) as db:rows=db.execute(sql).fetchall()
        users=[]
        for ident,name,login,online in rows:
            uid=f'{ident:08x}'
            try:
                account=account_id_hex(metadata,uid)
                if len(account)!=16 or int(account,16)==0:continue
            except Exception:continue
            users.append({'id':uid,'name':name or login or online or uid,'account':account.lower()})
        return {'users':users,'format':'legacy-sqlite','unavailable':len(rows)-len(users)}
    if q['op']=='prepare':
        from poc.dt_export_zip import extract_for_upload
        job=Path(q['job']).resolve()
        images=job/'images'
        title=extract_for_upload(q['archive'],images)
        selected=q.get('titleId','').upper()
        if title and selected and title!=selected:raise ValueError('The selected title ID does not match the archive')
        title=title or selected
        if not title:raise ValueError('Select the game title ID shown on the original save folder')
        metadata=Path(q['metadata']).resolve()
        registry=None
        if metadata.name=='manifest.json':
            # Current GarlicTransfer profiles are JSON, never SQLite input.
            try:
                from poc.dt_console_upload import create_console_metadata
            except ImportError as exc:
                raise ValueError('Update GarlicTransfer, browse this PS5 again, then Refresh players in Twist It.') from exc
            registry=str(job/'user-registry.json')
            create_console_metadata(str(job/'metadata.db'),q['userId'],str(images),str(metadata),
                                    user_name=q['userName'],manifest_output=str(job/'manifest.json'),
                                    registry_output=registry,payload_output=str(job/'assets'),
                                    external_image=str(images),title_id=title)
        else:
            from poc.dt_metadata import create_external_save
            create_external_save(str(job/'metadata.db'),q['userId'],title,str(images),str(job/'assets'),
                                 user_name=q['userName'],manifest_output=str(job/'manifest.json'),source_metadata=str(metadata))
        return {'title':title,'files':sorted(p.name for p in images.iterdir()),'metadata':str(job/'metadata.db'),
                'manifest':str(job/'manifest.json'),'assets':str(job/'assets'),'registry':registry}
    raise ValueError('Unknown console operation')

if __name__=='__main__':
    try:print(json.dumps({'ok':True,'data':main(json.load(sys.stdin))}))
    except Exception as exc:print(json.dumps({'ok':False,'error':str(exc)}));sys.exit(1)
