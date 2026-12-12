"""Сборка разбора в два формата: HTML (экран, навигация, подсветка) и PDF (A4).
Стиль проекта по умолчанию: бежево-розовый, узорная подложка.

python3 build_razbor.py разбор.md ДД.ММ.ГГГГ "Имя" out_basename
Нужны рядом: matrix_calc.py, matrix_chart_rose.py. Для PDF — google-chrome/chromium или Python Playwright.
Результат: out_basename.html и out_basename.pdf

Подсветка читаемого раздела и карточки года работает и на обычной странице, и когда страница
открыта внутри окна во всю высоту (ссылка-artifact): видимая часть определяется через IntersectionObserver.
Карточки лет — подразделы с заголовком «36 лет · даты · энергия N» (### или ####).
"""
import base64
import html
import re
import subprocess
import sys
import urllib.parse

import os, shutil, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from matrix_calc import matrix
import matrix_chart_rose
md, DATE, NAME, BASE = sys.argv[1:5]
tmp = tempfile.mkdtemp()
svg = os.path.join(tmp, 'chart.svg'); open(svg, 'w', encoding='utf-8').write(matrix_chart_rose.build(DATE))
out_html = BASE + '.html'; out_print = os.path.join(tmp, 'print.html')
MM = matrix(DATE)
MONTHS = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря']
d_, m_, y_ = DATE.split('.'); DATE_H = f'{int(d_)} {MONTHS[int(m_)-1]} {y_}'

frag = subprocess.run(['pandoc', md, '-f', 'markdown+lists_without_preceding_blankline', '-t', 'html5',
                       '--section-divs'], capture_output=True, text=True, check=True).stdout

h1 = re.search(r'<h1[^>]*>(.*?)</h1>', frag, re.S)
title = re.sub('<[^>]+>', '', h1.group(1)) if h1 else 'Матрица судьбы'
frag = re.sub(r'(<section id="[^"]*" class="level1">)\s*<h1[^>]*>.*?</h1>', r'\1', frag, count=1, flags=re.S)
frag = re.sub(r'(<table.*?</table>)', r'<div class="tbl">\1</div>', frag, flags=re.S)
# карточки лет
frag = re.sub(r'<section id="([^"]+)" class="level([34])">(\s*<h\2[^>]*>\s*\d+\s+(?:лет|год|года)\s+·)',
              r'<section id="\1" class="level\2 card">\3', frag)

nav = []
for sid, head in re.findall(r'<section id="([^"]+)" class="level2[^"]*">\s*<h2[^>]*>(.*?)</h2>', frag, re.S):
    text = re.sub('<[^>]+>', '', head)
    text = re.sub(r'^[IVXа]+\.\s*', '', text).replace('📚 ', '')
    short = {'Как читать этот разбор': 'Как читать',
             'Как устроена матрица: что показывает каждая точка': 'Точки',
             'Использованные материалы из базы знаний': 'Книги',
             'Близкие люди: для чего они в твоей жизни': 'Близкие',
             'Близкие: для чего вы в жизни друг друга': 'Близкие',
             'Дети: для чего пришли': 'Дети',
             'Чакры: символическая карта': 'Чакры',
             'Ближайшие десять лет': '10 лет',
             'Текущий период и ближайшие десять лет': '10 лет',
             'Текущий жизненный период': 'Сейчас',
             'Финансы и профессиональная реализация': 'Финансы',
             'Личность и жизненные сценарии': 'Сценарии',
             'Практические рекомендации': 'Рекомендации',
             'Интегративный анализ': 'Итог'}.get(text, text.split(':')[0])
    nav.append(f'<a href="#{sid}">{html.escape(short)}</a>')

UNITS = (r'(?:лет|год|года|годам|годы|раз|раза|точ|позиц|предназнач|чакр|карточ|кн|тыс|%|мес|дн|недел|минут|час|'
         r'предлож|шаг|вопрос|сфер|линий|линии|энерги|раздел|января|февраля|марта|апреля|мая|июня|июля|августа|'
         r'сентября|октября|ноября|декабря|человек|знак|тем)')
