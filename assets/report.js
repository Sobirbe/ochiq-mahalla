// Empty parts (null/false) are skipped, never printed as the word "null".
if(!Element.prototype.__omRC){const rc=Element.prototype.replaceChildren;Element.prototype.replaceChildren=function(...k){return rc.apply(this,k.filter(c=>c!=null&&c!==false))};Element.prototype.__omRC=1}
// "Report an error": a small dialog that sends what is wrong, with the mahalla and indicator filled in, to /api/contact
// (topic "error"). Name and e-mail are optional for error reports. Used by the passport and the map.
(function(){
'use strict';
const L=()=>{const q=new URLSearchParams(location.search).get('lang');return ['uz','uzc','ru','en'].includes(q)?q:'uz'};
const tr=(uz,ru,en)=>{const l=L();return l==='ru'?ru:l==='en'?en:uz};
const el=(tag,attrs,...kids)=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs||{})){if(v==null)continue;if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else n.setAttribute(k,v)}
 for(const c of kids.flat())if(c!=null)n.append(c.nodeType?c:document.createTextNode(c));return n};
const KINDS=()=>[['boundary',tr('Chegara yoki joylashuv noto‘g‘ri','Неверная граница или расположение','Wrong boundary or location')],
 ['name',tr('Nomi noto‘g‘ri yoki mahalla birlashtirilgan','Неверное название или махалля объединена','Wrong name, or the mahalla was merged')],
 ['number',tr('Raqam haqiqatga to‘g‘ri kelmaydi','Цифра не соответствует действительности','A figure does not match reality')],
 ['facility',tr('Maktab, bog‘cha yoki tibbiyot muassasasi yo‘q yoki ortiqcha','Школа, детсад или медучреждение отсутствует или лишнее','A school, kindergarten or clinic is missing or wrong')],
 ['words',tr('Atama yoki tarjima tushunarsiz','Термин или перевод непонятен','A term or translation is unclear')],
 ['other',tr('Boshqa','Другое','Other')]];
