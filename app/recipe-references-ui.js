'use strict';
(()=>{
 const section=document.createElement('details'),title=document.createElement('summary'),help=document.createElement('p'),search=document.createElement('input'),results=document.createElement('div');
 title.textContent='Additional vehicle variants — reference list';help.textContent='Names we can identify, but cannot build from the name alone. These do not add a vehicle. Use the supported vehicles above to add a car.';
 search.type='search';search.placeholder='Search variant names';search.setAttribute('aria-label','Search vehicle recipe references');section.append(title,help,search,results);$('carChoices').after(section);
 function render(){const rows=carInfo?.recipeReferences||[],q=search.value.trim().toLowerCase(),matched=rows.filter(r=>(r.modelName+' '+r.token).toLowerCase().includes(q));results.replaceChildren();const count=document.createElement('p');count.textContent=matched.length+' references'+(matched.length>30?' · showing first 30':'');results.append(count);for(const row of matched.slice(0,30)){const p=document.createElement('p');p.textContent=(row.modelName?row.modelName+' · ':'')+row.token.replaceAll('_',' ')+' — build data needed';results.append(p);}}
 search.oninput=render;section.ontoggle=()=>{if(section.open)render();};const prior=renderCars;renderCars=function(){prior();title.textContent='Additional vehicle variants — '+(carInfo?.recipeReferences?.length||0)+' references';if(section.open)render();};
})();
