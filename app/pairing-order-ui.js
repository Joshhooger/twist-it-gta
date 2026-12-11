(()=>{
 const dialog=document.getElementById('getGtaDialog'),find=document.getElementById('getGtaFind');
 const setup=document.createElement('section');setup.className='card';setup.id='garlicSetupFirst';
 const title=document.createElement('h3');title.textContent='1. Set up GarlicTransfer first';setup.append(title);
 const text=document.createElement('p');text.textContent='First confirm we have your GarlicTransfer information. Already set up? Use the detected setup below. Otherwise open GarlicTransfer to sign in and pair your PS5, then close it when we say the information was found.';setup.append(text);
 find.before(setup);
 for(const id of ['getGarlicWebsite','openGarlicSetup','chooseGarlicFolder','garlicSetupState','garlicCheckSetup'])setup.append(document.getElementById(id));
 const confirm=document.createElement('button');confirm.id='confirmGarlicSetup';confirm.textContent='Use detected setup → Find my PS5';confirm.disabled=true;setup.append(confirm);
 dialog.dataset.setupConfirmed=localStorage.getItem('twistit.gta.setup.confirmed.v1')==='yes'?'true':'false';
 confirm.onclick=()=>{if(confirm.disabled)return;dialog.dataset.setupConfirmed='true';localStorage.setItem('twistit.gta.setup.confirmed.v1','yes');window.dispatchEvent(new Event('twist-setup-confirmed'));};
 const heading=document.createElement('h3');heading.textContent='2. Find your PS5 and choose the player';find.before(heading);
 const open=document.getElementById('openGarlicSetup'),old=open.onclick;
 open.onclick=async()=>{dialog.dataset.setupConfirmed='false';dialog.dataset.pairingRequired='true';document.getElementById('getGtaGo').disabled=true;await old();};
 for(const id of ['getGtaConsole','getGtaUser'])document.getElementById(id).addEventListener('change',()=>{document.getElementById('getGtaGo').disabled=dialog.dataset.pairingRequired==='true'||!document.getElementById('getGtaUser').value;});
})();
