import {bindDateInput} from './date-input.mjs?v=15';
import {parseBirth,calculate} from './demo-engine.mjs';
import {readings} from './demo-content.mjs';
import {talents,money,desires,relationships} from './demo-expanded.mjs';
import {chartTemplate} from './demo-template.mjs';
const $=id=>document.getElementById(id),form=$('demo-form'),input=$('birth-date'),result=$('demo-result'),error=$('demo-error'),dialog=$('chart-dialog');let imageUrl='',currentPoints=null;
function clearResult(){currentPoints=null;resetTopic();result.hidden=true;$('demo-status').textContent='';if(imageUrl){URL.revokeObjectURL(imageUrl);imageUrl='';}$('download-chart').removeAttribute('href');$('personal-chart').replaceChildren();$('chart-large').replaceChildren();}
bindDateInput(input);
input.addEventListener('input',()=>{error.textContent='';input.removeAttribute('aria-invalid');clearResult();});
form.addEventListener('submit',event=>{
 event.preventDefault();clearResult();error.textContent='';
 let birth;try{birth=parseBirth(input.value);}catch(e){error.textContent=e.message;input.setAttribute('aria-invalid','true');input.focus();return;}
 input.removeAttribute('aria-invalid');input.value=birth.label;
 const p=calculate(birth),entry=readings[p.А];
 if(!entry){error.textContent='Для этой позиции пока нет проверенного текста. Попробуйте позже.';return;}
 $('result-date').textContent=birth.label;$('centre-number').textContent=p.А;$('energy-title').textContent=`Энергия ${p.А} · ${entry[0]}`;
 $('energy-resource').textContent=`В центре вашей карты — энергия ${p.А}. Её сильная сторона: ${lower(entry[1])} Вспомните, в каких ситуациях вы замечаете это за собой.`;
 $('energy-difficulty').textContent=`Что может мешать: ${lower(entry[2])} Отметьте, что вам знакомо, а что совсем не похоже на ваш опыт.`;
 currentPoints=p;renderPersonality(p);
 // Template contains trusted static SVG; all substituted values are validated integers.
 const chart=chartTemplate.replace(/\{\{([^}]+)\}\}/g,(_,key)=>{if(!Number.isInteger(p[key]))throw Error('Missing diagram position');return String(p[key]);});
 $('personal-chart').innerHTML=chart;$('chart-large').innerHTML=chart;
 imageUrl=URL.createObjectURL(new Blob([chart],{type:'image/svg+xml'}));$('download-chart').href=imageUrl;
 const rows=[['День рождения',`${birth.d} → ${p.Б}`],['Месяц рождения',`${birth.m} → ${p.В}`],['Год рождения',`${String(birth.y).split('').join(' + ')} → ${p.Г}`],['Нижняя точка',`${p.Б} + ${p.В} + ${p.Г} = ${p.Б+p.В+p.Г} → ${p.Д}`],['Центр матрицы',`${p.Б} + ${p.В} + ${p.Г} + ${p.Д} = ${p.Б+p.В+p.Г+p.Д} → ${p.А}`]];
 $('calculation-steps').replaceChildren();for(const [label,value]of rows){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;$('calculation-steps').append(dt,dd);}
 result.hidden=false;$('demo-status').textContent='Готово. Карта и расшифровка появились ниже.';$('result-title').focus({preventScroll:true});result.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
});

