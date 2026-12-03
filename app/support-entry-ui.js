(()=>{
 for(const [id,parent,label] of [['supportFromHeader',document.getElementById('settingsOpen').parentElement,'Troubleshooting / Export logs'],['supportFromWelcome',document.getElementById('emptyOpen').parentElement,'Troubleshooting / Export logs']]){const b=document.createElement('button');b.id=id;b.className='quiet';b.textContent=label;b.onclick=()=>window.twistSupport.open();parent.append(b);}
})();
