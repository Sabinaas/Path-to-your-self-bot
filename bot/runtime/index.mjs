// Railway Function: Telegram Stars orders and independent website UZS orders.
import { Database } from 'bun:sqlite';
import { existsSync, unlinkSync } from 'node:fs';
import { createHash, timingSafeEqual, randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';

const E = Bun.env;
let ready = false;
let webHandler=null;
Bun.serve({ port: Number(E.PORT || 3000), fetch(req) {
  if (new URL(req.url).pathname.startsWith('/web/')) return webHandler?webHandler(req):new Response('Unavailable',{status:503});
  if (new URL(req.url).pathname !== '/health') return new Response('Not found', {status:404});
  return Response.json({ready}, {status:ready ? 200 : 503});
}});
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const hash = text => createHash('sha256').update(text).digest('hex');
function claimAllowed(message, existing, code, now=Date.now()) {
  const expected=E.ADMIN_SETUP_HASH || '';
  const actual=hash(code);
  return !existing && message.chat.type === 'private' && !message.from.is_bot &&
    message.chat.id === message.from.id &&
    (message.from.username || '').toLowerCase() === (E.ADMIN_USERNAME || '').toLowerCase() &&
    now < Date.parse(E.ADMIN_SETUP_EXPIRES || '') && expected.length===64 &&
    timingSafeEqual(Buffer.from(expected),Buffer.from(actual));
}
async function api(method, payload={}) {
  let response;
  try {
    response=await fetch(`https://api.telegram.org/bot${E.TELEGRAM_BOT_TOKEN}/${method}`,{
      method:'POST', headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),
      signal:AbortSignal.timeout(method==='answerPreCheckoutQuery'?8000:15000)
    });
  } catch { throw new Error('telegram_network'); }
  const result=await response.json();
  if (!result.ok) {
    if(method==='refundStarPayment' && String(result.description).includes('CHARGE_ALREADY_REFUNDED')) return true;
    const error=new Error('telegram_api');
    error.status=result.error_code;
    error.retryAfter=result.parameters?.retry_after;
    throw error;
  }
  return result.result;
}
const menu={keyboard:[['Заказать разбор','Мой заказ'],['Что входит в разбор','Бесплатное демо'],['Оставить отзыв','Помощь']],resize_keyboard:true};
const keys=(...rows)=>({keyboard:rows.map(r=>Array.isArray(r)?r:[r]),resize_keyboard:true});
const SUPPORT_TOPICS=['Не получается оплатить','Не скачивается разбор','Разбор не пришёл','Другой вопрос'];
const SUPPORT_CONTACT_KEYS={keyboard:[[{text:'Поделиться своим номером',request_contact:true}],['/cancel']],resize_keyboard:true,one_time_keyboard:true};
function supportPhone(value){const raw=String(value||'').trim(),digits=raw.replace(/\D/g,'');return /^\+?[\d\s()-]+$/.test(raw)&&digits.length>=10&&digits.length<=15?'+'+digits:null;}
function supportSummary(o){return `🆘 SUPPORT · ${o.id}\nКлиент: ${o.data.name}\nКонтакт: ${o.data.contact||'не указан в старом обращении'}\nTelegram: ${o.data.username?'@'+o.data.username:'без публичного имени'} (ID ${o.user})\nТема: ${o.data.topic||'Вопрос'}\n\n${o.data.question}\n\nОтветить через бота:\n/reply ${o.id} текст`;}
const FEEDBACK_INVITE='Когда прочитаешь разбор, напиши, как тебе 🤍\n\nЧто оказалось полезным? Что вызвало вопросы или совсем не совпало с твоим опытом? Мне важны твои настоящие впечатления.\n\nМожно несколько строк, можно голосом. Красиво формулировать необязательно — здесь не экзамен по сочинению 🙂\n\nНажми «Оставить отзыв» или /feedback. Разрешение на публикацию спросим отдельно.\nСабина';
const permissions={pending:'НЕ ПУБЛИКОВАТЬ — разрешение не получено',private:'ТОЛЬКО ДЛЯ САБИНЫ — НЕ ПУБЛИКОВАТЬ',anonymous:'АНОНИМНО: без имени, фото и ника; голос не публиковать, только обезличенную расшифровку',named:'С РАЗРЕШЁННЫМ ИМЕНЕМ: текст или расшифровка; без фото, ника и записи голоса'};
const TERMS='Разбор «Путь к себе» — индивидуальная интерпретация символической системы Матрица судьбы. Это не научная диагностика и не гарантированный прогноз.\n\nHTML и PDF отправляются сюда в течение 24 часов после оплаты. Подарочное оформление включено. Совместимость — дополнение в контексте основного человека, не отдельный разбор.\n\nДо 10 декабря 2026 включительно: 510 ⭐, с 11 декабря: 820 ⭐. Каждый дополнительный взрослый: +102 ⭐. Итог показывается перед оплатой. Счёт действителен 30 минут, но не позднее окончания акции.\n\nЕсли есть ошибка, задержка или нужен возврат, напиши /paysupport. Обращение получит Сабина; поддержка Telegram не рассматривает вопросы по нашим разборам. При невозможности выполнить заказ вернём оплату Stars.\n\nЗаказ оформляет совершеннолетний. Для данных другого человека необходимо его согласие. Подарок отправляется покупателю. /privacy — обработка данных.';
const PRIVACY='Для заказа сохраняем Telegram ID, имя, дату рождения, пожелания, данные добавленных взрослых, сумму, статус оплаты и идентификатор платежа. Эти данные нужны Сабине для подготовки и доставки разбора.\n\nАнкеты хранятся в зашифрованном виде на сервере Railway; сообщения и файлы проходят через Telegram. Доступ к заказам есть у владельца проекта. Не присылай паспорт, реквизиты карты или сведения о здоровье.\n\nНеоплаченные черновики удаляются через 7 дней, данные выполненных и возвращённых заказов — через 90 дней после завершения. Резервные копии обновляются в течение 7 дней. Минимальная запись об оплате сохраняется для обработки возвратов. Для обращения в поддержку сохраняем обязательный номер телефона, Telegram ID, имя, тему и описание проблемы на 90 дней; Сабина использует их для ответа. Перед отправкой бот показывает контакт и описание для проверки. Отзывы (текст или идентификатор голосового сообщения) сохраняются для обратной связи на 90 дней. Публикация в Instagram — только по отдельному разрешению; голос публиковать не будем, можно использовать только расшифровку. При подключении заказа сайта сохраняем Telegram ID для уведомлений и отправки HTML/PDF; сообщения по этому заказу доступны и на сайте. Отключить связь: /webdisconnect НОМЕР или на личной странице. Отозвать разрешение на отзыв: /reviewprivacy. Запросить удаление или задать вопрос можно через /support. Для заказа на другого человека подтвердите его согласие.';
function price(count,now=Date.now()){return (now<Date.parse('2026-12-11T00:00:00+05:00')?510:820)+102*count;}
function validDOB(value,now=new Date()){
 const m=/^(\d{2})\.(\d{2})\.(\d{4})$/.exec(value);if(!m)return false;
 const [d,mo,y]=m.slice(1).map(Number), date=new Date(Date.UTC(y,mo-1,d));
 const today=new Date(now.getTime()+5*3600000);const limit=new Date(Date.UTC(today.getUTCFullYear()-18,today.getUTCMonth(),today.getUTCDate()));
 return y>=1900&&date.getUTCFullYear()===y&&date.getUTCMonth()===mo-1&&date.getUTCDate()===d&&date<=limit;
}
function paymentMatches(o,p,user){return !!o&&String(o.user)===String(user)&&p.currency==='XTR'&&p.total_amount===o.amount&&p.invoice_payload===o.id;}
function checkoutAllowed(o,q,now=Date.now()){return paymentMatches(o,q,q.from.id)&&['invoice','checkout'].includes(o.status)&&now<o.expires;}
function summary(o){const d=o.data;return `Заказ ${o.id}\nДля: ${d.name}, ${d.dob}\n${d.people.map((p,i)=>`${i+1}. ${p.name}, ${p.dob} — ${p.relation}`).join('\n')}\nПодарок: ${d.gift||'нет'}\nПожелания: ${d.question||'нет'}\nHTML + PDF • 24 часа после оплаты\nСтоимость: ${o.amount} ⭐`;}
async function run(){
 if(!E.TELEGRAM_BOT_TOKEN||!existsSync('/data')||!/^[a-f0-9]{64}$/i.test(E.DATA_KEY||''))throw Error('configuration');
 const key=Buffer.from(E.DATA_KEY,'hex');
 function pack(v){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv);const body=Buffer.concat([c.update(JSON.stringify(v),'utf8'),c.final()]);return Buffer.concat([iv,c.getAuthTag(),body]).toString('base64');}
 function unpack(v){const b=Buffer.from(v,'base64'),c=createDecipheriv('aes-256-gcm',key,b.subarray(0,12));c.setAuthTag(b.subarray(12,28));return JSON.parse(Buffer.concat([c.update(b.subarray(28)),c.final()]).toString());}
 const db=new Database('/data/bot.sqlite',{create:true});
 db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY,body TEXT NOT NULL,updated INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,body TEXT NOT NULL,updated INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS charges(id TEXT PRIMARY KEY,order_id TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS outbox(id TEXT PRIMARY KEY,body TEXT NOT NULL,tries INTEGER NOT NULL DEFAULT 0,next_at INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS feedback(id TEXT PRIMARY KEY,body TEXT NOT NULL,updated INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS weborders(id TEXT PRIMARY KEY,body TEXT NOT NULL,updated INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS webkeys(token_hash TEXT PRIMARY KEY,id TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS webtransfers(ref_hash TEXT PRIMARY KEY,order_id TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS handled(id INTEGER PRIMARY KEY);`);
 const get=k=>db.query('SELECT value FROM settings WHERE key=?').get(k)?.value;
 const put=(k,v)=>db.query('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k,String(v));
 const read=(t,id)=>{const r=db.query(`SELECT body FROM ${t} WHERE id=?`).get(String(id));return r?unpack(r.body):null;};
 const save=(t,id,obj)=>db.query(`INSERT INTO ${t} VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body,updated=excluded.updated`).run(String(id),pack(obj),Date.now());
 const session=(id,obj)=>save('sessions',id,obj);const clear=id=>db.query('DELETE FROM sessions WHERE id=?').run(String(id));
 const order=id=>read('records',id);const storeOrder=o=>save('records',o.id,o);
 const all=()=>db.query('SELECT body FROM records ORDER BY updated DESC').all().map(r=>unpack(r.body));
 const owner=get('admin_id');if(!owner)throw Error('administrator_missing');
 async function send(chat,text,k=menu){return api('sendMessage',{chat_id:chat,text,reply_markup:k});}
 function queue(id,chat,text){db.query('INSERT OR IGNORE INTO outbox(id,body) VALUES(?,?)').run(id,pack({chat,text}));}
 async function flush(){const rows=db.query('SELECT * FROM outbox WHERE next_at<=? ORDER BY rowid LIMIT 2').all(Date.now());for(const r of rows){const v=unpack(r.body);try{
  if(v.web){const o=webRead(v.web);if(!o||o.telegram?.id!==String(v.chat)||o.telegram.version!==v.version||o.tgSent?.[v.event]||(v.document&&o.status!=='delivered')){db.query('DELETE FROM outbox WHERE id=?').run(r.id);continue;}}
  if(v.document)await api('sendDocument',{chat_id:v.chat,document:v.document,caption:v.text});else if(v.voice)await api('sendVoice',{chat_id:v.chat,voice:v.voice,caption:v.text});else await send(v.chat,v.text);
  if(v.web){const o=webRead(v.web);if(o?.telegram?.version===v.version){o.tgSent={...o.tgSent,[v.event]:Date.now()};delete o.tgBlocked;webSave(o);}}
  db.query('DELETE FROM outbox WHERE id=?').run(r.id);
 }catch(e){if(v.web&&e.status===403){const o=webRead(v.web);if(o?.telegram?.version===v.version){o.tgBlocked=true;webSave(o);}db.query('DELETE FROM outbox WHERE id=?').run(r.id);continue;}db.query('UPDATE outbox SET tries=tries+1,next_at=? WHERE id=?').run(Date.now()+Math.min(3600000,30000*2**Math.min(r.tries,7)),r.id);console.log('NOTICE_RETRY');}}}

 const me=await api('getMe');if(me.username?.toLowerCase()!=='marixmapbot')throw Error('unexpected_bot_identity');
 if((await api('getWebhookInfo')).url)throw Error('existing_webhook_requires_review');
  await api('setMyCommands',{commands:[{command:'start',description:'Главное меню'},{command:'order',description:'Оформить разбор'},{command:'orders',description:'Мои заказы'},{command:'feedback',description:'Оставить отзыв'},{command:'reviewprivacy',description:'Изменить разрешение на отзыв'},{command:'help',description:'Связаться с поддержкой'},{command:'support',description:'Связаться с поддержкой'},{command:'paysupport',description:'Вопрос по оплате или возврату'},{command:'terms',description:'Условия заказа'},{command:'privacy',description:'Обработка данных'},{command:'cancel',description:'Выйти из анкеты'},{command:'admin',description:'Панель владельца'}]});
 const webAll=()=>db.query('SELECT body FROM weborders ORDER BY updated DESC').all().map(r=>unpack(r.body));
 const webRead=id=>read('weborders',id),webSave=o=>save('weborders',o.id,o);
 const webStatusText=o=>({awaiting_transfer:'Заказ оформлен',payment_review:'Оплата проверяется',paid:'Оплата подтверждена. Разбор готовится',delivered:'Разбор готов',refunded:'Возврат отмечен как выполненный'}[o.status]||o.status);
 function webNotify(o,event,text,document=null){
  if(!o.telegram||o.tgSent?.[event])return;
  const id=`wtg-${o.id}-${o.telegram.version}-${event}`;
  db.query('INSERT OR IGNORE INTO outbox(id,body) VALUES(?,?)').run(id,pack({chat:o.telegram.id,text,document,web:o.id,version:o.telegram.version,event}));
 }
 function webSync(o){
  webNotify(o,'status-'+o.status,`Заказ ${o.id}\n${webStatusText(o)}${o.due?'\nСрок: '+new Date(o.due).toLocaleString('ru-RU',{timeZone:'Asia/Tashkent'})+' (Ташкент)':''}\n/webstatus ${o.id} — статус\n/webpage ${o.id} — личная страница\n/webmessage ${o.id} текст — написать Сабине`);
  if(o.status==='delivered'&&o.files){for(const ext of ['html','pdf'])if(o.files[ext])webNotify(o,'file-'+ext,`Заказ ${o.id} · Ваш разбор ${ext.toUpperCase()}`,o.files[ext].id);}
 }
 function dropTelegram(o){delete o.telegram;delete o.tgLink;delete o.tgAccessHash;delete o.tgSent;delete o.tgBlocked;webSave(o);}
 async function webCustomer(t,m,uid){
  const start=/^\/start link_([a-f0-9]{40})$/.exec(t);
  if(start){
   const h=hash(start[1]),o=webAll().find(x=>x.tgLink?.hash===h&&x.tgLink.expires>Date.now());
   if(!o||o.telegram){await send(uid,'Ссылка подключения истекла или уже использована. Создай новую на личной странице заказа.');return true;}
   if(o.tgLink.candidate&&o.tgLink.candidate.id!==uid){await send(uid,'Для этой ссылки уже выбран аккаунт. Создай новую ссылку на странице заказа.');return true;}
   o.tgLink.candidate={id:uid,name:clean(m.from.first_name||'Покупатель'),username:clean(m.from.username||'')};webSave(o);
   await send(uid,`Остался один шаг: вернись на личную страницу заказа ${o.id}, нажми «Обновить статус» и подтверди свой Telegram-аккаунт. После этого сюда будут приходить статусы и готовые HTML/PDF. До подтверждения данные заказа сюда не отправляются.`);return true;
  }
  if(t==='/webordersmine'){const rows=webAll().filter(o=>o.telegram?.id===uid);await send(uid,rows.map(o=>`${o.id} — ${webStatusText(o)}\n/webstatus ${o.id}\n/webpage ${o.id}`).join('\n\n')||'Привязанных заказов сайта пока нет.');return true;}
  if(!/^\/web(status|page|message|disconnect) /.test(t))return false;
  const [,cmd,id,body]=/^\/web(\w+) (\S+)(?: ([\s\S]*))?$/.exec(t)||[],o=webRead(id);
  if(!o||o.telegram?.id!==uid){await send(uid,'Заказ не привязан к этому Telegram-аккаунту.');return true;}
  if(cmd==='disconnect'){dropTelegram(o);await send(uid,'Telegram отключён от заказа '+id+'. Личная ссылка, выданная на сайте при оформлении, продолжает работать.');return true;}
  if(cmd==='page'){
   const token=randomBytes(32).toString('hex');o.tgAccessHash=hash(token);webSave(o);
   await send(uid,`Личная страница заказа ${id}:\nhttps://path-to-yourself.uz/order#${id}.${token}\n\nНе передавай эту ссылку другим. Исходная ссылка сайта тоже работает. При повторном запросе /webpage прежняя ссылка из Telegram заменяется новой.`);return true;
  }
  if(cmd==='status'){await send(uid,`${id}: ${webStatusText(o)}${o.due?'\nСрок: '+new Date(o.due).toLocaleString('ru-RU',{timeZone:'Asia/Tashkent'}):''}\n/webpage ${id} — личная страница\n/webmessage ${id} текст — написать Сабине\n/webdisconnect ${id} — отключить Telegram`);webSync(o);return true;}
  if(cmd==='message'){
   if(!body||body.length>1000){await send(uid,'Напиши /webmessage '+id+' и текст до 1000 символов.');return true;}
   if(o.lastMessage&&Date.now()-o.lastMessage<30000){await send(uid,'Подожди 30 секунд перед следующим сообщением.');return true;}
   if(o.messages.length>=50){await send(uid,'Лимит переписки достигнут. /support — обратиться к Сабине.');return true;}
   o.messages.push({from:'Вы',text:body,at:Date.now()});o.lastMessage=Date.now();webSave(o);queue('web-tg-msg-'+uSafeId(m,uid),owner,'Сообщение по '+id+'\n'+body+'\n/webreply '+id+' текст');await send(uid,'Сообщение передано Сабине и сохранено на личной странице заказа.');return true;
  }
  return true;
 }
 const uSafeId=(m,uid)=>uid+'-'+m.message_id;
 const sumPrice=(n,now=Date.now())=>(now<Date.parse('2026-12-11T00:00:00+05:00')?110000:177000)+22000*n;
 const webSummary=o=>`Заказ сайта ${o.id}\n${o.data.buyer} → ${o.data.name}, ${o.data.dob}\n${o.data.people.map(p=>p.name+', '+p.dob+' — '+p.relation).join('\n')}\nПодарок: ${o.data.gift?.slice(0,200)||'нет'}\nВопрос: ${o.data.question?.slice(0,300)||'нет'}\nКонтакт: ${o.data.contact||'личная страница заказа'}\nСумма: ${o.amount} сум\nСтатус: ${o.status}\nПеревод: ${o.paymentNote||'не заявлен'}\n${o.due?'Срок: '+new Date(o.due).toLocaleString('ru-RU',{timeZone:'Asia/Tashkent'}):''}\n/webview ${o.id}`;
 const clean=(v,max=80)=>typeof v==='string'&&v.trim().length<=max?v.trim():'';
 function webData(b){
  const d=b.data||{},people=d.people;
  if(b.consent!==true||!clean(d.buyer)||!clean(d.name)||!validDOB(d.dob)||!Array.isArray(people)||people.length>10)throw Error('Проверьте имя, дату рождения и согласие.');
  if(!people.every(p=>clean(p.name)&&validDOB(p.dob)&&clean(p.relation,100)))throw Error('Проверьте данные дополнительных людей. Разбор — для взрослых от 18 лет.');
  if((d.question||'').length>1500||(d.gift||'').length>800||(d.contact||'').length>150)throw Error('Слишком длинное поле.');
  if(!supportPhone(d.contact))throw Error('Укажите номер телефона с кодом страны: от 10 до 15 цифр.');
  return {buyer:clean(d.buyer),name:clean(d.name),dob:d.dob,people:people.map(p=>({name:clean(p.name),dob:p.dob,relation:clean(p.relation,100)})),question:clean(d.question||'',1500),gift:clean(d.gift||'',800),contact:clean(d.contact||'',150)};
 }
 const limits=new Map();
 function limited(req){const ip=req.headers.get('x-forwarded-for')?.split(',')[0]||'unknown',k=hash(ip),now=Date.now();if(limits.size>5000)for(const [key,v] of limits)if(v.until<now)limits.delete(key);const old=limits.get(k);const v=old&&old.until>now?old:{count:0,until:now+60000};v.count++;limits.set(k,v);return v.count>90;}
 async function smallJSON(req){const reader=req.body?.getReader();if(!reader)throw Error('Нет данных.');let size=0,chunks=[];for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>16000){await reader.cancel();throw Error('Слишком много данных.');}chunks.push(Buffer.from(value));}return JSON.parse(Buffer.concat(chunks).toString('utf8'));}
 webHandler=async req=>{
  const origin=req.headers.get('origin')||'',allowed=['https://path-to-yourself.uz','https://www.path-to-yourself.uz','https://put-k-sebe-matrix.sabinams.chatgpt.site'];
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Vary':'Origin'};
  if(allowed.includes(origin))Object.assign(headers,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Content-Type, Authorization','Access-Control-Allow-Methods':'POST, OPTIONS'});
  const json=(body,status=200)=>Response.json(body,{status,headers});
  if(origin&&!allowed.includes(origin))return json({error:'Недоступный источник запроса.'},403);
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(req.method!=='POST')return json({error:'Метод недоступен.'},405);
  if(limited(req))return json({error:'Слишком много запросов. Подождите минуту.'},429);
  try{
   const b=await smallJSON(req),path=new URL(req.url).pathname;
   const token=req.headers.get('authorization')?.replace(/^Bearer /,'')||'';
   if(!/^[a-f0-9]{64}$/.test(token))return json({error:'Нет ключа заказа. Откройте сохранённую личную ссылку.'},401);
   if(path==='/web/create'){
    if(E.SUM_ORDERS_OPEN!=='true'||!E.SUM_CARD)return json({error:'Приём заказов временно приостановлен.'},503);
    const tokenHash=hash(token),existing=db.query('SELECT id FROM webkeys WHERE token_hash=?').get(tokenHash);
    if(existing)return json({id:existing.id,recovered:true});
    if(db.query('SELECT count(*) AS n FROM weborders WHERE updated>?').get(Date.now()-60000).n>=20)return json({error:'Сейчас много заявок. Попробуйте через минуту.'},429);
    const data=webData(b),now=Date.now(),amount=sumPrice(data.people.length);
    if(b.expectedAmount!==amount)return json({error:'Стоимость обновилась. Проверьте сумму и подтвердите заново.',amount},409);
    const id='W'+randomBytes(6).toString('hex'),o={id,tokenHash,data,amount,status:'awaiting_transfer',created:now,expires:Math.min(now+86400000,now<Date.parse('2026-12-11T00:00:00+05:00')?Date.parse('2026-12-11T00:00:00+05:00'):Infinity),consentAt:now,messages:[]};
    db.transaction(()=>{webSave(o);db.query('INSERT INTO webkeys VALUES(?,?)').run(tokenHash,id);})();
    queue('web-new-'+id,owner,webSummary(o)+'\n\nНовая заявка сайта. Платёж ещё не заявлен.');return json({id});
   }
   const o=webRead(b.id);if(!o||(o.tokenHash!==hash(token)&&o.tgAccessHash!==hash(token)&&o.detachedAccessHash!==hash(token)))return json({error:'Заказ не найден или неверный ключ доступа.'},404);
   if(path==='/web/telegram-link'){
    if(o.telegram)return json({error:'Telegram уже подключён. Сначала отключите его, если хотите сменить аккаунт.'},409);
    const nonce=randomBytes(20).toString('hex');o.tgLink={hash:hash(nonce),expires:Date.now()+600000};webSave(o);
    return json({url:'https://t.me/MarixmapBot?start=link_'+nonce,expires:o.tgLink.expires});
   }
   if(path==='/web/telegram-confirm'){
    if(o.telegram)return json({ok:true});
    if(!o.tgLink?.candidate||o.tgLink.expires<Date.now()||b.candidateId!==o.tgLink.candidate.id)return json({error:'Подключение истекло или аккаунт изменился. Обновите статус и начните заново.'},409);
    o.telegram={...o.tgLink.candidate,version:randomBytes(8).toString('hex'),connectedAt:Date.now()};delete o.tgLink;delete o.tgBlocked;o.tgSent={};webSave(o);webSync(o);return json({ok:true});
   }
   if(path==='/web/telegram-disconnect'){const newToken=o.tgAccessHash===hash(token)?randomBytes(32).toString('hex'):null;dropTelegram(o);if(newToken){o.detachedAccessHash=hash(newToken);webSave(o);}return json({ok:true,...(newToken?{token:newToken}:{})});}
   if(path==='/web/telegram-retry'){
    if(o.telegram){delete o.tgBlocked;webSave(o);webSync(o);}return json({ok:true});
   }
   if(path==='/web/status'){
    const expired=o.status==='awaiting_transfer'&&Date.now()>o.expires;
    return json({id:o.id,telegram:o.telegram?{connected:true,name:o.telegram.name,username:o.telegram.username,blocked:!!o.tgBlocked}:null,telegramPending:o.tgLink?.expires>Date.now()&&o.tgLink.candidate?o.tgLink.candidate:null,status:expired?'expired':o.status,amount:o.amount,expires:o.expires,due:o.due||null,messages:o.messages,files:o.status==='delivered'?['html','pdf']:[],card:!expired&&['awaiting_transfer','payment_review'].includes(o.status)?{number:E.SUM_CARD,name:E.SUM_CARD_NAME,bank:E.SUM_CARD_BANK}:null});
   }
   if(path==='/web/transfer'){
    if(o.status==='payment_review')return json({ok:true});
    if(o.status!=='awaiting_transfer')return json({error:'Перевод уже обработан. Обновите статус.'},409);
    const note=clean(b.note,300);if(note.length<5)return json({error:'Укажите время перевода и номер банковской операции, если он есть.'},400);
    o.status='payment_review';o.paymentNote=note;o.claimedAt=Date.now();webSave(o);webSync(o);
    queue('web-transfer-'+o.id,owner,webSummary(o)+'\n\nПокупатель сообщил о переводе. Сверь поступление в банковском приложении: сумма, время, номер операции. Сообщение НЕ подтверждает оплату.\n/webpaid '+o.id+'\n/webreply '+o.id+' текст');return json({ok:true});
   }
   if(path==='/web/message'){
    const text=clean(b.text,1000);if(!text)return json({error:'Напишите сообщение до 1000 символов.'},400);
    if(o.lastMessage&&Date.now()-o.lastMessage<30000)return json({error:'Подождите 30 секунд перед следующим сообщением.'},429);
    if(o.messages.length>=50)return json({error:'Достигнут лимит переписки. Откройте @MarixmapBot, нажмите «Помощь» и укажите номер заказа.'},429);
    o.messages.push({from:'Вы',text,at:Date.now()});o.lastMessage=Date.now();webSave(o);queue('web-msg-'+o.id+'-'+o.lastMessage,owner,'Сообщение по '+o.id+'\n'+text+'\n/webreply '+o.id+' текст');return json({ok:true});
   }
   if(path==='/web/file'){
    if(o.status!=='delivered'||!['html','pdf'].includes(b.format)||!o.files?.[b.format])return json({error:'Файл пока недоступен.'},409);
    const meta=await api('getFile',{file_id:o.files[b.format].id});if(!meta.file_path)throw Error('Файл временно недоступен.');
    const response=await fetch(`https://api.telegram.org/file/bot${E.TELEGRAM_BOT_TOKEN}/${meta.file_path}`,{signal:AbortSignal.timeout(20000)});
    if(!response.ok)throw Error('Не удалось получить файл. Повторите позже.');
    return new Response(response.body,{headers:{...headers,'Content-Type':b.format==='pdf'?'application/pdf':'text/html; charset=utf-8','Content-Disposition':`attachment; filename="${o.id}.${b.format}"`}});
   }
   return json({error:'Неизвестный запрос.'},404);
  }catch(e){return json({error:e.message==='telegram_api'||e.message==='telegram_network'?'Сервис временно недоступен. Повторите позже.':e instanceof SyntaxError?'Не удалось прочитать запрос.':(/^[А-ЯЁ]/.test(e.message||'')?e.message:'Ошибка запроса. Повторите позже.')},400);}
 };
 async function webAdmin(t,m,uid){
  if(t==='/weborders'){const rows=webAll().slice(0,20);await send(uid,rows.map(o=>`${o.id} • ${o.amount} сум • ${o.status}\n/webview ${o.id}`).join('\n\n')||'Заказов сайта пока нет.');return true;}
  if(!/^\/web(view|paid|reply|files|refund) /.test(t))return false;
  const [,cmd,id,body]=/^\/web(\w+) (\S+)(?: ([\s\S]*))?$/.exec(t)||[],o=webRead(id);if(!o){await send(uid,'Заказ сайта не найден.');return true;}
  if(cmd==='view'){await send(uid,webSummary(o)+'\n/webpaid '+id+'\n/webfiles '+id+'\n/webreply '+id+' текст\n/webrefund '+id);return true;}
  if(cmd==='reply'){if(!body||body.length>1000){await send(uid,'Ответ до 1000 символов.');return true;}if(o.messages.length>=50)o.messages=o.messages.slice(-40);o.messages.push({from:'Сабина',text:body,at:Date.now()});webSave(o);webNotify(o,'reply-'+m.message_id,'Сабина · заказ '+o.id+'\n'+body);await send(uid,'Ответ сохранён на личной странице'+(o.telegram?' и поставлен в очередь Telegram.':'.'));return true;}
  if(cmd==='paid'){if(!['awaiting_transfer','payment_review'].includes(o.status)){await send(uid,'Статус: '+o.status+'. Повторно подтверждать не нужно.');return true;}session(uid,{step:'web_paid',order:id});await send(uid,webSummary(o)+'\n\nПроверь поступление в банке. Пришли СУММУ и уникальный номер операции из банка через пробел. Например: '+o.amount+' BANK-12345. Номер берём из банка, не из сообщения клиента. /cancel — отмена.',keys('/cancel'));return true;}
  if(cmd==='refund'){if(!['paid','delivered'].includes(o.status)){await send(uid,'Нет подтверждённой оплаты.');return true;}session(uid,{step:'web_refund',order:id});await send(uid,`Автоматического возврата на карту нет. Сначала верни ${o.amount} сум через банк. После этого пришли номер операции возврата. /cancel — отмена.`,keys('/cancel'));return true;}
  if(cmd==='files'){if(o.status!=='paid'){await send(uid,'Файлы можно опубликовать только после подтверждения оплаты.');return true;}session(uid,{step:'web_upload',order:id,files:{}});await send(uid,webSummary(o)+'\n\nПришли .html и .pdf документами, до 20 МБ каждый. Затем отдельно подтверди публикацию на личной странице.',keys('/cancel'));return true;}
  return true;
 }
 async function webSession(s,t,m,uid,u){
  if(!s.step?.startsWith('web_'))return false;const o=webRead(s.order);if(!o){clear(uid);return true;}
  if(s.step==='web_paid'){
   const match=/^(\d+)\s+([\s\S]{3,100})$/.exec(t);if(!match||Number(match[1])!==o.amount){await send(uid,'Нужны точная сумма '+o.amount+' и номер операции через пробел.');return true;}
   const ref=match[2].trim();if(db.query('SELECT order_id FROM webtransfers WHERE ref_hash=?').get(hash(ref.toUpperCase()))){await send(uid,'Эта банковская операция уже использована. Проверь платёж.');return true;}
   session(uid,{step:'web_paid_confirm',order:o.id,ref});await send(uid,`Подтвердить ${o.amount} сум для ${o.id}?\n${o.data.name}, ${o.data.dob}\nБанк: ${ref}\nСрок 24 часа начнётся сейчас.`,keys('Подтвердить сумовый платёж','/cancel'));return true;
  }
  if(s.step==='web_paid_confirm'){
   if(t!=='Подтвердить сумовый платёж'){await send(uid,'Подтверди кнопкой или /cancel.');return true;}
   if(!['awaiting_transfer','payment_review'].includes(o.status)){clear(uid);await send(uid,'Платёж уже обработан.');return true;}
   const refHash=hash(s.ref.toUpperCase());if(db.query('SELECT order_id FROM webtransfers WHERE ref_hash=?').get(refHash)){clear(uid);await send(uid,'Операция уже использована.');return true;}
   db.transaction(()=>{db.query('INSERT INTO webtransfers VALUES(?,?)').run(refHash,o.id);o.status='paid';o.bankRef=s.ref;o.paidAt=Date.now();o.due=o.paidAt+86400000;o.messages.push({from:'Сабина',text:'Оплата подтверждена 🤍 Готовлю ваш разбор. HTML и PDF появятся здесь в течение 24 часов.',at:Date.now()});webSave(o);})();webSync(o);clear(uid);await send(uid,webSummary(o)+'\n/webfiles '+o.id);return true;
  }
  if(s.step==='web_refund'){
   if(!clean(t,100)||t.length<3){await send(uid,'Укажи номер выполненной банковской операции возврата.');return true;}
   session(uid,{step:'web_refund_confirm',order:o.id,ref:t});await send(uid,'Отметить выполненный возврат '+o.amount+' сум по '+o.id+'? Банк: '+t,keys('Возврат в банке выполнен','/cancel'));return true;
  }
  if(s.step==='web_refund_confirm'){
   if(t!=='Возврат в банке выполнен')return true;if(!['paid','delivered'].includes(o.status)){clear(uid);return true;}
   o.status='refunded';o.refundRef=s.ref;o.closedAt=Date.now();o.messages.push({from:'Сабина',text:'Возврат '+o.amount+' сум отмечен как выполненный через банк. Если деньги не поступили, напишите здесь.',at:Date.now()});webSave(o);webSync(o);clear(uid);await send(uid,'Возврат отмечен. Банковскую операцию бот не выполняет.');return true;
  }
  if(s.step==='web_upload'){
   if(o.status!=='paid'){clear(uid);return true;}
   if(t==='Опубликовать оба файла'){
    if(!s.files.html||!s.files.pdf){await send(uid,'Нужны оба файла.');return true;}
    o.files=s.files;o.status='delivered';o.closedAt=Date.now();o.messages.push({from:'Сабина',text:'Ваш разбор готов 🤍 Скачайте HTML для телефона и PDF для печати. Когда прочитаете, поделитесь впечатлениями здесь — буду рада честной обратной связи. Без отдельного разрешения ваши слова не публикую.',at:Date.now()});webSave(o);webSync(o);clear(uid);await send(uid,'Оба файла доступны на личной странице '+o.id+'.');return true;
   }
   const doc=m.document,ext=doc?.file_name?.split('.').pop()?.toLowerCase();if(!doc||!['html','pdf'].includes(ext)||!doc.file_size||doc.file_size>20*1024*1024){await send(uid,'Нужен документ .html или .pdf до 20 МБ.');return true;}
   s.files[ext]={id:doc.file_id};session(uid,s);await send(uid,'Загружен '+ext.toUpperCase()+'. '+(s.files.html&&s.files.pdf?'Проверь получателя и опубликуй оба файла.':'Пришли второй формат.'),s.files.html&&s.files.pdf?keys('Опубликовать оба файла','/cancel'):keys('/cancel'));return true;
  }
  return true;
 }
 async function review(uid,s){s.step='review';session(uid,s);const temp={id:'черновик',user:String(uid),data:s.data,amount:price(s.data.people.length)};await send(uid,summary(temp)+'\n\nПроверь данные. Нажатие «Перейти к оплате» подтверждает условия /terms и согласие на обработку данных /privacy.',keys('Перейти к оплате','Заполнить заново','/cancel'));}

 const feedbackRows=()=>db.query('SELECT body FROM feedback ORDER BY updated DESC').all().map(r=>unpack(r.body));
 function notifyFeedback(r,event){
  const notice=`Отзыв ${r.id}\n${permissions[r.permission]}${r.displayName?'\nИмя для публикации: '+r.displayName:''}\n${r.order?'Заказ: '+r.order:'Не привязан к заказу в боте'}\n\n${r.text||'Голосовой отзыв — прослушать командой /feedbackview '+r.id}\n\nПеред публикацией проверь актуальное разрешение: /feedbackview ${r.id}. Убери даты рождения и личные сведения.`;
  queue('feedback-'+r.id+'-'+event,owner,notice);
 }
 async function askPermission(uid,r){session(uid,{step:'feedback_permission',id:r.id});await send(uid,'Спасибо за отзыв 🤍 Можно разместить твой отзыв в Instagram, в разделе «Отзывы»?\n\nМожно разрешить публикацию текста или расшифровки. Саму запись голоса не публикуем. Без ответа отзыв останется только для меня.',keys('С именем','Анонимно','Только для тебя','/cancel'));}
 async function handle(u){
  if(u.pre_checkout_query){const q=u.pre_checkout_query,o=order(q.invoice_payload);const ok=E.ORDERS_OPEN==='true'&&checkoutAllowed(o,q);if(ok){o.status='checkout';storeOrder(o);}await api('answerPreCheckoutQuery',{pre_checkout_query_id:q.id,ok,...(!ok?{error_message:'Счёт устарел, отменён или уже оплачен. Открой «Мой заказ» и создай новый счёт.'}:{})});return;}
  const m=u.message;if(!m||m.chat.type!=='private'||!m.from||m.from.is_bot)return;
   const uid=String(m.from.id),rawText=(m.text||'').trim(),t=rawText==='/start order'?'/order':['/start support','/start help'].includes(rawText)?'/support':rawText,admin=uid===owner;
  if(m.successful_payment){const p=m.successful_payment,o=order(p.invoice_payload);if(!paymentMatches(o,p,uid)){queue(`anomaly-${u.update_id}`,owner,'Получен платёж с несовпадающими данными. Требуется ручная проверка в Telegram.');console.log('PAYMENT_REVIEW_REQUIRED');return;}
   db.transaction(()=>{if(db.query('SELECT id FROM charges WHERE id=?').get(p.telegram_payment_charge_id))return;
    if(o.charge){queue(`duplicate-${u.update_id}`,owner,`Повторная оплата заказа ${o.id}. Нужна проверка и возврат лишнего платежа.`);return;}
    db.query('INSERT INTO charges VALUES(?,?)').run(p.telegram_payment_charge_id,o.id);o.status='paid';o.charge=p.telegram_payment_charge_id;o.paidAt=m.date*1000;o.due=o.paidAt+86400000;storeOrder(o);
    queue(`paid-user-${o.id}`,uid,`Оплата ${o.amount} ⭐ получена 🤍\nЗаказ ${o.id}.\nHTML и PDF будут здесь до ${new Date(o.due).toLocaleString('ru-RU',{timeZone:'Asia/Tashkent'})} (Ташкент).\nСтатус: /orders. Вопрос: /support.`);
    queue(`paid-admin-${o.id}`,owner,summary(o)+`\n\nОПЛАЧЕНО. Срок: ${new Date(o.due).toLocaleString('ru-RU',{timeZone:'Asia/Tashkent'})}\n/work ${o.id}\n/files ${o.id}\n/reply ${o.id} текст`);
   })();clear(uid);return;
  }
  if(m.refunded_payment){const o=order(m.refunded_payment.invoice_payload);if(o&&o.charge===m.refunded_payment.telegram_payment_charge_id){o.status='refunded';o.closedAt=Date.now();storeOrder(o);}return;}
  if(await webCustomer(t,m,uid))return;
  if(t==='/cancel'||t==='/start'||t.startsWith('/start ')){clear(uid);await send(uid,'Добро пожаловать в «Путь к себе» 🤍\nИндивидуальный разбор, HTML для телефона и PDF для печати. Выбери нужный раздел.');return;}
  if(t==='/terms'){await send(uid,TERMS);return;}
  if(t==='/privacy'){await send(uid,PRIVACY);return;}
  if(t==='Бесплатное демо'){await send(uid,'Познакомиться со своей картой: https://path-to-yourself.uz/#demo');return;}
  if(t==='Что входит в разбор'){await send(uid,'Карта с пояснениями, ресурсы, таланты, отношения, реализация, родовые темы, предназначение и ближайшие 10 лет. HTML + PDF, в течение 24 часов после оплаты.\n\nСовместимость рассматривается в контексте основного человека. Подарочное оформление включено.\n\nМатрица — символическая система для самопознания, не научная диагностика.\n\n'+`Сейчас: ${price(0)} ⭐. Дополнительный взрослый: +102 ⭐.\n/terms — подробнее.`);return;}

  if(admin&&await webAdmin(t,m,uid))return;
  if(t==='/reviews'&&admin){const rows=feedbackRows().slice(0,20);await send(uid,rows.map(r=>`${r.id} • ${permissions[r.permission]}\n/feedbackview ${r.id}`).join('\n\n')||'Отзывов пока нет.');return;}
  if(t.startsWith('/feedbackview ')&&admin){const r=read('feedback',t.split(' ')[1]);if(!r){await send(uid,'Отзыв не найден.');return;}await send(uid,`Отзыв ${r.id}\n${permissions[r.permission]}${r.displayName?'\nИмя: '+r.displayName:''}\n\n${r.text||'Голосовой отзыв ниже. Не публикуй аудиозапись; разрешение относится только к расшифровке.'}`);if(r.voice)await api('sendVoice',{chat_id:uid,voice:r.voice});return;}
  if(t==='/feedback'||t==='Оставить отзыв'){session(uid,{step:'feedback_text'});await send(uid,'Расскажи, как тебе разбор 🤍 Что было полезным, что вызвало вопросы или не совпало с твоим опытом?\n\nПришли одним сообщением текст до 2000 символов или голосовое до 5 минут. Отзыв получит Сабина; публикация — только с отдельного разрешения. Не включай даты рождения и личные подробности других людей. /privacy — хранение данных. /cancel — отмена.',keys('/cancel'));return;}
  if(t==='/reviewprivacy'){const rows=feedbackRows().filter(r=>r.user===uid);if(!rows.length){await send(uid,'У тебя пока нет сохранённых отзывов. /feedback — оставить отзыв.');return;}session(uid,{step:'feedback_select'});await send(uid,'Выбери отзыв, для которого хочешь изменить или отозвать разрешение:',keys(...rows.slice(0,20).map(r=>r.id),'/cancel'));return;}
   if(['/help','/support','/paysupport','Помощь','Связаться с поддержкой'].includes(t)){
    session(uid,{step:'support_topic',id:'S'+u.update_id});
    await send(uid,'Поддержка «Путь к себе»\n\nЧто случилось? Выбери тему кнопкой или сразу опиши проблему. Затем бот попросит обязательный контакт — твой номер телефона. Перед отправкой можно всё проверить.\n\nОбращение получит Сабина с пометкой SUPPORT. Ответ придёт в этот диалог. /cancel — отмена.',keys(...SUPPORT_TOPICS,'/cancel'));return;
   }
   if(t==='/supports'&&admin){const rows=all().filter(o=>o.status==='support').slice(0,20);await send(uid,rows.map(o=>`SUPPORT · ${o.id} · ${o.data.topic||'Вопрос'}\n/view ${o.id}`).join('\n\n')||'Обращений в поддержку пока нет.');return;}
  if(t==='/admin'&&admin){await send(uid,'Панель владельца\n/adminorders — последние заказы\n/testorder — тест анкеты без списаний\n/reviews — отзывы и разрешения\n/supports — обращения SUPPORT\n/work НОМЕР — взять в работу\n/files НОМЕР — загрузить HTML и PDF\n/reply НОМЕР текст — ответ клиенту\n/refund НОМЕР — подготовить возврат\n\nОплата Stars: '+(E.ORDERS_OPEN==='true'?'включена':'пауза')+'\nЗаказы сайта: /weborders. Подтверждение перевода — только после проверки в банке.');return;}
  if(t==='/adminorders'&&admin){const rows=all().slice(0,20);await send(uid,rows.map(o=>`${o.id} • ${o.status} • ${o.amount} ⭐\n/view ${o.id}`).join('\n\n')||'Заказов пока нет.');return;}
  if(admin&&/^\/(view|work|files|reply|refund) /.test(t)){
   const [,cmd,id,body]=/^\/(\w+) (\S+)(?: ([\s\S]*))?$/.exec(t)||[];const o=order(id);if(!o){await send(uid,'Заказ не найден.');return;}
    if(cmd==='view'){await send(uid,o.status==='support'?supportSummary(o):summary(o)+`\nСтатус: ${o.status}`);return;}
    if(cmd==='reply'){if(!body||body.length>1500){await send(uid,'Формат: /reply НОМЕР текст (до 1500 символов)');return;}queue(`reply-${u.update_id}`,o.user,'Сабина · '+(o.status==='support'?'поддержка ':'заказ ')+o.id+'\n\n'+body);await send(uid,'Ответ поставлен в очередь отправки.');return;}
   if(!['paid','working','delivering','delivered','test'].includes(o.status)){await send(uid,'Действие недоступно для текущего статуса.');return;}
   if(cmd==='work'){if(['paid','working'].includes(o.status)){o.status='working';storeOrder(o);queue(`work-${id}`,o.user,`Сабина приступила к заказу ${id} 🤍`);}await send(uid,'Статус: '+o.status);return;}
   if(cmd==='files'){session(uid,{step:'upload',order:id});await send(uid,`Заказ ${id}, получатель: ${o.data.name}, ${o.data.dob}.\nПришли два файла документами: .html и .pdf (до 20 МБ каждый). После загрузки будет отдельное подтверждение отправки.`,keys('/cancel'));return;}
   if(cmd==='refund'){if(!o.charge){await send(uid,'У тестового заказа нет платежа.');return;}session(uid,{step:'refund',order:id});await send(uid,`Вернуть ${o.amount} ⭐ за заказ ${id}, ${o.data.name}?`,keys('Подтвердить возврат','/cancel'));return;}
  }
  if(t==='/orders'||t==='Мой заказ'){const linked=webAll().filter(o=>o.telegram?.id===uid);if(linked.length)await send(uid,'Ваши заказы сайта:\n'+linked.slice(0,10).map(o=>o.id+' — '+webStatusText(o)+'\n/webstatus '+o.id+'\n/webpage '+o.id).join('\n\n'));const rows=all().filter(o=>o.user===uid&&o.status!=='support').slice(0,10);await send(uid,rows.map(o=>`${o.id}: ${o.status}\n${o.amount} ⭐${['invoice','checkout'].includes(o.status)?'\nСчёт отправлен выше. /newinvoice '+o.id+' — новый счёт после истечения срока.':''}`).join('\n\n')||(linked.length?'Заказы сайта показаны выше.':'Заказов пока нет. Нажми «Заказать разбор».'));return;}
  if(t.startsWith('/newinvoice ')){const old=order(t.split(' ')[1]);if(!old||old.user!==uid||!['invoice','checkout'].includes(old.status)){await send(uid,'Неоплаченный заказ не найден.');return;}if(Date.now()<old.expires+60000){await send(uid,'Используй счёт выше или дождись истечения его срока.');return;}old.status='expired';storeOrder(old);await review(uid,{data:old.data});return;}
  if(t==='Заказать разбор'||t==='/order'||t==='Заполнить заново'||(admin&&t==='/testorder')){if(E.ORDERS_OPEN!=='true'&&t!=='/testorder'){await send(uid,'Приём заказов временно приостановлен. /support — связь с Сабиной.');return;}session(uid,{step:'consent',test:admin&&t==='/testorder',data:{people:[]}});await send(uid,TERMS+'\n\n'+PRIVACY+'\n\nПодтверди, что тебе есть 18 лет, ты согласен с условиями и обработкой данных для заказа. При добавлении другого человека нужно его согласие.',keys('Согласен, начать','/cancel'));return;}
  const s=read('sessions',uid);if(!s){await send(uid,'Выбери раздел в меню. /support — вопрос Сабине.');return;}

  if(admin&&await webSession(s,t,m,uid,u))return;
  if(s.step==='feedback_select'){const r=read('feedback',t);if(!r||r.user!==uid){await send(uid,'Выбери свой отзыв из списка.');return;}await askPermission(uid,r);return;}
  if(s.step==='feedback_text'){
   if((!t&&!m.voice)||t.length>2000||(m.voice&&(m.voice.duration>300||m.voice.file_size>20*1024*1024))){await send(uid,'Нужен текст до 2000 символов или голосовое до 5 минут и 20 МБ.');return;}
   const id='R'+String(u.update_id),existing=read('feedback',id);
   const latest=all().find(o=>o.user===uid&&o.status==='delivered');
   const r=existing||{id,user:uid,order:latest?.id||null,created:Date.now(),permission:'pending',text:t||'',voice:m.voice?.file_id||null};
   save('feedback',id,r);notifyFeedback(r,'received');await askPermission(uid,r);return;
  }
  if(s.step==='feedback_permission'){
   const r=read('feedback',s.id);if(!r||r.user!==uid){clear(uid);return;}
   if(t==='С именем'){session(uid,{step:'feedback_name',id:r.id});await send(uid,'Как подписать отзыв? Напиши только то имя, которое разрешаешь показать (до 80 символов). Фото и ник не публикуем.',keys('/cancel'));return;}
   if(!['Анонимно','Только для тебя'].includes(t)){await send(uid,'Выбери вариант кнопкой или /cancel.');return;}
   r.permission=t==='Анонимно'?'anonymous':'private';delete r.displayName;r.consentAt=Date.now();save('feedback',r.id,r);notifyFeedback(r,'consent-'+u.update_id);clear(uid);await send(uid,r.permission==='private'?'Спасибо 🤍 Отзыв останется только для меня. Если он был опубликован раньше, запрос на удаление передан мне.':'Спасибо 🤍 Разрешена только анонимная публикация текста или расшифровки. Изменить выбор можно через /reviewprivacy.');return;
  }
  if(s.step==='feedback_name'){const r=read('feedback',s.id);if(!r||r.user!==uid){clear(uid);return;}if(!t||t.length>80){await send(uid,'Имя — до 80 символов.');return;}r.permission='named';r.displayName=t;r.consentAt=Date.now();save('feedback',r.id,r);notifyFeedback(r,'consent-'+u.update_id);clear(uid);await send(uid,'Спасибо 🤍 Отзыв можно подписать: '+t+'. Разрешение относится к тексту или расшифровке. Изменить выбор: /reviewprivacy.');return;}
   if(['support','support_topic','support_problem','support_contact','support_review'].includes(s.step)){
    s.id||='S'+u.update_id;
    if(s.step==='support_topic'&&SUPPORT_TOPICS.includes(t)){
     s.topic=t;s.step='support_problem';session(uid,s);
     await send(uid,'Опиши, что не получается: на каком шаге возникла проблема и что ты видишь на экране. Если заказ уже оформлен, добавь его номер. Можно обратиться и без номера заказа.\n\nОдно сообщение, до 1500 символов. Пароли, коды из SMS и реквизиты карты не нужны.',keys('/cancel'));return;
    }
    if(['support','support_topic','support_problem'].includes(s.step)){
     if(t.length<5||t.length>1500||t.startsWith('/')){await send(uid,'Опиши проблему текстом: от 5 до 1500 символов. /cancel — отмена.',keys('/cancel'));return;}
     s.question=t;s.topic||='Другой вопрос';s.step='support_contact';session(uid,s);
     await send(uid,'Оставь свой контакт — это обязательно. Нажми «Поделиться своим номером» или напиши телефон с кодом страны, например +998 90 123 45 67.\n\nНомер и описание получит Сабина только для связи по обращению. Ответ придёт сюда, в бот. /privacy — обработка данных.',SUPPORT_CONTACT_KEYS);return;
    }
    if(s.step==='support_contact'){
     if(m.contact&&String(m.contact.user_id)!==uid){await send(uid,'Нужен именно твой контакт. Нажми «Поделиться своим номером» или введи свой телефон вручную.',SUPPORT_CONTACT_KEYS);return;}
     const phone=supportPhone(m.contact?.phone_number||t);
     if(!phone){await send(uid,'Без контакта обращение не отправить. Укажи телефон с кодом страны: от 10 до 15 цифр, либо поделись своим номером кнопкой.',SUPPORT_CONTACT_KEYS);return;}
     s.contact=phone;s.step='support_review';session(uid,s);
     await send(uid,`Проверь обращение\n\nТема: ${s.topic}\nТелефон: ${s.contact}\n\n${s.question}\n\nНажми «Отправить обращение», чтобы передать описание и контакт Сабине.`,keys('Отправить обращение',['Изменить описание','Изменить контакт'],'/cancel'));return;
    }
    if(s.step==='support_review'){
     if(t==='Изменить описание'){s.step='support_problem';session(uid,s);await send(uid,'Напиши новое описание проблемы одним сообщением, до 1500 символов.',keys('/cancel'));return;}
     if(t==='Изменить контакт'){s.step='support_contact';session(uid,s);await send(uid,'Поделись своим номером или введи телефон с кодом страны.',SUPPORT_CONTACT_KEYS);return;}
     if(t!=='Отправить обращение'){await send(uid,'Проверь данные и нажми «Отправить обращение» или выбери, что изменить.',keys('Отправить обращение',['Изменить описание','Изменить контакт'],'/cancel'));return;}
     if(!supportPhone(s.contact)||!s.question){s.step='support_contact';session(uid,s);await send(uid,'Добавь свой контакт перед отправкой.',SUPPORT_CONTACT_KEYS);return;}
     const record={id:s.id,user:uid,status:'support',created:Date.now(),amount:0,data:{name:(m.from.first_name||'Клиент').slice(0,80),dob:'',people:[],question:s.question,topic:s.topic,contact:s.contact,username:m.from.username||''}};
     db.transaction(()=>{if(!order(record.id))storeOrder(record);queue(`support-${record.id}`,owner,supportSummary(record));queue(`support-received-${record.id}`,uid,`Обращение ${record.id} принято и поставлено в очередь Сабине. Ответ придёт в этот диалог.\nТема: ${record.data.topic}\nКонтакт: ${record.data.contact}`);clear(uid);})();return;
    }
   }
  if(admin&&s.step==='refund'&&t==='Подтвердить возврат'){const o=order(s.order);if(!o?.charge||o.status==='refunded'){clear(uid);await send(uid,'Возврат уже выполнен или платёж отсутствует.');return;}await api('refundStarPayment',{user_id:Number(o.user),telegram_payment_charge_id:o.charge});o.status='refunded';o.closedAt=Date.now();storeOrder(o);clear(uid);queue(`refund-${o.id}`,o.user,`Возврат ${o.amount} ⭐ за заказ ${o.id} выполнен.`);await send(uid,'Возврат подтверждён Telegram.');return;}
  if(admin&&s.step==='upload'){
   const o=order(s.order);if(!o||!['paid','working','delivering','test'].includes(o.status)){await send(uid,'Заказ недоступен для отправки.');return;}
   if(t==='Отправить HTML и PDF'){
    if(!o.files?.html||!o.files?.pdf){await send(uid,'Сначала нужны оба файла.');return;}
    for(const ext of ['html','pdf']){if(o.sent?.[ext])continue;if(o.sending===ext){await send(uid,'Предыдущая отправка имеет неопределённый результат. Проверь чат покупателя через обращение; повторная автоматическая отправка заблокирована.');return;}
     o.sending=ext;storeOrder(o);const result=await api('sendDocument',{chat_id:o.user,document:o.files[ext],caption:`Твой разбор ${o.id} · ${ext.toUpperCase()} 🤍`});o.sent={...o.sent,[ext]:result.message_id};delete o.sending;storeOrder(o);
    }o.status='delivered';o.closedAt=Date.now();storeOrder(o);queue('review-invite-'+o.id,o.user,FEEDBACK_INVITE);clear(uid);await send(uid,'Оба файла доставлены. Заказ '+o.id+' завершён.');return;
   }
   const f=m.document,ext=f?.file_name?.toLowerCase().split('.').pop();if(!['html','pdf'].includes(ext)||f.file_size>20*1024*1024){await send(uid,'Пришли .html или .pdf документом до 20 МБ.');return;}
   if(o.sent?.[ext]||o.sending===ext){await send(uid,'Этот формат уже отправлен или ожидает проверки результата.');return;}o.files={...o.files,[ext]:f.file_id};storeOrder(o);await send(uid,`Загружен ${ext.toUpperCase()}.\nПолучатель: ${o.data.name}, ${o.data.dob}\nЗаказ: ${o.id}\nHTML: ${o.files.html?'✓':'—'} • PDF: ${o.files.pdf?'✓':'—'}`,keys(...(o.files.html&&o.files.pdf?['Отправить HTML и PDF']:[]),'/cancel'));return;
  }
  if(s.step==='consent'){if(t!=='Согласен, начать')return;s.step='name';s.data.consentAt=Date.now();session(uid,s);await send(uid,'Как зовут человека, для которого готовим разбор? Достаточно имени (до 80 символов).',keys('/cancel'));return;}
  if(s.step==='name'){if(!t||t.length>80){await send(uid,'Введите имя до 80 символов.');return;}s.data.name=t;s.step='dob';session(uid,s);await send(uid,'Дата рождения в формате ДД.ММ.ГГГГ. Разбор для взрослого от 18 лет.',keys('/cancel'));return;}
  if(s.step==='dob'||s.step==='persondob'){if(!validDOB(t)){await send(uid,'Проверь дату: ДД.ММ.ГГГГ, возраст от 18 лет.');return;}if(s.step==='dob'){s.data.dob=t;s.step='people';}else{s.person.dob=t;s.step='relation';}session(uid,s);await send(uid,s.step==='people'?'Добавить взрослого для совместимости? +102 ⭐ за человека. Нужны его согласие, имя и дата рождения.':'Кем этот человек приходится основному участнику? Например: супруг, подруга, мама (до 80 символов).',s.step==='people'?keys('Добавить человека','Без добавлений, дальше','/cancel'):keys('/cancel'));return;}
  if(s.step==='people'){if(t==='Добавить человека'){if(s.data.people.length>=10){await send(uid,'В одном заказе до 10 дополнительных взрослых. Нажми «Без добавлений, дальше».');return;}s.step='personname';session(uid,s);await send(uid,'Укажи имя взрослого, который согласился на использование его данных (до 80 символов).',keys('/cancel'));return;}if(t!=='Без добавлений, дальше')return;s.step='gift';session(uid,s);await send(uid,'Разбор в подарок?',keys('Да, в подарок','Нет, обычное оформление','/cancel'));return;}
  if(s.step==='personname'){if(!t||t.length>80)return;s.person={name:t};s.step='persondob';session(uid,s);await send(uid,'Дата рождения этого человека: ДД.ММ.ГГГГ.',keys('/cancel'));return;}
  if(s.step==='relation'){if(!t||t.length>80)return;s.person.relation=t;s.data.people.push(s.person);delete s.person;s.step='people';session(uid,s);await send(uid,'Добавлено. Ещё кого-нибудь?',keys('Добавить человека','Без добавлений, дальше','/cancel'));return;}
  if(s.step==='gift'){if(t==='Да, в подарок'){s.step='giftnote';session(uid,s);await send(uid,'Напиши повод и пожелания к оформлению (до 500 символов).',keys('/cancel'));return;}if(t!=='Нет, обычное оформление')return;s.step='question';session(uid,s);await send(uid,'Что хочется рассмотреть внимательнее? До 1000 символов, без медицинских подробностей. Можно пропустить.',keys('Пропустить','/cancel'));return;}
  if(s.step==='giftnote'){if(!t||t.length>500)return;s.data.gift=t;s.step='question';session(uid,s);await send(uid,'Что хочется рассмотреть внимательнее? До 1000 символов. Можно пропустить.',keys('Пропустить','/cancel'));return;}
  if(s.step==='question'){if(!t||t.length>1000)return;s.data.question=t==='Пропустить'?'':t;await review(uid,s);return;}
  if(s.step==='review'&&t==='Перейти к оплате'){
   if(E.ORDERS_OPEN!=='true'&&!s.test){await send(uid,'Приём временно приостановлен.');return;}
   const now=Date.now(),promo=Date.parse('2026-12-11T00:00:00+05:00');const o={id:'M'+randomBytes(6).toString('hex'),user:uid,data:s.data,amount:price(s.data.people.length,now),status:s.test?'test':'invoice',created:now,expires:Math.min(now+1800000,now<promo?promo:Infinity)};
   storeOrder(o);clear(uid);
   if(s.test){await send(uid,summary(o)+'\n\nТЕСТ. Счёт не выставлен, списания нет. Можно проверить /files '+o.id);return;}
   await api('sendInvoice',{chat_id:uid,title:'Матрица судьбы · Путь к себе',description:'Индивидуальный разбор HTML + PDF, в течение 24 часов после оплаты. Заказ '+o.id,payload:o.id,provider_token:'',currency:'XTR',prices:[{label:'Разбор с выбранными дополнениями',amount:o.amount}],start_parameter:'order'});return;
  }
  await send(uid,'Используй кнопки текущего шага или /cancel.');
 }
 console.log('BOT_READY_V2');ready=true;let offset=Number(get('offset')||0),cleanupAt=0;
 while(true){try{
  const updates=await api('getUpdates',{offset,timeout:10,allowed_updates:['message','pre_checkout_query']});
  for(const q of updates.filter(x=>x.pre_checkout_query)){if(!db.query('SELECT id FROM handled WHERE id=?').get(q.update_id)){await handle(q);db.query('INSERT OR IGNORE INTO handled VALUES(?)').run(q.update_id);}}
  for(const u of updates){if(!db.query('SELECT id FROM handled WHERE id=?').get(u.update_id)){try{await handle(u);}catch(e){if(e.status===403)console.log('DELIVERY_UNAVAILABLE');else throw e;}db.query('INSERT OR IGNORE INTO handled VALUES(?)').run(u.update_id);}offset=u.update_id+1;put('offset',offset);}
  await flush();
  if(Date.now()>cleanupAt){const backup='/data/backup-'+new Date().getUTCDay()+'.sqlite';if(existsSync(backup))unlinkSync(backup);db.exec("VACUUM INTO '"+backup+"'");cleanupAt=Date.now()+3600000;for(const o of webAll()){if((o.status==='awaiting_transfer'&&Date.now()-o.created>7*86400000)||(o.closedAt&&Date.now()-o.closedAt>90*86400000)){db.query('DELETE FROM weborders WHERE id=?').run(o.id);db.query('DELETE FROM webkeys WHERE id=?').run(o.id);}else if(o.status==='paid'&&Date.now()>o.due&&!o.reminded){queue('web-late-'+o.id,owner,'Просрочен заказ сайта '+o.id+'\n/webview '+o.id);o.reminded=true;webSave(o);}}db.query('DELETE FROM feedback WHERE updated<?').run(Date.now()-90*86400000);db.query('DELETE FROM sessions WHERE updated<?').run(Date.now()-7*86400000);db.query('DELETE FROM handled WHERE id<?').run(offset-10000);for(const o of all()){
    if(['invoice','expired','test'].includes(o.status)&&Date.now()-(o.created||0)>7*86400000)db.query('DELETE FROM records WHERE id=?').run(o.id);
    else if(o.status==='checkout'&&Date.now()>o.expires+86400000){o.status='expired';storeOrder(o);}
    else if(o.status==='support'&&Date.now()-o.created>90*86400000)db.query('DELETE FROM records WHERE id=?').run(o.id);
    else if(o.closedAt&&Date.now()-o.closedAt>90*86400000&&o.data?.dob){o.data={name:'Удалено',dob:'',people:[]};delete o.files;storeOrder(o);}
    if(['paid','working'].includes(o.status)&&Date.now()>o.due&&!o.reminded){queue('late-'+o.id,owner,'Истёк срок заказа '+o.id+'. Свяжись с покупателем: /reply '+o.id+' текст');o.reminded=true;storeOrder(o);}
   }}
 }catch(e){console.log('POLL_RETRY',Number(e.status)||0);await sleep(Math.min(30000,Math.max(2000,(Number(e.retryAfter)||2)*1000)));}}
}
run().catch(()=>{ready=false;console.log('STARTUP_FAILED_CHECK_CONFIGURATION');});
