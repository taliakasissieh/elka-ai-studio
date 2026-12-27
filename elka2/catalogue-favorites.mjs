// Local catalogue preferences only, never project data or usage tracking.
export const CATALOGUE_FAVORITES_KEY='elka2.collection-favorites.v1';
export function createCatalogueFavorites(validTypes,{storage}={}){
 const allowed=new Set(validTypes),favorites=new Set();
 try{if(storage===undefined)storage=globalThis.localStorage;const raw=JSON.parse(storage?.getItem(CATALOGUE_FAVORITES_KEY)||'[]');if(Array.isArray(raw))for(const id of raw)if(allowed.has(id))favorites.add(id);}catch{}
 return {
  has:id=>favorites.has(id),get size(){return favorites.size;},
  toggle(id){
   if(!allowed.has(id))return {ok:false,persisted:false};
   favorites.has(id)?favorites.delete(id):favorites.add(id);
   let persisted=false;try{if(storage){storage.setItem(CATALOGUE_FAVORITES_KEY,JSON.stringify([...favorites]));persisted=true;}}catch{}
   return {ok:true,persisted,selected:favorites.has(id)};
  }
 };
}
export function catalogueScopeMatches(type,scope,favorites,project){
 return scope==='all'||scope==='favorites'&&favorites.has(type)||scope==='used'&&!!project?.pieces?.some(p=>p.type===type);
}
