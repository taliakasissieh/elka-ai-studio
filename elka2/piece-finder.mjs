// Read-only placed-component search. Sequence numbers are computed in canonical
// order before filtering; search never renumbers or edits actual furniture.
export function normalizePieceSearch(value){
 return String(value??'').normalize('NFKC').toLowerCase().replace(/[٠-٩۰-۹]/g,ch=>String(ch.charCodeAt(0)-(ch.charCodeAt(0)>=0x6f0?0x6f0:0x660))).replace(/[\u064b-\u065f\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/×/g,' ').replace(/(\d)\s*x\s*(?=\d)/g,'$1 ').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
export function placedPieceRecords(pieces,{names=p=>[p.type],finishNames=p=>[p.finish]}={}){
 const totals=new Map(),counts=new Map();for(const p of pieces)totals.set(p.type,(totals.get(p.type)||0)+1);
 return pieces.map(p=>{const index=(counts.get(p.type)||0)+1;counts.set(p.type,index);const duplicate=totals.get(p.type)>1;const ls=names(p),fs=finishNames(p);return {piece:p,index,duplicate,search:normalizePieceSearch([...ls,p.type,...(duplicate?[index]:[]),...fs,p.w,p.h,p.d].join(' '))};});
}
export function matchingPlacedPieces(records,query){
 const tokens=normalizePieceSearch(query).split(/\s+/).filter(Boolean);return records.filter(row=>tokens.every(t=>/^\d+$/.test(t)?row.search.split(' ').includes(t):row.search.includes(t)));
}
