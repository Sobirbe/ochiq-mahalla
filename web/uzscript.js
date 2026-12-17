'use strict';
// Uzbek scripts. The site's Uzbek text is written in the 1995 Latin alphabet; this file shows it either in the
// Latin alphabet of Law OʻRQ-1184 (21 October 2026: Oʻ→Ö, Gʻ→Ğ, Sh→Ş, Ch→Ç; 28 letters and the tutuq sign)
// or in the Cyrillic alphabet. Both conversions are rule-based and exact for standard spelling; a short list
// of Russian loanwords takes their established Cyrillic form. Brand names, acronyms, codes and links are kept.
// Usage: UZS.convert(text, 'uz' | 'uzc'); UZS.watch(getLang) converts the page as it renders.
(function(){
const APOS='[‘ʻ\'`]';                       // marks of oʻ / gʻ in the 1995 alphabet (ʼ and ’ are the tutuq sign)
const KEEP=/^(?:OpenStreetMap|Open-Meteo|CAMS|ACAG|WorldPop|GHSL|Giga|Landsat|Sentinel(?:-2)?|MODIS|ERA5(?:-Land)?|CHIRPS|TerraClimate|CMIP6|MERRA-2|SOATO|SIAT|GitHub|Railway|Leaflet|Esri|Excel|CSV|PDF|JSON|GeoJSON|SHA-256|CC|BY|MIT|UN|WPP|WHO|ISO|IMRS|SSP\d|PQ-\d+|OSM|Geofabrik|pdlpad|Copernicus|JRC|NASA|ESA|UzDaily|lex\.uz|stat\.uz)$/;
// Uzbek abbreviations, written in the Cyrillic alphabet too (international ones such as GHSL stay Latin).
const UZ_ACR=new Set(['BMT','BRM','JMT','XMT','JSST','MDH','AQSH','QVP','SVP','XVF','KB','MB','GB','MTT','DMTT','FHDYO','YaIM','YIM']);
// Russian loanwords whose Uzbek Cyrillic spelling keeps ь, я, ц or э differently from the Latin.
const CYR_WORDS={yanvar:'январь',fevral:'февраль',iyun:'июнь',iyul:'июль',sentabr:'сентябрь',oktabr:'октябрь',noyabr:'ноябрь',dekabr:'декабрь',
 aprel:'апрель',avgust:'август',sentyabr:'сентябрь',oktyabr:'октябрь',noyabr_:'ноябрь',sement:'цемент',sex:'цех',sentr:'центр',
 litsenziya:'лицензия',konsepsiya:'концепция',funksiya:'функция',funksiyalar:'функциялар',sivilizatsiya:'цивилизация',
 kompyuter:'компьютер',nomzod:'номзод',iqtibos:'иқтибос',rayon:'район',aksiya:'акция',stansiya:'станция',stansiyalar:'станциялар',
 reanaliz:'реанализ',ekspert:'эксперт',element:'элемент',kilometr:'километр',metr:'метр',santimetr:'сантиметр',
 dollar:'доллар',internet:'интернет',onlayn:'онлайн',modul:'модуль',modullar:'модуллар',signal:'сигнал',signallar:'сигналлар'};
const LAT={a:'а',b:'б',d:'д',e:'е',f:'ф',g:'г',h:'ҳ',i:'и',j:'ж',k:'к',l:'л',m:'м',n:'н',o:'о',p:'п',q:'қ',r:'р',s:'с',t:'т',u:'у',v:'в',x:'х',y:'й',z:'з',c:'с',w:'в'};
const cap=(s,up)=>up?s.charAt(0).toUpperCase()+s.slice(1):s;
const allUpper=w=>w.length>1&&w===w.toUpperCase()&&/[A-Z]/.test(w);
function keep(w){return KEEP.test(w)||/:\/\/|^www\.|@|\.(?:uz|org|com|net|io|py|csv|json|md)\b/.test(w)||/^\/?(?:research|web|assets|api|download)\//.test(w)}
// 1995 Latin -> 2026 Latin.
function newLatin(w){
 return w.replace(new RegExp('([OoGg])'+APOS,'g'),(m,l)=>({O:'Ö',o:'ö',G:'Ğ',g:'ğ'})[l])
  .replace(/S[Hh]/g,'Ş').replace(/sh/g,'ş').replace(/C[Hh]/g,'Ç').replace(/ch/g,'ç');
}
// 1995 Latin -> Cyrillic, one word.
function cyrWord(w){
 const lower=w.toLowerCase(),up=w.charAt(0)!==lower.charAt(0),caps=allUpper(w);
 if(CYR_WORDS[lower]){const c=CYR_WORDS[lower];return caps?c.toUpperCase():cap(c,up)}
 // budjet is spelt бюджет in Cyrillic
 let s=lower.replace(/^budjet/,'byudjet').replace(new RegExp('o'+APOS,'g'),'ў').replace(new RegExp('g'+APOS,'g'),'ғ').replace(/[’ʼ]/g,'ъ')
  .replace(/sh/g,'ш').replace(/ch/g,'ч').replace(/yo/g,'ё').replace(/yu/g,'ю').replace(/ya/g,'я');
 // ye -> е; e at the start of a word or after a vowel -> э; ts in loanwords stays тс (Uzbek spelling).
 s=s.replace(/^ye/,'е').replace(/([aoueiаоуиеўэё])ye/g,'$1е').replace(/^e/,'э').replace(/([aoueiаоуиеўэё])e/g,'$1э');  // the vowel before may still be Latin here
 s=s.replace(/[a-z]/g,c=>LAT[c]||c);
 return caps?s.toUpperCase():cap(s,up);
}
// Personal names written as in the passport and in citations (the 2026 alphabet would turn Sh into Ş).
const LATIN_NAMES=new Set(['Shukurov','Shukurova']);
const WORD=/[A-Za-zʻ‘'`’ʼ]+(?:-[A-Za-zʻ‘'`’ʼ]+)*/g;
function convert(text,mode){
 if(mode==='kaa'&&window.KAA)return KAA.display(text);
 if(!text||mode!=='uz'&&mode!=='uzc'||!/[A-Za-z]/.test(text))return text;
 if(text.includes('Ochiq Mahalla'))return text.split('Ochiq Mahalla').map(x=>convert(x,mode)).join('Ochiq Mahalla');  // the project's name stays as registered
 return text.replace(/\S+/g,tok=>{
  if(keep(tok.replace(/^[(“"«]+|[)”"».,;:!?]+$/g,'')))return tok;
  return tok.replace(WORD,w=>{
   if(keep(w)||allUpper(w)&&!UZ_ACR.has(w)&&!/[‘ʻ'`]/.test(w))return w;   // international acronyms (GHSL, QR) stay Latin
   if(mode==='uz'&&LATIN_NAMES.has(w))return w;   // personal names keep their passport spelling
   // A kept name with an Uzbek suffix (OpenStreetMap’da, Excel’ga): the name stays, only the suffix is converted.
   const sfx=w.match(/^(.+?)([’ʼ'])([a-z‘ʻ]*)$/);if(sfx&&keep(sfx[1]))return sfx[1]+sfx[2]+(mode==='uz'?newLatin(sfx[3]):cyrWord(sfx[3]));
   return mode==='uz'?newLatin(w):w.split('-').map(cyrWord).join('-');
  });
 });
}
const SKIP=new Set(['SCRIPT','STYLE','CODE','PRE','TEXTAREA','INPUT']);
const ATTRS=['placeholder','aria-label','title','alt','data-label'];
function skipEl(el){for(let e=el;e&&e!==document.body;e=e.parentElement){if(SKIP.has(e.tagName)||e.getAttribute&&(e.getAttribute('translate')==='no'||e.classList&&(e.classList.contains('leaflet-control-attribution')||e.classList.contains('om-cite'))))return true}return false}
function walk(root,mode){
 if(root.nodeType===3){if(!skipEl(root.parentElement)){const v=convert(root.nodeValue,mode);if(v!==root.nodeValue)root.nodeValue=v}return}
 if(root.nodeType!==1||skipEl(root))return;
 for(const a of ATTRS)if(root.hasAttribute(a)){const v=convert(root.getAttribute(a),mode);if(v!==root.getAttribute(a))root.setAttribute(a,v)}
 const it=document.createTreeWalker(root,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);let n;
 while((n=it.nextNode())){
  if(n.nodeType===3){if(!skipEl(n.parentElement)){const v=convert(n.nodeValue,mode);if(v!==n.nodeValue)n.nodeValue=v}}
  else for(const a of ATTRS)if(n.hasAttribute(a)){const v=convert(n.getAttribute(a),mode);if(v!==n.getAttribute(a))n.setAttribute(a,v)}
 }
}
let busy=false;
function watch(getLang){
 const mode=()=>{const l=getLang();return l==='kaa'?'kaa':l==='uzc'?'uzc':l==='uz'?'uz':null};
 const run=nodes=>{const m=mode();if(!m||busy)return;busy=true;try{for(const n of nodes)walk(n,m)}finally{busy=false}};
 new MutationObserver(recs=>{const nodes=[];for(const r of recs){if(r.type==='characterData')nodes.push(r.target);else if(r.type==='attributes')nodes.push(r.target);else r.addedNodes.forEach(n=>nodes.push(n))}run(nodes)})
  .observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTRS});
 run([document.body]);
 const t=document.title;if(mode())document.title=convert(t,mode());
}
// Search key that ignores the script: 1995 Latin, 2026 Latin, Uzbek or Russian Cyrillic all fold to the same letters
// (Russian spelling writes х for both x and h, к for both k and q, so those pairs fold together).
const FOLD={ә:'a',ү:'u',ө:'o',ң:'n',а:'a',б:'b',в:'v',г:'g',ғ:'g',д:'d',е:'e',ё:'yo',ж:'j',з:'z',и:'i',й:'y',к:'k',қ:'k',л:'l',м:'m',н:'n',о:'o',ў:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'x',ҳ:'x',ц:'s',ч:'ch',ш:'sh',щ:'sh',ъ:'',ы:'i',ь:'',э:'e',ю:'yu',я:'ya',ö:'o',ğ:'g',ş:'sh',ç:'ch'};
function fold(x){return String(x).toLowerCase().replace(/ı/g,'i').replace(/[áǵńóúí]/g,c=>c.normalize('NFD')[0]).replace(/[а-яёўқғҳәүөңöğşç]/g,c=>FOLD[c]??c).replace(/[ʻʼ‘’'`]/g,'').replace(/h/g,'x').replace(/q/g,'k').replace(/ts/g,'s')}
function place(name){
 const local=window.KAA?.display(name);
 return fold(local&&local!==name?name+' '+local:name)
}
// Uzbek Cyrillic to the 1995 Latin alphabet, for texts that arrive in Cyrillic (Open Budget project titles).
// The page's own converter then turns it into the 2026 Latin alphabet where that is the display script.
const C2L={а:'a',б:'b',в:'v',г:'g',д:'d',ж:'j',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'x',ч:'ch',ш:'sh',ы:'i',э:'e',ю:'yu',я:'ya',ё:'yo',ц:'ts',щ:'shch',ў:'o‘',қ:'q',ғ:'g‘',ҳ:'h',ъ:'’',ь:'',ә:'a',ү:'u',ө:'o',ң:'ng'};
function cyrToLatWord(w){
 const lower=w.toLowerCase(),caps=w.length>1&&w===w.toUpperCase();let out='';
 for(let i=0;i<lower.length;i++){const c=lower[i];let r;
  if(c==='е'){const prev=lower[i-1];r=(!prev||'аеёиоуўэюяъ'.includes(prev))?'ye':'e'}else r=C2L[c]??c;
  if(i===0&&w[0]!==lower[0])r=r[0].toUpperCase()+r.slice(1);out+=r}
 return caps?out.toUpperCase():out}
function cyrToLat(text){
 return String(text??'').replace(/[\u0400-\u04FF]+/g,w=>{
  const m=w.match(/^([А-ЯЁЎҚҒҲ]{2,})([а-яёўқғҳъь]+)$/);   // an acronym with a suffix: МФЙда → MFYda
  return m?cyrToLatWord(m[1])+cyrToLatWord(m[2]):cyrToLatWord(w)})}
window.UZS={convert,watch,newLatin,cyrWord,fold,place,cyrToLat};
})();
