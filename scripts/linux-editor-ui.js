// This package deliberately does not embed GarlicTransfer's console transport.
(()=>{
 const $=id=>document.getElementById(id);
 const style=document.createElement('style');style.textContent='#linuxEditionNotice{padding:10px 28px;margin:0;border-bottom:1px solid var(--line)}.clean-layout #pane-weapons .feature{flex-wrap:wrap}.clean-layout #pane-weapons .feature>div:nth-child(2){flex:1 1 100%}.clean-layout #pane-weapons .feature>button{flex:0 0 auto;white-space:normal}.clean-layout #pane-weapons .feature>p{flex:1 1 100%;margin:0}';document.head.append(style);
 const dialog=document.createElement('dialog');dialog.id='linuxTransferHelp';
 dialog.innerHTML='<h2>Use GarlicTransfer for console transfers</h2><ol><li>Download your save in GarlicTransfer and export its ZIP.</li><li>Open the ZIP in Twist It. Decrypt if needed, then choose your save slot and edit.</li><li>Under Finish &amp; send, select the receiving account and Encrypt edits.</li><li>Choose Save a copy. Import that encrypted ZIP in GarlicTransfer and transfer it to the PS5.</li></ol><p>Use your own service key in Settings for decryption, encryption and resigning. Local decoded-save editing needs no key.</p><button id="linuxOpenZip" class="secondary">Open ZIPs</button> <button id="linuxSaveCopy" class="secondary">Save a copy</button> <button id="linuxCloseHelp">Close</button>';
 document.body.append(dialog);
 $('linuxCloseHelp').onclick=()=>dialog.close();
 $('linuxOpenZip').onclick=()=>{dialog.close();$('open').click();};
 $('linuxSaveCopy').onclick=()=>{dialog.close();showTab('finish');$('export').click();};
 const help=()=>{$('linuxSaveCopy').disabled=!activeId||$('export').disabled;dialog.showModal();};
 $('getGta').textContent='GarlicTransfer steps';$('getGta').onclick=help;
 $('sendPs5').textContent='Transfer with GarlicTransfer';$('sendPs5').title='Save a copy, then import it in GarlicTransfer';$('sendPs5').onclick=help;
 const note=document.createElement('p');note.id='linuxEditionNotice';note.className='muted';note.textContent='Linux editor · Download and upload console saves with GarlicTransfer.';document.querySelector('header').after(note);
})();
