(()=>{
 const old=buttonState;buttonState=function(){old();for(const id of ['maxRelationship','lowCriminal','relationshipValue','criminalValue'])$(id).disabled=$('fillVitals').disabled;};
 for(const [id,kind,input] of [['maxRelationship','relationship','relationshipValue'],['lowCriminal','criminal','criminalValue']])$(id).onclick=()=>act(async()=>{const field=$(input);if(!field.value.trim()||!field.checkValidity())throw Error('Choose a whole number from 0 to 100');const value=Number(field.value);if(!Number.isInteger(value)||value<0||value>100)throw Error('Choose a whole number from 0 to 100');const r=await api('playerOption',{id:activeId,member,revision:active().revision,kind,value});$('playerReport').textContent=kind==='relationship'?`Relationship set to ${value}.`:`Criminal profile set to ${value} for both characters. Tier boundaries are unconfirmed.`;return r;},'Player value updated.');
 render();
})();