NUM = re.compile(r'(?<!\d)(?<!\d[.,:/–-])\b([1-9]|1\d|2[0-2])\b(?![.,/:]\d|[–-]\d|\d|\s?' + UNITS + r')')


def mark(h):
    out = []
    for part in re.split(r'(<[^>]+>)', h):
        out.append(part if part.startswith('<') else NUM.sub(r'<b class="e">\1</b>', part))
    return ''.join(out)


frag = mark(frag)
svg_b64 = base64.b64encode(open(svg, 'rb').read()).decode()

PATTERN = '''<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180">
<g fill="none" stroke="#e3b9c3" stroke-width="1.1" opacity="0.55">
<path d="M90 18c10 14 10 28 0 40c-10-12-10-26 0-40z"/>
<path d="M90 162c10-14 10-28 0-40c-10 12-10 26 0 40z"/>
<path d="M18 90c14-10 28-10 40 0c-12 10-26 10-40 0z"/>
<path d="M162 90c-14-10-28-10-40 0c12 10 26 10 40 0z"/>
<circle cx="90" cy="90" r="14"/><circle cx="90" cy="90" r="5"/>
<path d="M58 58c8 2 14 8 16 16M122 58c-8 2-14 8-16 16M58 122c8-2 14-8 16-16M122 122c-8-2-14-8-16-16"/>
</g>
<g fill="#e7c3cc" opacity="0.5">
<circle cx="0" cy="0" r="3"/><circle cx="180" cy="0" r="3"/><circle cx="0" cy="180" r="3"/><circle cx="180" cy="180" r="3"/>
<path d="M0 0l6 14l-6-4l-6 4z" transform="translate(0 0) rotate(45)"/>
</g>
<g fill="none" stroke="#d9aab6" stroke-width="0.9" opacity="0.45">
<path d="M0 30c8 0 14 6 14 14M30 0c0 8 6 14 14 14M180 30c-8 0-14 6-14 14M150 0c0 8-6 14-14 14"/>
<path d="M0 150c8 0 14-6 14-14M30 180c0-8 6-14 14-14M180 150c-8 0-14-6-14-14M150 180c0-8-6-14-14-14"/>
</g>
</svg>'''
PAT = 'url("data:image/svg+xml,' + urllib.parse.quote(PATTERN) + '")'