const lower=text=>text.charAt(0).toLocaleLowerCase('ru')+text.slice(1);
function resetTopic(){
 $('topic-content').hidden=true;$('topic-status').textContent='';
 for(const key of ['money','relationships'])$('topic-'+key).setAttribute('aria-pressed','false');
}
function renderPersonality(p){
 $('outer-number').textContent=`Б · Энергия ${p.Б}`;
 $('outer-resource').textContent=`Во внешнем проявлении энергия ${p.Б} читается так: ${lower(readings[p.Б][1])}`;
 $('outer-difficulty').textContent=`Когда эти качества мешают: ${lower(readings[p.Б][2])}`;
 $('talent-number').textContent=`В · Энергия ${p.В}`;$('talent-description').textContent=talents[p.В];
 $('personality-connection').textContent=`В центре вашей карты — тема «${readings[p.А][0]}» (${p.А}). Рядом с ней внешнее проявление «${readings[p.Б][0]}» (${p.Б}) показывает другую сторону: как эти качества могут быть заметны в контакте с людьми. Главный талант (${p.В}) добавляет направление, в котором способности могут выражаться в деле. Центр, поведение среди людей и талант не обязаны выглядеть одинаково.`;
 const vals=[p.А,p.Б,p.В],repeated=[...new Set(vals.filter((v,i)=>vals.indexOf(v)!==i))];
 let pattern='Эти три позиции дают начало общей картине. Сопоставляйте их по ролям: что поддерживает вас изнутри, что проявляется в общении и что вы любите делать. Само различие чисел ещё не означает внутреннего конфликта.';
 if(repeated.length)pattern=`Энергия ${repeated[0]} повторяется в этих позициях. Тема «${readings[repeated[0]][0]}» появляется сразу в нескольких ролях, поэтому в чтении карты ей уделяют дополнительное внимание. Повторение не доказывает ни силу способности, ни наличие затруднения — это проверяется вашим опытом.`;
 else if(vals.includes(6)&&vals.includes(9))pattern='В этих позициях соседствуют темы 6 и 9: контакт, красота и общение — рядом с глубиной и уединением. В символическом чтении это разные потребности, которым важно найти своё место; желание побыть в тишине может соседствовать с интересом к людям.';
 else if(vals.includes(7)&&vals.includes(14))pattern='В этих позициях соседствуют темы 7 и 14: движение к цели — рядом с неторопливостью и чувством меры. В символическом чтении это различие темпа: важно сопоставлять стремление действовать с потребностью сохранять равновесие.';
 $('personality-pattern').textContent=pattern;
}
function renderTopic(key){
 if(!currentPoints)return;
 if($('topic-'+key).getAttribute('aria-pressed')==='true'){resetTopic();return;}
 const p=currentPoints,isMoney=key==='money';
 for(const k of ['money','relationships'])$('topic-'+k).setAttribute('aria-pressed',String(k===key));
 const entry=isMoney?p.Г1:p.Д1,second=isMoney?p.Л:p.И,third=p.К;
 $('topic-entry-number').textContent=`${isMoney?'Г1':'Д1'} · Энергия ${entry}`;
 $('topic-entry-title').textContent=isMoney?'Вход в денежную линию':'Вход в линию отношений';
 $('topic-definition').textContent=isMoney?'Эту точку читают как символический подход к реализации и ресурсам: какие качества могут поддерживать движение, а какие — затруднять его. Само число не определяет доход.':'Эта точка описывает символическую тему ожиданий от близости и общения. Речь идёт о ваших возможных желаниях, в том числе в дружеских связях, а не о качествах конкретного партнёра.';
 $('topic-entry-text').textContent=isMoney?money[entry][0]:desires[entry];
 $('topic-entry-caution').textContent=isMoney?`Обратная сторона этой позиции: ${lower(money[entry][2])}`:'Желание, способ общения и образ близкого человека — разные вещи. Поэтому посмотрим ещё на две точки: они уточняют контекст входа.';
 $('topic-second-number').textContent=`${isMoney?'Л':'И'} · Энергия ${second}`;
 $('topic-second-title').textContent=isMoney?'Точка прибыли: где применить способности':'Точка взаимоотношений: как налаживать контакт';
 $('topic-second-text').textContent=isMoney?money[second][1]:relationships[second][0];
 $('topic-third-number').textContent=`К · Энергия ${third}`;
 $('topic-third-title').textContent=isMoney?'Общая точка: что может затруднять реализацию':'Точка дуала: символические качества партнёрства';
 $('topic-third-text').textContent=isMoney?money[third][2]:`${relationships[third][1]} Это образ качеств внутри системы, а не описание человека, который обязательно встретится или уже находится рядом.`;
 $('topic-connection').textContent=isMoney?`В этой линии вход ${entry} связан с темой «${readings[entry][0]}», а точка прибыли ${second} — с темой «${readings[second][0]}». Первая помогает рассмотреть подход к делу, вторая — применение способностей. Общая точка ${third} добавляет возможное затруднение, которое следует сопоставить с реальной ситуацией. Читать только прибыль без входа и общей точки означало бы потерять часть контекста.`:`Вход ${entry} раскрывает ожидания, точка ${second} — способы сближения, а точка ${third} — символические качества партнёрства. Поэтому желание близости здесь рассматривается вместе со способом её создавать. Эти значения не позволяют сделать вывод о намерениях другого человека или о совместимости с ним.`;
 if(entry===second||entry===third||second===third)$('topic-connection').textContent+=' В линии есть повторение энергии: одна тема рассматривается с разных сторон, с учётом значения каждой позиции.';
 $('topic-limit').textContent=isMoney?'Это фрагмент символического чтения, а не рекомендация менять профессию, инвестировать или ожидать определённого заработка. Для решений важны ваши навыки, обстоятельства и реальные возможности.':'Это чтение вашей индивидуальной линии. Совместимость с конкретным человеком рассматривается отдельно по двум датам и контексту отношений.';
 $('topic-content').hidden=false;$('topic-status').textContent=`Открыта тема «${isMoney?'Деньги':'Отношения'}». Разбор — под кнопками.`;
}
for(const key of ['money','relationships'])$('topic-'+key).addEventListener('click',()=>renderTopic(key));

$('zoom-chart').addEventListener('click',()=>dialog.showModal());$('close-chart').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});

form.querySelector('button[type=submit]').disabled=false;
