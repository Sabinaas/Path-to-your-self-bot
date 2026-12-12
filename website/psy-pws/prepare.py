from bs4 import BeautifulSoup
from pathlib import Path
import json,re
root=Path(__file__).parent
manifest=json.loads(Path('/workspace/scratch/c76d50bbf38d/pws-transfer/manifest.json').read_text())
remove={ '/'+p for u,p in manifest['assets'].items() if any(t in u for t in ['tilda-stat-','tilda-forms-','tilda-fallback-'])}
report={}
for p in (root/'dist').rglob('*.html'):
 if p.name.startswith('_'):continue
 s=BeautifulSoup(p.read_text(),'html.parser')
 for t in list(s.find_all('script')):
  if t.get('src','') in remove or t.get('src','').startswith('http') or any(x in t.text for x in ['GoogleAnalyticsObject','tildastatcookie','Это резервная копия']):t.decompose()
 for t in s.select('link[rel="preconnect"],link[rel="dns-prefetch"]'):t.decompose()
 for f in list(s.find_all('form')):
  replacement=BeautifulSoup('''<section aria-label="Запись на курс" style="font:16px/1.6 Arial,sans-serif;padding:12px 0"><p><strong>Контакты для записи</strong></p><p>Это закрытое превью. Форма Tilda отключена. Контакты ниже сохранены с действующего сайта; перед запуском их актуальность будет подтверждена.</p><p><a href="https://t.me/+998772934599" target="_blank" rel="noopener" style="display:block;padding:16px;background:#5d2947;color:white;border-radius:8px;text-align:center;text-decoration:none">Telegram — Сабина</a></p><p><a href="https://t.me/aitolkyna" target="_blank" rel="noopener">Telegram — Айтолкын</a></p><p><a href="/policy">Политика конфиденциальности</a></p></section>''','html.parser')
  f.replace_with(replacement)
 for el in s.find_all(True):
  for attr in ['data-original','data-img-zoom-url','data-content-cover-bg']:
   val=el.get(attr,'')
   if val.startswith('/assets/'):
    if el.name=='img' and attr=='data-original':el['src']=val
    elif attr in ['data-original','data-content-cover-bg'] and el.name!='img':
     el['style']=el.get('style','')+f';background-image:url("{val}");'
  if el.has_attr('href') and el['href'].startswith('https://psy-pws.uz'):el['href']=el['href'].replace('https://psy-pws.uz','',1) or '/'
  for attr in ['data-tilda-formskey','data-tilda-project-api']:
   el.attrs.pop(attr,None)
 s.head.append(BeautifulSoup('<style>html{overflow-x:hidden} img{max-width:100%}</style>','html.parser'))
 p.write_text(str(s))
 refs=[];missing=[]
 for el in s.find_all(True):
  for attr in ['src','href','data-original','data-content-cover-bg']:
   v=el.get(attr,'')
   if v.startswith('/assets/'):
    refs.append(v)
    if not (root/'dist'/v.lstrip('/').split('?')[0]).exists():missing.append(v)
 report[str(p.relative_to(root/'dist'))]={'local_references':len(refs),'missing_assets':missing,'forms':len(s.find_all('form')),'external_scripts':[t['src'] for t in s.find_all('script',src=True) if t['src'].startswith('http')]}
(root/'validation.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps(report,ensure_ascii=False))