CSS = """
:root{color-scheme:light;--ink:#3b2a2e;--soft:#7d6268;--rose:#b5647d;--deep:#7e3f57;--blush:#f3dbe0;
--beige:#f7efe6;--cream:#fffaf5;--line:#ead3d6;--gold:#c79a63;--card:#fffdfa}
*{box-sizing:border-box}
html{background:var(--beige);scroll-behavior:smooth;scroll-padding-top:64px}
body{margin:0;color:var(--ink);font:17px/1.72 "Lora",Georgia,"DejaVu Serif",serif;
background-color:var(--beige);background-image:PAT;background-size:180px 180px;-webkit-font-smoothing:antialiased}
.wrap{max-width:880px;margin:0 auto;padding:0 16px}
.hero{text-align:center;padding:64px 16px 46px;background:
radial-gradient(ellipse at 50% 0%,rgba(243,219,224,.95) 0,rgba(247,239,230,.4) 60%,transparent 75%)}
.hero .eyebrow{letter-spacing:.28em;text-transform:uppercase;font-size:12.5px;color:var(--rose);font-weight:600}
.hero h1{font-size:clamp(34px,6vw,54px);line-height:1.12;margin:14px 0 8px;color:var(--deep);font-weight:600;font-style:italic}
.hero .date{font-size:18px;color:var(--soft)}
.hero .orn{display:block;margin:20px auto 0;width:160px;height:14px;
background:linear-gradient(90deg,transparent,var(--gold) 20%,var(--gold) 80%,transparent) center/100% 1px no-repeat}
.hero .orn::after{content:"❦";display:block;color:var(--rose);font-size:20px;line-height:14px;background:var(--beige);width:34px;margin:0 auto}
.keys{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:26px}
.keys span{background:var(--card);border:1px solid var(--line);border-radius:99px;padding:6px 14px;font-size:14.5px;color:var(--soft)}
.keys b{color:var(--deep);font-size:16px}
nav{position:sticky;top:0;z-index:5;background:rgba(251,244,238,.95);backdrop-filter:blur(6px);border-bottom:1px solid var(--line)}
nav .wrap{display:flex;gap:8px;overflow-x:auto;padding:10px 16px;scrollbar-width:none}
nav a{flex:0 0 auto;font-size:14px;text-decoration:none;color:var(--deep);background:var(--card);border:1px solid var(--line);border-radius:99px;padding:5px 13px;white-space:nowrap}
nav a.active{background:var(--rose);color:#fff;border-color:var(--rose)}
.chart{text-align:center;padding:36px 0 8px}
.chart img{width:100%;background:#fffaf6;border-radius:20px;border:1px solid var(--line);box-shadow:0 10px 34px rgba(126,63,87,.10);padding:8px}
.chart .cap{color:var(--soft);font-size:14px;margin:8px 0 0}
main section.level2{background:var(--card);border:1px solid var(--line);border-radius:22px;padding:30px 30px 22px;margin:24px 0;
box-shadow:0 4px 20px rgba(126,63,87,.06);position:relative}
main section.level2::before{content:"";position:absolute;inset:6px;border:1px solid #f1e2e4;border-radius:17px;pointer-events:none}
h2{color:var(--deep);font-size:clamp(23px,3.6vw,29px);line-height:1.25;margin:0 0 16px;font-weight:600;padding-bottom:12px;
background:linear-gradient(90deg,var(--gold),transparent) bottom left/120px 1px no-repeat}
h2::before{content:"❧ ";color:var(--rose);font-size:.85em}
h3{color:var(--rose);font-size:20px;margin:26px 0 8px;font-weight:600;font-style:italic}
h4{color:var(--deep);font-size:18px;margin:20px 0 8px}
p{margin:0 0 13px}
strong{color:#5a2c3c}
ul,ol{padding-left:22px}li{margin:5px 0}li::marker{color:var(--rose)}
.tbl{overflow-x:auto;margin:14px 0;border-radius:14px;border:1px solid #e3c9ce}
table{border-collapse:collapse;width:100%;font-size:15px;line-height:1.45}
th{background:#c98599;color:#fff;text-align:left;padding:9px 11px;font-weight:600}
td{padding:8px 11px;border-top:1px solid #efdadd;vertical-align:top;background:#fffdfa}
tr:nth-child(even) td{background:#fbf1ef}
b.e{color:var(--deep);font-weight:700}
th b.e{color:#fff}
section.card{background:#fffaf6;border:1px solid #ebcdd4;border-radius:18px;padding:0 20px 8px;margin:16px 0;overflow:hidden}
section.card>h3,section.card>h4{margin:0 -20px 14px;padding:12px 20px;background:linear-gradient(90deg,#f3dbe0,#f8ece6);color:var(--deep);font-style:normal}
.sign{text-align:right;font-style:italic;color:var(--deep);font-size:18px;margin:26px 4px 6px}
footer{text-align:center;color:var(--soft);font-size:14px;padding:30px 16px 60px}
footer .f{color:var(--rose);font-size:22px;display:block}
.top{position:fixed;right:16px;bottom:16px;width:44px;height:44px;border-radius:50%;background:var(--rose);color:#fff;
display:flex;align-items:center;justify-content:center;text-decoration:none;font:700 20px sans-serif;box-shadow:0 6px 18px rgba(126,63,87,.3)}

main section.level2{transition:background .45s,opacity .45s,transform .45s,box-shadow .45s,border-color .45s}
.js main section.level2{opacity:.42;transform:scale(.985)}
.js main section.level2.on{opacity:1;transform:none;background:#fdf1f3;border-color:#d08aa0;box-shadow:0 0 0 3px rgba(181,100,125,.22),0 14px 40px rgba(126,63,87,.18)}
.js main section.level2.on::after{content:"";position:absolute;left:-1px;top:24px;bottom:24px;width:4px;border-radius:4px;background:linear-gradient(var(--rose),var(--gold))}
section.card{transition:opacity .4s,box-shadow .4s,transform .4s,background .4s}
.js section.on section.card{opacity:.55}
.js section.on section.card.on{opacity:1;transform:translateY(-2px);background:#fff;border-color:#d08aa0;box-shadow:0 0 0 3px #f0c3cf,0 10px 26px rgba(126,63,87,.16)}
.js section.on section.card.on>h3,.js section.on section.card.on>h4{background:linear-gradient(90deg,#b5647d,#7e3f57);color:#fff}
.js section.on section.card.on>h3 b.e,.js section.on section.card.on>h4 b.e{color:#fff}
.prog{position:fixed;left:0;top:0;height:3px;background:linear-gradient(90deg,var(--rose),var(--gold));z-index:9;width:0}
@media (prefers-reduced-motion:reduce){main section.level2,section.card{transition:none}}
@media (max-width:600px){body{font-size:16px}main section.level2{padding:22px 16px 16px;border-radius:18px}table{font-size:13.5px}}
""".replace('PAT', PAT)

