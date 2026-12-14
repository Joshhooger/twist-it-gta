'use strict';
// Standard game models are separate from Standout presets and donor records.
const rosterData=require('./cars/game-vehicle-roster.json');
const excludedTokens=new Set(rosterData.excludedStandardTokens||[]);
const excludedModels=new Set(rosterData.vehicles.filter(v=>excludedTokens.has(v.token)).map(v=>String(v.model>>>0)));
const roster=rosterData.vehicles.filter(v=>!excludedTokens.has(v.token));
const classes={COUPE:'Coupes',MUSCLE:'Muscle Cars',OFFROAD:'Off-Road Vehicles',PICKUP:'Pickups',SEDAN:'Sedans',SPORT:'Sports',SUPER:'Super',SUV:'SUVs',VANS:'Vans',BIKES:'Motorcycles',WATERCRAFT:'Watercraft',AIRCRAFT:'Aircraft',TRUCKS:'Trucks',UTILITY:'Utility',EMERGENCY:'Emergency',MILITARY:'Military',INDUSTRIAL:'Industrial',TRANSPORT:'Transport Vehicles'};
function completeCarCatalog(state){
 const byModel=new Map(roster.map(v=>[String(v.model>>>0),v]));
 const capacityReason=state.owned.length>=40?'This save has '+state.owned.length+' vehicles; remove a vehicle before adding another.':null;
 const enrich=(c,recipeSource)=>{const r=byModel.get(String(c.model)),blocked=c.blocked||capacityReason;return {...c,recipeSource,modelName:r?.name||c.modelName,...(r?.make?{make:r.make}:{}),...(blocked?{unavailable:blocked}:{})};};
 state.native.choices=state.native.choices.filter(c=>!excludedModels.has(String(c.model))).map(c=>enrich(c,'native'));
 if(state.native.catalog)state.native.catalog=state.native.catalog.filter(c=>!excludedModels.has(String(c.model)));
 state.street=state.street.filter(c=>!excludedModels.has(String(c.model))).map(c=>enrich(c,'record'));
 const owned=new Set(state.owned.map(c=>String(c.model)));
 const supported=new Set([...state.native.choices,...state.street].map(c=>String(c.model)));
 state.unavailable=roster.filter(r=>!owned.has(String(r.model))&&!supported.has(String(r.model))).map(r=>({
  name:r.name||r.token||'Unnamed vehicle',modelName:r.name||r.token||'Unnamed vehicle',make:r.make,model:String(r.model),category:classes[r.collection.split('_').at(-1)]||'Vehicle',
  unavailable:'No supported build is available for this model in this save',recipeSource:'roster'
 }));
 const references=require('./cars/skiller-recipe-references.json').recipes;
 state.recipeReferences=Object.entries(references).flatMap(([id,tokens])=>tokens.map(token=>{const r=roster.find(v=>token.startsWith(v.token+'_'));return {id,token,model:r?String(r.model>>>0):null,modelName:r?.name||'',referenceOnly:true};}));
 state.catalogCoverage={standardModels:byModel.size,excludedStandardModels:excludedModels.size,availableStandardModels:[...supported].filter(m=>byModel.has(m)).length,ownedStandardModels:[...owned].filter(m=>byModel.has(m)).length,unavailableStandardModels:state.unavailable.length};
 return state;
}
module.exports={completeCarCatalog};
