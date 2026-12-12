(() => {
  if (!('IntersectionObserver' in window)) return;
  const sections = [...document.querySelectorAll('section[id]')].filter(el => !el.closest('#demo-result'));
  const links = [...document.querySelectorAll('.nav a[href^="#"]')];
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => entry.target.classList.toggle('reading-active', entry.isIntersecting));
    const active = sections.find(el => el.classList.contains('reading-active'));
    links.forEach(link => {
      if (active && link.hash === '#' + active.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }, {rootMargin:'-15% 0px -55% 0px',threshold:0});
  sections.forEach(el => observer.observe(el));
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const nav = document.querySelector('.nav.open');
    if (nav) { document.querySelector('.menu').click(); document.querySelector('.menu').focus(); }
  });
})();

// Keep titles visible; let readers open the detail they want.
(() => {
 const sections=[...document.querySelectorAll('section[id]')].filter(el=>!el.closest('#demo-result'));
 function select(section){sections.forEach(el=>el.classList.toggle('selected-section',el===section));}
 function reveal(section){
  const details=section.querySelector(':scope > .section-disclosure');
  if(details)details.open=true;
 }
 sections.forEach(section=>section.addEventListener('click',()=>select(section)));
 document.querySelectorAll('a[href^="#"]').forEach(link=>link.addEventListener('click',()=>{
  const section=sections.find(el=>'#'+el.id===link.hash);if(section){reveal(section);select(section);}
 }));
 function revealHash(){const section=sections.find(el=>'#'+el.id===location.hash);if(section)reveal(section);}
 window.addEventListener('hashchange',revealHash);revealHash();
})();