let dlg=null;
function open(ctx){
 // ctx: {place: 'Yangi Vag‘ashti, Urgut tumani', id: '52', indicator: 'Aholi soni, 1-yanvar' | null, kind: 'number' | null}
 if(dlg)dlg.remove();
 const status=el('p',{class:'om-report-status',role:'status','aria-live':'polite'});
 const kinds=KINDS();
 const sel=el('select',{name:'kind',id:'omReportKind'},kinds.map(([v,l])=>{const o=el('option',{value:v},l);if(v===(ctx.kind||''))o.selected=true;return o}));
 const what=el('textarea',{name:'details',id:'omReportText',rows:'4',maxlength:'3000',required:'',placeholder:tr('Masalan: chegara ko‘chaning narigi tomonidan o‘tadi; bu mahalla 2025-yilda “Navbahor”ga qo‘shilgan.','Например: граница проходит по другой стороне улицы; в 2025 году махалля вошла в «Навбахор».','For example: the boundary runs along the other side of the street; in 2025 this mahalla joined “Navbahor”.')});
 const name=el('input',{name:'name',id:'omReportName',maxlength:'120',autocomplete:'name'});
 const mail=el('input',{name:'email',id:'omReportMail',type:'email',maxlength:'160',autocomplete:'email'});
 const hp=el('input',{name:'website',tabindex:'-1',autocomplete:'off',class:'om-hp','aria-hidden':'true'});
 const send=el('button',{type:'submit',class:'om-btn om-btn-primary'},tr('Yuborish','Отправить','Send'));
 const close=()=>{dlg.close();dlg.remove();dlg=null;if(ctx.returnFocus)ctx.returnFocus.focus()};
 const form=el('form',{class:'om-report-form',method:'dialog'},
  el('h2',{id:'omReportTitle'},tr('Xato haqida xabar berish','Сообщить об ошибке','Report an error')),
  el('p',{class:'om-report-ctx'},[ctx.place,ctx.id?'ID '+ctx.id:null,ctx.indicator].filter(Boolean).join(' · ')),
  el('label',{for:'omReportKind'},tr('Nima noto‘g‘ri?','Что не так?','What is wrong?')),sel,
  el('label',{for:'omReportText'},tr('Batafsil yozing','Опишите подробнее','Describe it')),what,
  el('div',{class:'om-report-who'},
   el('div',null,el('label',{for:'omReportName'},tr('Ismingiz (ixtiyoriy)','Ваше имя (необязательно)','Your name (optional)')),name),
   el('div',null,el('label',{for:'omReportMail'},tr('E-pochta (ixtiyoriy, javob olish uchun)','E-mail (необязательно, для ответа)','E-mail (optional, for a reply)')),mail)),hp,
  el('div',{class:'om-report-actions'},send,el('button',{type:'button',class:'om-btn',onclick:close},tr('Yopish','Закрыть','Close'))),status,
  el('p',{class:'om-fine'},tr('Xabar loyiha muallifiga boradi. Sahifa manzili avtomatik qo‘shiladi; joylashuvingiz yuborilmaydi.','Сообщение получит автор проекта. Адрес страницы добавляется автоматически; ваше местоположение не отправляется.','The message goes to the project author. The page address is added automatically; your location is not sent.')));
 form.addEventListener('submit',async e=>{e.preventDefault();
  if(!what.value.trim()){what.focus();return}
  send.disabled=true;status.textContent='…';
  const kindLabel=kinds.find(k=>k[0]===sel.value)[1];
  const body={topic:'error',name:name.value.trim(),email:mail.value.trim(),website:hp.value,lang:L(),page:(location.pathname+location.search).slice(0,200),
   message:`[${[ctx.place,ctx.id?'ID '+ctx.id:null,ctx.indicator].filter(Boolean).join(' · ')}]\n${kindLabel}\n\n${what.value.trim()}`};
  // Static version: no server to receive the message, so it opens as an e-mail for the visitor to send.
  if(window.OM_STATIC){location.href='mailto:s.shukurov@imrs.uz?subject='+encodeURIComponent('Ochiq Mahalla: '+kindLabel)+'&body='+encodeURIComponent((body.message+'\n\n'+body.page).slice(0,1500));
   send.disabled=false;status.textContent=tr('Pochta dasturingizda xat ochiladi — uni yuboring. Ochilmasa, s.shukurov@imrs.uz manziliga yozing.','Откроется письмо в почтовой программе — отправьте его. Если не открылось, напишите на s.shukurov@imrs.uz.','An e-mail should open in your mail app: press send. If it does not, write to s.shukurov@imrs.uz.');return}
  try{const r=await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const j=await r.json();
   if(j.ok){form.replaceChildren(el('h2',null,tr('Rahmat!','Спасибо!','Thank you!')),el('p',null,tr('Xabaringiz qabul qilindi. Ma’lumotlar tekshirib, tuzatiladi.','Сообщение получено. Мы проверим и исправим данные.','Your report was received. We will check and correct the data.')),
     el('div',{class:'om-report-actions'},el('button',{type:'button',class:'om-btn om-btn-primary',onclick:close},tr('Yopish','Закрыть','Close'))));form.querySelector('button').focus();return}
   status.textContent=j.error==='rate'?tr('Juda ko‘p xabar yuborildi. Birozdan keyin qayta urinib ko‘ring.','Слишком много сообщений. Повторите позже.','Too many messages. Please try again later.'):tr('Yuborib bo‘lmadi: e-pochta manzilini tekshiring.','Не удалось отправить: проверьте e-mail.','Could not send: check the e-mail address.')}
  catch{status.textContent=tr('Yuborib bo‘lmadi. s.shukurov@imrs.uz manziliga yozing.','Не удалось отправить. Напишите на s.shukurov@imrs.uz.','Could not send. Please write to s.shukurov@imrs.uz.')}
  send.disabled=false});
 if(window.OM_STATIC)form.querySelector('.om-report-who').remove(); // the visitor's own e-mail carries name and address
 dlg=el('dialog',{class:'om-report','aria-labelledby':'omReportTitle'},form);
 dlg.addEventListener('cancel',e=>{e.preventDefault();close()});
 document.body.append(dlg);dlg.showModal();what.focus();
}
window.OMReport={open,label:()=>tr('Xato haqida xabar berish','Сообщить об ошибке','Report an error')};
})();