PRINT_CSS = """
@page{size:A4;margin:11mm 0}
html,body{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-size:12.6pt}
.pagebg{position:fixed;inset:0;background-color:#f7efe6;background-image:PAT;background-size:150px 150px;z-index:-1}
.wrap{max-width:none;padding:0 15mm}
nav,.top{display:none}
.hero{padding:30mm 15mm 14mm;break-after:page}
.hero h1{font-size:40pt}
.chart{padding:12mm 0 0;break-after:page}
.chart img{max-height:255mm;width:auto;max-width:100%}
main section.level2{box-shadow:none;margin:0 0 7mm;padding:8mm 9mm 5mm;break-inside:auto;-webkit-box-decoration-break:clone;box-decoration-break:clone}
main section.level2:first-child{margin-top:12mm}
h2,h3,h4{break-after:avoid}
tr,section.card,ol li{break-inside:avoid}
.tbl{overflow:visible}
footer{padding:10mm 0 14mm}
""".replace('PAT', PAT)

JS = """<script>
(function(){document.documentElement.classList.add('js');
var l=[].slice.call(document.querySelectorAll('nav a')),m={};
l.forEach(function(a){m[decodeURIComponent(a.getAttribute('href').slice(1))]=a});
var s=[].slice.call(document.querySelectorAll('main section.level2')),cards=[].slice.call(document.querySelectorAll('section.card'));
var bar=document.createElement('div');bar.className='prog';document.body.appendChild(bar);
function top(e){var t=0;while(e){t+=e.offsetTop;e=e.offsetParent}return t}
var vis=new Map(),last=null,hasIO='IntersectionObserver' in window;
function apply(c,bc,p){s.forEach(function(x){x.classList.toggle('on',x===c)});
cards.forEach(function(k){k.classList.toggle('on',k===bc)});
if(c!==last){last=c;l.forEach(function(a){a.classList.remove('active')});var a=c&&m[c.id];
if(a){a.classList.add('active');var n=a.parentNode;n.scrollTo({left:a.offsetLeft-n.clientWidth/2+a.clientWidth/2,behavior:'smooth'})}}
bar.style.width=Math.max(0,Math.min(100,p))+'%'}
function byScroll(){var y=scrollY+innerHeight*0.38,c=null,bc=null;
s.forEach(function(x){if(top(x)<=y)c=x});if(!c&&s.length)c=s[0];
cards.forEach(function(k){if(top(k)<=y&&top(k)+k.offsetHeight>scrollY)bc=k});
var h=document.documentElement.scrollHeight-innerHeight;apply(c,bc,h>0?scrollY/h*100:0)}
function best(list){var b=null,bv=0;list.forEach(function(x){var v=vis.get(x)||0;if(v>bv){bv=v;b=x}});return b}
function byView(){var c=best(s),bc=best(cards),h=document.documentElement.scrollHeight-innerHeight,i=c?s.indexOf(c):-1;
apply(c,bc,(scrollY>0&&h>0)?scrollY/h*100:(i<0?0:(i+1)/s.length*100))}
function f(){if(hasIO)byView();else byScroll()}
if(hasIO){var th=[];for(var i=0;i<=50;i++)th.push(i/50);
var io=new IntersectionObserver(function(es){es.forEach(function(e){vis.set(e.target,e.isIntersecting?e.intersectionRect.height:0)});byView()},{threshold:th});
s.concat(cards).forEach(function(x){io.observe(x)})}
addEventListener('scroll',f,{passive:true});addEventListener('resize',f);f();
})();
</script>"""


