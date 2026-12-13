'use strict';
// Targeted test updater: exact baseline guard, original-code backup, atomic replacement.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),cp=require('child_process');
const root=path.resolve(__dirname,'..'),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
(async()=>{
 if(process.platform!=='linux')throw Error('Run on Linux');
 const baseline=process.argv[2];if(!baseline)throw Error('Supply the previously distributed app.asar');
 const dir=path.join(root,'build/linux-code-update');fs.mkdirSync(dir,{recursive:true});const next=path.join(dir,'app.asar');
 await require('@electron/asar').createPackage(path.join(root,'build/linux-app'),next);
 const payload=path.join(dir,'payload.tar.gz');cp.execFileSync('tar',['-czf',payload,'-C',dir,'app.asar']);
 let header=`#!/bin/bash
set -eu
TARGET='/opt/Twist It GTA/resources/app.asar'
BASE='${hash(baseline)}'
NEXT='${hash(next)}'
PAYLOAD='${hash(payload)}'
if [ ! -f "$TARGET" ]; then echo 'Twist It GTA is not installed in the expected location.'; exit 1; fi
CURRENT=$(sha256sum "$TARGET" | cut -d ' ' -f1)
if [ "$CURRENT" = "$NEXT" ]; then echo 'This update is already installed.'; exit 0; fi
if [ "$CURRENT" != "$BASE" ]; then echo 'This updater is for the original Linux 2.3.0 test build. Your app differs; nothing was changed.'; exit 1; fi
if pgrep -f '^/opt/Twist It GTA/twist-it-gta([[:space:]]|$)' >/dev/null; then echo 'Close Twist It GTA, then run this updater again.'; exit 1; fi
WORK=$(mktemp -d)
trap 'rm -rf -- "$WORK"' EXIT
LINE=$(awk '/^__TWIST_PAYLOAD__$/ {print NR+1; exit}' "$0")
tail -n +"$LINE" "$0" > "$WORK/payload.tar.gz"
echo "$PAYLOAD  $WORK/payload.tar.gz" | sha256sum -c - >/dev/null
tar -xzf "$WORK/payload.tar.gz" -C "$WORK" app.asar
echo "$NEXT  $WORK/app.asar" | sha256sum -c - >/dev/null
echo 'Updating Twist It app code. Sign-in, pairings and saves are kept.'
sudo -v
sudo cp -p -- "$TARGET" "$TARGET.before-direct-ip"
sudo install -m 644 -- "$WORK/app.asar" "$TARGET.new-direct-ip"
sudo mv -f -- "$TARGET.new-direct-ip" "$TARGET"
echo 'Update complete. Open Twist It GTA, enter your PS5 IP address above Find my PS5, and click Find my PS5.'
exit 0
__TWIST_PAYLOAD__
`;
 const out=path.join(root,'dist/Twist-It-GTA-2.3.0-Linux-Direct-IP-Update.sh');fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,Buffer.concat([Buffer.from(header),fs.readFileSync(payload)]),{mode:0o755});
 console.log(JSON.stringify({file:out,bytes:fs.statSync(out).size,sha256:hash(out),baselineSha256:hash(baseline),updatedSha256:hash(next)}));
})().catch(e=>{console.error(e);process.exitCode=1;});
