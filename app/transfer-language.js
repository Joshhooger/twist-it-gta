(()=>{
 function explain(line){
  if(/\[ddp\].*SRCH/.test(line))return 'Your PS5 is searching for a transfer source.';
  if(/\[ddp\] advertising/.test(line))return 'Twist It has replied so the PS5 can find this PC.';
  if(/\[tcp\] source listening/.test(line))return 'Twist It is ready. Select Twist It GTA - Garlic on your PS5.';
  if(/\[tcp\] connection from/.test(line))return 'The PS5 has connected to Twist It.';
  if(/\[data\] connection from/.test(line))return 'The connection for moving save files is open.';
  if(/\[cmd\] session ended:|\[data\] (?:connection|session) ended:/.test(line))return 'The connection paused. Twist It is waiting for your PS5 to reconnect; check the PS5 screen.';
  if(/\[tcp\] waiting for the next command connection/.test(line))return 'Twist It is still listening for the PS5 to reconnect.';
  if(/\[data\] cmd=/.test(line))return 'The PS5 has requested transfer data from Twist It.';
  if(/GFP5 file complete/.test(line))return 'A save file has finished sending. Waiting for the next request.';
  const chunk=/GFP5 chunk.*offset=(\d+)/.exec(line);if(chunk)return 'Sending save data: '+(Number(chunk[1])/1048576).toFixed(1)+' MB sent for this file.';
  if(/GFP5 id=.*path=/.test(line))return 'Twist It is starting the next save file.';
  if(/power-button simulation signalled/.test(line))return 'Twist It sent the source power signal automatically. Leave your PS5 power button alone.';
  if(/response complete cmd=0xb0/.test(line))return 'The PS5 has requested the restart stage. Keep Twist It open.';
  if(/GFP5 stream error|Traceback|ValueError:/.test(line))return 'The backend reported a problem. Open troubleshooting for the details.';
  return null;
 }
 if(typeof module!=='undefined')module.exports={explain};else window.twistTransferExplain=explain;
})();