def page(print_mode):
    b = MM['блок']; t = MM['линии']['Кармический хвост']
    keys = (f'<div class="keys"><span>центр <b>{MM["А"]}</b></span><span>талант <b>{MM["В"]}</b></span>'
            f'<span>хвост <b>{t[0]}-{t[1]}-{t[2]}</b></span><span>личное предназначение <b>{b["ЛП"]}</b></span>'
            f'<span>духовное <b>{b["ДП"]}</b></span></div>')
    head_fonts = '' if print_mode else (
        '<link rel="preconnect" href="https://fonts.googleapis.com">'
        '<link href="https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,600;0,700;1,400;1,600&display=swap" rel="stylesheet">')
    return f"""<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only"><title>Матрица судьбы · {html.escape(NAME)}</title>{head_fonts}
<style>{CSS}{PRINT_CSS if print_mode else ''}</style></head>
<body>{'<div class="pagebg"></div>' if print_mode else ''}
<header class="hero" id="top"><div class="eyebrow">Матрица судьбы · персональный разбор</div>
<h1>{html.escape(NAME)}</h1><div class="date">{DATE_H}</div><span class="orn"></span>{keys}</header>
<nav><div class="wrap">{''.join(nav)}</div></nav>
<div class="wrap">
<section class="chart" id="matrix"><img src="data:image/svg+xml;base64,{svg_b64}" alt="Схема матрицы судьбы">
<p class="cap">Схема матрицы: основное колесо, внутренние линии, родовые диагонали и возрастная шкала.</p></section>
<main>{frag}</main></div>
<footer><span class="f">❦</span>Символический язык для самопознания, а не предсказание событий.</footer>
{'' if print_mode else '<a class="top" href="#top" aria-label="Наверх">↑</a>' + JS}
</body></html>"""


open(out_html, 'w', encoding='utf-8').write(page(False))
open(out_print, 'w', encoding='utf-8').write(page(True))
pdf = os.path.abspath(BASE + '.pdf')
chrome = shutil.which('google-chrome') or shutil.which('chromium') or shutil.which('chromium-browser')
done = False
if chrome:
    subprocess.run([chrome, '--headless=new', '--no-sandbox', '--disable-gpu', '--no-pdf-header-footer',
                    '--print-to-pdf=' + pdf, out_print], capture_output=True, timeout=180)
    done = os.path.exists(pdf)
if not done:
    try:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            br = p.chromium.launch(); pg = br.new_page()
            pg.goto('file://' + out_print); pg.wait_for_timeout(1200)
            pg.pdf(path=pdf, format='A4', print_background=True, prefer_css_page_size=True)
            br.close()
        done = True
    except Exception as e:
        print('PDF не собран:', e)
if done and shutil.which('qpdf'):
    subprocess.run(['qpdf', '--replace-input', '--object-streams=generate', '--recompress-flate', pdf], capture_output=True)
print('ok:', out_html, pdf if done else '(без PDF)')
