// Verified against the project's reference calculator and examples in the source books.
export function reduce(n){if(!Number.isSafeInteger(n)||n<1)throw Error('Некорректное число');while(n>22)n=String(n).split('').reduce((a,b)=>a+Number(b),0);return n;}
export function tashkentToday(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tashkent',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
export function parseBirth(raw,today=tashkentToday()){
 const match=/^(\d{2})\.(\d{2})\.(\d{4})$/.exec(raw.trim());
 if(!match)throw Error('Введите дату полностью: ДД.ММ.ГГГГ. Например, 01.05.1969.');
 const [,dd,mm,yyyy]=match,[d,m,y]=[+dd,+mm,+yyyy];
 const leap=y%4===0&&(y%100!==0||y%400===0),days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
 if(y<1900||m<1||m>12||d<1||d>days[m-1])throw Error('Проверьте дату: нужен существующий день и год не раньше 1900.');
 const iso=`${yyyy}-${mm}-${dd}`;
 if(iso>today)throw Error('Дата рождения не может быть в будущем.');
 const [ty,tm,td]=today.split('-').map(Number);const age=ty-y-((tm<m||(tm===m&&td<d))?1:0);
 if(age<18)throw Error('Этот демо-разбор предназначен для взрослых от 18 лет.');
 return {d,m,y,label:`${dd}.${mm}.${yyyy}`,iso};
}
export function calculate({d,m,y}){
 const r=reduce,p={};p.Б=r(d);p.В=r(m);p.Г=r([...String(y)].reduce((a,b)=>a+Number(b),0));p.Д=r(p.Б+p.В+p.Г);p.А=r(p.Б+p.В+p.Г+p.Д);
 p.Е=r(p.Б+p.В);p.Ё=r(p.В+p.Г);p.Ж=r(p.Г+p.Д);p.З=r(p.Д+p.Б);
 for(const k of ['Б','В','Г','Д']){p[k+'1']=r(p.А+p[k]);p[k+'2']=r(p[k]+p[k+'1']);}
 p.К=r(p.Д1+p.Г1);p.И=r(p.Д1+p.К);p.Л=r(p.Г1+p.К);
 p.greenTop=r(p.В1+p.А);p.greenLeft=r(p.Б1+p.А);
 p.rod=r(p.Е+p.Ё+p.Ж+p.З);
 for(const k of ['Е','Ё','Ж','З']){p[k+'inner']=r(p[k]+p.rod);p[k+'middle']=r(p[k]+p[k+'inner']);}
 const wheel=['Б','Е','В','Ё','Г','Ж','Д','З','Б'];
 for(let e=0;e<8;e++){const x=p[wheel[e]],z=p[wheel[e+1]],mid=r(x+z),q=r(x+mid),t=r(mid+z);const vals=[r(x+q),q,r(q+mid),mid,r(mid+t),t,r(t+z)];vals.forEach((v,j)=>p[`age${e}_${j+1}`]=v);}
 return p;
}
