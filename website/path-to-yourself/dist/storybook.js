(() => {
  // Momentary feedback also remains visible after a quick touch or keyboard activation.
  const selector='button:not(:disabled),a.btn,a.primary,a.secondary,.nav a,summary';
  const timers=new WeakMap();
  document.addEventListener('click',event=>{
    const control=event.target.closest(selector);
    if(!control)return;
    clearTimeout(timers.get(control));
    control.classList.add('is-pressed');
    timers.set(control,setTimeout(()=>control.classList.remove('is-pressed'),240));
  });
  const menu=document.querySelector('.menu'),nav=document.querySelector('.nav');
  if(menu&&nav){
    document.addEventListener('click',event=>{
      if(nav.classList.contains('open')&&!nav.contains(event.target)&&!menu.contains(event.target))menu.click();
    });
    nav.addEventListener('keydown',event=>{
      if(event.key!=='Tab'||!nav.classList.contains('open'))return;
      const links=[...nav.querySelectorAll('a')];
      if((event.shiftKey&&event.target===links[0])||(!event.shiftKey&&event.target===links.at(-1))){event.preventDefault();menu.focus();}
    });
  }
})();
