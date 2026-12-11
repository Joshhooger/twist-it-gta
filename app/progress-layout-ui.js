'use strict';
(()=>{
 const pane=$('pane-progress'),heading=pane?.querySelector('.pane-heading');
 if(!heading)return;
 const checklist=$('progressList').closest('.card'),activities=$('loadCompletion').closest('.card'),compendium=$('loadCompendium').closest('.card');
 heading.querySelector('h2').textContent='Progress';
 heading.querySelector('p').textContent='Choose your checklist, complete supported activities, or discover compendium entries.';
 const checklistHeading=document.createElement('div');checklistHeading.className='pane-heading';
 const title=document.createElement('h3');title.textContent='Completion checklist';checklistHeading.append(title,$('loadProgress'));checklist.prepend(checklistHeading);
 const nav=document.createElement('div');nav.className='section-switcher';nav.id='progressSections';nav.setAttribute('aria-label','Progress sections');
 nav.style.cssText='position:sticky;top:12px;z-index:5;background:var(--panel,#21152f);padding:10px;border-radius:12px';heading.after(nav);
 const sections=[['checklist','Checklist',checklist],['activities','Complete activities',activities],['compendium','Compendium',compendium]],buttons=new Map();
 function select(key){for(const [id,,card] of sections){card.hidden=id!==key;buttons.get(id).classList.toggle('selected',id===key);buttons.get(id).setAttribute('aria-pressed',String(id===key));}pane.dataset.section=key;}
 for(const [key,label] of sections){const button=document.createElement('button');button.type='button';button.className='secondary';button.textContent=label;button.dataset.progressSection=key;button.onclick=()=>select(key);nav.append(button);buttons.set(key,button);}
 select('checklist');
})();
