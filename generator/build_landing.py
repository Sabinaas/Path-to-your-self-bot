"""Собирает разбор в одну самодостаточную HTML-страницу (лендинг).

python3 build_landing.py разбор.md схема.svg out.html "Заголовок вкладки" [ВОЗРАСТ ЭНЕРГИЯ_ГОДА] [out.pdf]
Интерактив: конфетти (при открытии и по касанию), символ энергии года вокруг возраста,
подсветка читаемого раздела и карточки года, активный пункт меню, полоса прогресса.
Если указан out.pdf — печатная версия A4 в том же стиле, без анимаций (Playwright/Chromium).
"""
import base64
import html
import re
import subprocess
import sys

md, svg, out, title = sys.argv[1:5]

frag = subprocess.run(['pandoc', md, '-f', 'markdown+lists_without_preceding_blankline', '-t', 'html5', '--section-divs'],
                      capture_output=True, text=True, check=True).stdout

# --- поздравление → hero
greet = ''
m = re.search(r'<section[^>]*class="level1 greeting">(.*?)</section>', frag, re.S)
if m:
    greet = m.group(1)
    frag = frag.replace(m.group(0), '')
frag = re.sub(r'<div style="page-break-after: always"></div>', '', frag)
NO_GREET = not greet

# --- главный заголовок и схема убираем из потока: они будут в своём блоке
h1 = re.search(r'<h1[^>]*>(.*?)</h1>', frag, re.S)
page_h1 = re.sub('<[^>]+>', '', h1.group(1)) if h1 else title
frag = re.sub(r'(<section id="[^"]*" class="level1">)\s*<h1[^>]*>.*?</h1>', r'\1', frag, count=1, flags=re.S)
frag = re.sub(r'<figure>.*?</figure>|<p><img[^>]*></p>|<img[^>]*>', '', frag, count=1, flags=re.S)
cap = re.search(r'<p class="note" style="text-align:center[^"]*">(.*?)</p>', frag, re.S)
caption = cap.group(1) if cap else ''
if cap:
    frag = frag.replace(cap.group(0), '')

# --- карточки лет: подразделы «40 лет · даты · энергия N»
frag = re.sub(r'<section id="([^"]+)" class="level([34])">(\s*<h\2[^>]*>\s*\d+\s+(?:лет|год|года)\s+·)',
              r'<section id="\1" class="level\2 card">\3', frag)

# --- таблицы в прокручиваемую обёртку
frag = re.sub(r'(<table.*?</table>)', r'<div class="tbl">\1</div>', frag, flags=re.S)

# --- навигация по разделам второго уровня
nav = []
for sid, head in re.findall(r'<section id="([^"]+)" class="level2[^"]*">\s*<h2[^>]*>(.*?)</h2>', frag, re.S):
    text = re.sub('<[^>]+>', '', head)
    text = re.sub(r'^[IVXа]+\.\s*', '', text).replace('📚 ', '')
    short = text.split(':')[0]
    short = {'Как устроена матрица': 'Как устроена', 'Использованные материалы из базы знаний': 'Книги'}.get(short, short)
    nav.append(f'<a href="#{sid}">{html.escape(short)}</a>')

badge = f'<div class="badge">{sys.argv[5]}</div>' if len(sys.argv) > 5 else ''
if len(sys.argv) > 6:   # символ энергии года: возраст внутри фигуры
    sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
    from gift_symbols import badge_html
    badge = badge_html(sys.argv[5], re.search(r'\d+', sys.argv[6]).group())

# --- энергии матрицы: числа 1–22 жирным фиолетовым
UNITS = r'(?:лет|год|года|годам|годы|раз|раза|точ|позиц|предназнач|чакр|карточ|кн|тыс|%|мес|дн|недел|минут|час|ч\.|предлож|шаг|вопрос|сфер|линий|линии|энергий|раздел|января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря|человек|знак)'
NUM = re.compile(r'(?<!\d)(?<!\d[.,:/–-])\b([1-9]|1\d|2[0-2])\b(?![.,/:]\d|[–-]\d|\d|\s?' + UNITS + r')')
def mark_energies(h):
    out = []
    for part in re.split(r'(<[^>]+>)', h):
        if part.startswith('<'):
            out.append(part)
        else:
            out.append(NUM.sub(r'<b class="e">\1</b>', part))
    return ''.join(out)

frag = mark_energies(frag)
greet = mark_energies(greet)
if NO_GREET:
    nm = page_h1.split('—')[-1].strip()
    greet = (f'<h1>{html.escape(nm.split(",")[0])}</h1>'
             f'<p style="text-align:center">Твоя карта символических тем: ядро личности, таланты, деньги, отношения, род, '
             f'предназначения и ближайшие десять лет — год за годом.</p>')
svg_b64 = base64.b64encode(open(svg, 'rb').read()).decode()

CSS = """
:root{color-scheme:light;--ink:#2a2a2a;--soft:#6b5b7b;--violet:#4a2d73;--plum:#7a3b8f;--rose:#c06c9b;--gold:#d4a24c;--line:#e3d8ef;--bg:#fdfbff;--card:#ffffff;--tint:#f7f2fb}
*{box-sizing:border-box}
html{scroll-behavior:smooth;scroll-padding-top:70px;background:var(--bg)}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.7 "Lora",Georgia,"DejaVu Serif",serif;-webkit-font-smoothing:antialiased}
h1,h2,h3,h4,nav,th,.eyebrow,.scroll,.badge{font-family:"Manrope","DejaVu Sans",system-ui,sans-serif}
a{color:var(--plum)}
.wrap{max-width:860px;margin:0 auto;padding:0 16px}
/* праздничный фон: конфетти */
.festive{position:relative;overflow:hidden;background:
 url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20width%3D%22320%22%20height%3D%22320%22%20viewBox%3D%220%200%20320%20320%22%3E%0A%3Cg%20opacity%3D%220.75%22%3E%0A%3Ccircle%20cx%3D%2224%22%20cy%3D%2230%22%20r%3D%225%22%20fill%3D%22%23e9a8c9%22/%3E%3Ccircle%20cx%3D%22210%22%20cy%3D%2222%22%20r%3D%224%22%20fill%3D%22%23d4a24c%22/%3E%0A%3Ccircle%20cx%3D%22290%22%20cy%3D%22140%22%20r%3D%226%22%20fill%3D%22%23b89be6%22/%3E%3Ccircle%20cx%3D%22120%22%20cy%3D%22260%22%20r%3D%224%22%20fill%3D%22%23d4a24c%22/%3E%0A%3Ccircle%20cx%3D%2260%22%20cy%3D%22190%22%20r%3D%223%22%20fill%3D%22%23b89be6%22/%3E%3Ccircle%20cx%3D%22250%22%20cy%3D%22280%22%20r%3D%225%22%20fill%3D%22%23e9a8c9%22/%3E%0A%3Crect%20x%3D%22150%22%20y%3D%2280%22%20width%3D%2212%22%20height%3D%225%22%20rx%3D%222%22%20fill%3D%22%23b89be6%22%20transform%3D%22rotate%2835%20156%2082%29%22/%3E%0A%3Crect%20x%3D%2240%22%20y%3D%22110%22%20width%3D%2212%22%20height%3D%225%22%20rx%3D%222%22%20fill%3D%22%23d4a24c%22%20transform%3D%22rotate%28-25%2046%20112%29%22/%3E%0A%3Crect%20x%3D%22230%22%20y%3D%22200%22%20width%3D%2212%22%20height%3D%225%22%20rx%3D%222%22%20fill%3D%22%23e9a8c9%22%20transform%3D%22rotate%2860%20236%20202%29%22/%3E%0A%3Crect%20x%3D%22170%22%20y%3D%22300%22%20width%3D%2210%22%20height%3D%224%22%20rx%3D%222%22%20fill%3D%22%23b89be6%22%20transform%3D%22rotate%28-50%20175%20302%29%22/%3E%0A%3Cpath%20d%3D%22M95%2040%20l3%208%208%203-8%203-3%208-3-8-8-3%208-3z%22%20fill%3D%22%23d4a24c%22/%3E%0A%3Cpath%20d%3D%22M270%2070%20l2.5%206%206%202.5-6%202.5-2.5%206-2.5-6-6-2.5%206-2.5z%22%20fill%3D%22%23b89be6%22/%3E%0A%3Cpath%20d%3D%22M200%20160%20l2%205%205%202-5%202-2%205-2-5-5-2%205-2z%22%20fill%3D%22%23e9a8c9%22/%3E%0A%3Cpath%20d%3D%22M20%20280%20l2.5%206%206%202.5-6%202.5-2.5%206-2.5-6-6-2.5%206-2.5z%22%20fill%3D%22%23d4a24c%22/%3E%0A%3C/g%3E%3C/svg%3E"),
 radial-gradient(circle at 8% 18%,#f1c6dd 0 6px,transparent 7px),
 radial-gradient(circle at 92% 12%,#e8d49e 0 5px,transparent 6px),
 radial-gradient(circle at 85% 78%,#cdb5f2 0 7px,transparent 8px),
 radial-gradient(circle at 14% 82%,#e8d49e 0 4px,transparent 5px),
 radial-gradient(circle at 50% 6%,#cdb5f2 0 4px,transparent 5px),
 radial-gradient(circle at 70% 40%,#f1c6dd 0 3px,transparent 4px),
 radial-gradient(circle at 28% 45%,#cdb5f2 0 3px,transparent 4px),
 linear-gradient(180deg,#f7f0fc 0%,#fdfbff 100%)}
.hero{padding:56px 0 40px;text-align:center}
.heart-badge{position:relative;width:150px;height:150px;margin:0 auto 4px;animation:beat 2.4s ease-in-out infinite;filter:drop-shadow(0 12px 22px rgba(122,59,143,.35))}
.heart-badge svg{width:100%;height:100%;overflow:visible}
.hb-num{position:absolute;left:0;right:0;top:30%;text-align:center;color:#fff;font:800 48px "Manrope",sans-serif;line-height:1;text-shadow:0 2px 6px rgba(0,0,0,.2)}
.hb-cap{font:700 13px "Manrope",sans-serif;letter-spacing:.14em;text-transform:uppercase;color:var(--rose);margin-bottom:14px}
@keyframes beat{0%,100%{transform:scale(1)}12%{transform:scale(1.08)}24%{transform:scale(1)}36%{transform:scale(1.05)}48%{transform:scale(1)}}
#confetti{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:4}
@media (prefers-reduced-motion:reduce){.heart-badge{animation:none}}
.badge{display:inline-flex;align-items:center;justify-content:center;width:96px;height:96px;border-radius:50%;background:linear-gradient(145deg,#7a3b8f,#4a2d73);color:#fff;font-size:40px;font-weight:800;box-shadow:0 0 0 6px #fff,0 0 0 8px var(--gold),0 12px 30px rgba(74,45,115,.25);margin-bottom:18px}
.hero .eyebrow{letter-spacing:.2em;text-transform:uppercase;font-size:13px;color:var(--plum);font-weight:700}
.greet{background:#fff;border:1px solid var(--line);border-left:6px solid var(--plum);border-radius:18px;padding:34px 34px 26px;margin:22px auto 0;max-width:760px;text-align:left;box-shadow:0 14px 40px rgba(122,59,143,.12)}
.greet h1{font-size:clamp(32px,6.5vw,50px);line-height:1.15;margin:0 0 22px;color:var(--plum);text-align:center;font-weight:800}
.greet h1::after{content:"";display:block;width:90px;height:3px;margin:16px auto 0;background:linear-gradient(90deg,var(--rose),var(--gold));border-radius:3px}
.greet p{font-size:clamp(17px,2.3vw,19px);margin:0 0 15px}
.greet strong{color:var(--violet)}
.greet .note{font-size:13.5px;color:var(--soft);font-style:italic;margin-top:22px}
.scroll{display:inline-block;margin-top:28px;color:#fff;text-decoration:none;background:linear-gradient(90deg,#7a3b8f,#4a2d73);border-radius:99px;padding:13px 28px;font-weight:700;font-size:15px;box-shadow:0 8px 22px rgba(74,45,115,.3)}
/* меню */
nav{position:sticky;top:0;z-index:5;background:rgba(253,251,255,.94);backdrop-filter:blur(8px);border-bottom:1px solid var(--line)}
nav .wrap{display:flex;gap:8px;overflow-x:auto;padding:10px 16px;scrollbar-width:none}
nav a.active{background:linear-gradient(90deg,#7a3b8f,#4a2d73);color:#fff;border-color:transparent;box-shadow:0 4px 12px rgba(74,45,115,.3)}
b.e{color:#7a3b8f;font-weight:800;font-family:"Manrope",sans-serif}
th b.e{color:#fff}
nav a{flex:0 0 auto;transition:background .2s,color .2s;font-size:14px;font-weight:600;text-decoration:none;color:var(--violet);background:var(--tint);border:1px solid var(--line);border-radius:99px;padding:6px 14px;white-space:nowrap}
/* схема */
.chart{padding:44px 0 6px;text-align:center}
.chart h2{margin:0 0 4px}
.chart .sub{color:var(--soft);margin:0 0 18px;font-family:"Manrope",sans-serif}
.chart img{width:100%;max-width:820px;background:#fff;border-radius:18px;border:1px solid var(--line);box-shadow:0 10px 40px rgba(74,45,115,.10);padding:10px}
.chart .cap{color:var(--soft);font-size:14px;margin:10px 0 0}
/* разделы — как в PDF */
body{background-image:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20width%3D%22320%22%20height%3D%22320%22%20viewBox%3D%220%200%20320%20320%22%3E%0A%3Cg%20opacity%3D%220.75%22%3E%0A%3Ccircle%20cx%3D%2224%22%20cy%3D%2230%22%20r%3D%225%22%20fill%3D%22%23e9a8c9%22/%3E%3Ccircle%20cx%3D%22210%22%20cy%3D%2222%22%20r%3D%224%22%20fill%3D%22%23d4a24c%22/%3E%0A%3Ccircle%20cx%3D%22290%22%20cy%3D%22140%22%20r%3D%226%22%20fill%3D%22%23b89be6%22/%3E%3Ccircle%20cx%3D%22120%22%20cy%3D%22260%22%20r%3D%224%22%20fill%3D%22%23d4a24c%22/%3E%0A%3Ccircle%20cx%3D%2260%22%20cy%3D%22190%22%20r%3D%223%22%20fill%3D%22%23b89be6%22/%3E%3Ccircle%20cx%3D%22250%22%20cy%3D%22280%22%20r%3D%225%22%20fill%3D%22%23e9a8c9%22/%3E%0A%3Crect%20x%3D%22150%22%20y%3D%2280%22%20width%3D%2212%22%20height%3D%225%22%20rx%3D%222%22%20fill%3D%22%23b89be6%22%20transform%3D%22rotate%2835%20156%2082%29%22/%3E%0A%3Crect%20x%3D%2240%22%20y%3D%22110%22%20width%3D%2212%22%20height%3D%225%22%20rx%3D%222%22%20fill%3D%22%23d4a24c%22%20transform%3D%22rotate%28-25%2046%20112%29%22/%3E%0A%3Crect%20x%3D%22230%22%20y%3D%22200%22%20width%3D%2212%22%20height%3D%225%22%20rx%3D%222%22%20fill%3D%22%23e9a8c9%22%20transform%3D%22rotate%2860%20236%20202%29%22/%3E%0A%3Crect%20x%3D%22170%22%20y%3D%22300%22%20width%3D%2210%22%20height%3D%224%22%20rx%3D%222%22%20fill%3D%22%23b89be6%22%20transform%3D%22rotate%28-50%20175%20302%29%22/%3E%0A%3Cpath%20d%3D%22M95%2040%20l3%208%208%203-8%203-3%208-3-8-8-3%208-3z%22%20fill%3D%22%23d4a24c%22/%3E%0A%3Cpath%20d%3D%22M270%2070%20l2.5%206%206%202.5-6%202.5-2.5%206-2.5-6-6-2.5%206-2.5z%22%20fill%3D%22%23b89be6%22/%3E%0A%3Cpath%20d%3D%22M200%20160%20l2%205%205%202-5%202-2%205-2-5-5-2%205-2z%22%20fill%3D%22%23e9a8c9%22/%3E%0A%3Cpath%20d%3D%22M20%20280%20l2.5%206%206%202.5-6%202.5-2.5%206-2.5-6-6-2.5%206-2.5z%22%20fill%3D%22%23d4a24c%22/%3E%0A%3C/g%3E%3C/svg%3E");background-size:420px;background-attachment:fixed}
main section.level2{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:30px 28px;margin:26px 0;box-shadow:0 4px 18px rgba(74,45,115,.05)}
h2{color:var(--violet);font-size:clamp(23px,3.6vw,29px);line-height:1.25;margin:0 0 16px;font-weight:800;padding-bottom:10px;border-bottom:2px solid var(--line)}
h2::before{content:"✦ ";color:var(--gold)}
h3{color:var(--plum);font-size:20px;margin:28px 0 8px;font-weight:700}
h4{color:var(--violet);font-size:17px;margin:22px 0 6px}
strong{color:#3a2358}
p{margin:0 0 14px}
ul,ol{padding-left:22px}
li{margin:5px 0}
li::marker{color:var(--plum)}
hr{border:none;border-top:1px solid var(--line);margin:24px 0}
.tbl{overflow-x:auto;margin:14px 0;border-radius:12px;border:1px solid #cbbfdd}
table{border-collapse:collapse;width:100%;font-size:15px;line-height:1.45}
th{background:var(--violet);color:#fff;text-align:left;padding:9px 11px;font-size:14px;font-weight:700}
td{padding:8px 11px;border-top:1px solid #cbbfdd;vertical-align:top;background:#fff}
tr:nth-child(even) td{background:#f5f1fa}
.glossary col:first-child{width:30%}
.note{color:var(--soft)}
footer{text-align:center;font:14px "Manrope",sans-serif;color:var(--soft);padding:34px 16px 70px}
footer .heart{color:var(--rose);font-size:22px;display:block;margin-bottom:6px}
.top{position:fixed;right:16px;bottom:16px;width:46px;height:46px;border-radius:50%;background:linear-gradient(145deg,#7a3b8f,#4a2d73);color:#fff;display:flex;align-items:center;justify-content:center;text-decoration:none;font:700 20px sans-serif;box-shadow:0 6px 20px rgba(74,45,115,.3)}
@media (max-width:600px){body{font-size:16px}main section.level2{padding:22px 16px;border-radius:16px}.greet{padding:26px 18px 20px}.hero{padding:40px 0 30px}table{font-size:14px}}
/* карточки лет */
section.card{background:#fbf8fe;border:1px solid #dccfee;border-radius:16px;padding:0 18px 6px;margin:16px 0;overflow:hidden}
section.card>h4,section.card>h3{margin:0 -18px 12px;padding:11px 18px;background:linear-gradient(90deg,#efe4f8,#f9eef5);color:var(--violet)}
/* подсветка читаемого блока */
main section.level2{position:relative;transition:background .45s,opacity .45s,transform .45s,box-shadow .45s,border-color .45s}
.js main section.level2{opacity:.42;transform:scale(.985)}
.js main section.level2.on{opacity:1;transform:none;background:#f6eefe;border-color:#a978cf;box-shadow:0 0 0 3px rgba(122,59,143,.22),0 14px 40px rgba(74,45,115,.18)}
.js main section.level2.on::after{content:"";position:absolute;left:-1px;top:24px;bottom:24px;width:4px;border-radius:4px;background:linear-gradient(var(--plum),var(--gold))}
section.card{transition:opacity .4s,box-shadow .4s,transform .4s}
.js section.on section.card{opacity:.55}
.js section.on section.card.on{opacity:1;transform:translateY(-2px);background:#fff;border-color:#a978cf;box-shadow:0 0 0 3px #e2c9f5,0 10px 26px rgba(74,45,115,.18)}
.js section.on section.card.on>h4,.js section.on section.card.on>h3{background:linear-gradient(90deg,#7a3b8f,#4a2d73);color:#fff}
.js section.on section.card.on>h4 b.e,.js section.on section.card.on>h3 b.e{color:#fff}
.prog{position:fixed;left:0;top:0;height:3px;width:0;background:linear-gradient(90deg,var(--plum),var(--rose),var(--gold));z-index:9}
@media (prefers-reduced-motion:reduce){main section.level2,section.card{transition:none}}
@media print{nav,.top,.scroll{display:none}main section.level2{box-shadow:none}}
"""

PRINT_CSS = """
@page{size:A4;margin:12mm 0}
html,body{-webkit-print-color-adjust:exact;print-color-adjust:exact;background:#fdfbff}
body{font-size:12.4pt;background-attachment:scroll}
.pagebg{position:fixed;inset:0;z-index:-1;background:#fdfbff BODYPAT;background-size:420px}
.wrap{max-width:none;padding:0 14mm}
nav,.top,.scroll,.tap,#confetti{display:none!important}
.heart-badge{animation:none;width:105px;height:105px}
.greet h1{font-size:28pt;margin-bottom:12px}
.greet p{font-size:11pt;line-height:1.5;margin-bottom:8px}
.hero{padding:10mm 0 0;break-after:page;background:none}
.greet{box-shadow:none;padding:9mm 10mm 6mm}
.chart{padding:6mm 0 0;break-after:page}
.chart img{max-height:240mm;width:auto;max-width:100%;box-shadow:none}
main section.level2{box-shadow:none;margin:0 0 7mm;padding:8mm 9mm 5mm;break-inside:auto;-webkit-box-decoration-break:clone;box-decoration-break:clone}
h2,h3,h4{break-after:avoid}
tr,section.card,li{break-inside:avoid}
.tbl{overflow:visible}
footer{padding:8mm 0 10mm}
"""

BODYPAT = re.search(r'body\{background-image:(url\("data:image/svg\+xml,[^"]+"\))', CSS).group(1)
PRINT_CSS = PRINT_CSS.replace('BODYPAT', BODYPAT)

JS = r"""<canvas id="confetti"></canvas>
<script>
(function(){
  var c=document.getElementById('confetti'),x=c.getContext('2d'),W,H,dpr=Math.min(window.devicePixelRatio||1,2);
  var still=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var COLORS=['#b89be6','#e9a8c9','#d4a24c','#7a3b8f','#f1c6dd','#e8d49e'];
  var P=[];
  function size(){W=innerWidth;H=innerHeight;c.width=W*dpr;c.height=H*dpr;x.setTransform(dpr,0,0,dpr,0,0);}
  size();addEventListener('resize',size);
  function piece(px,py,burst){var a=Math.random()*Math.PI*2,sp=burst?3+Math.random()*6:0;
    return {x:px,y:py,vx:burst?Math.cos(a)*sp:(Math.random()-.5)*.6,vy:burst?Math.sin(a)*sp-3:.6+Math.random()*1.2,
      r:3+Math.random()*4,rot:Math.random()*6,vr:(Math.random()-.5)*.2,col:COLORS[Math.random()*COLORS.length|0],
      shape:Math.random()*3|0,life:burst?140+Math.random()*60:9999,burst:burst};}
  // мягкий снегопад конфетти на первом экране
  var AMBIENT=still?0:(W<600?22:40);
  for(var i=0;i<AMBIENT;i++){P.push(piece(Math.random()*W,Math.random()*H,false));}
  function burst(px,py,n){for(var i=0;i<n;i++)P.push(piece(px,py,true));}
  function star(r){x.beginPath();for(var i=0;i<4;i++){x.lineTo(0,-r*1.6);x.rotate(Math.PI/4);x.lineTo(0,-r*.5);x.rotate(Math.PI/4);}x.closePath();x.fill();}
  function tick(){
    x.clearRect(0,0,W,H);
    var heroOut=scrollY>H*0.9;
    for(var i=P.length-1;i>=0;i--){var p=P[i];
      p.x+=p.vx;p.y+=p.vy;p.rot+=p.vr;
      if(p.burst){p.vy+=.12;p.vx*=.99;p.life--;if(p.life<=0||p.y>H+20){P.splice(i,1);continue;}}
      else{p.vx+=Math.sin((p.y+i)*0.01)*0.01;if(p.y>H+10){p.y=-10;p.x=Math.random()*W;}}
      var alpha=p.burst?Math.min(1,p.life/40):(heroOut?0.35:0.9);
      x.save();x.globalAlpha=alpha;x.translate(p.x,p.y);x.rotate(p.rot);x.fillStyle=p.col;
      if(p.shape===0){x.beginPath();x.arc(0,0,p.r,0,7);x.fill();}
      else if(p.shape===1){x.fillRect(-p.r,-p.r/2.5,p.r*2,p.r/1.25);}
      else{star(p.r*.9);}
      x.restore();}
    requestAnimationFrame(tick);}
  requestAnimationFrame(tick);
  addEventListener('pointerdown',function(e){burst(e.clientX,e.clientY,still?0:45);});
  var hb=document.querySelector('.heart-badge');
  if(hb&&!still){setTimeout(function(){var r=hb.getBoundingClientRect();burst(r.left+r.width/2,r.top+r.height/2,90);},500);}
})();
</script>
<script>
(function(){document.documentElement.classList.add('js');
  var links=[].slice.call(document.querySelectorAll('nav a')),map={};
  links.forEach(function(a){map[decodeURIComponent(a.getAttribute('href').slice(1))]=a;});
  var secs=[].slice.call(document.querySelectorAll('main section.level2'));
  var cards=[].slice.call(document.querySelectorAll('section.card'));
  var bar=document.createElement('div');bar.className='prog';document.body.appendChild(bar);
  function top(e){var t=0;while(e){t+=e.offsetTop;e=e.offsetParent;}return t;}
  // страница может открываться внутри окна во всю высоту (нет своей прокрутки) —
  // тогда видимую часть узнаём через IntersectionObserver
  var vis=new Map(),last=null;
  function apply(cur,cc,prog){
    secs.forEach(function(s){s.classList.toggle('on',s===cur);});
    cards.forEach(function(k){k.classList.toggle('on',k===cc);});
    if(cur!==last){last=cur;links.forEach(function(a){a.classList.remove('active');});
      var a=cur&&map[cur.id];if(a){a.classList.add('active');var n=a.parentNode;n.scrollTo({left:a.offsetLeft-n.clientWidth/2+a.clientWidth/2,behavior:'smooth'});}}
    bar.style.width=Math.max(0,Math.min(100,prog))+'%';}
  function byScroll(){var y=scrollY+innerHeight*0.38,cur=null,cc=null;
    secs.forEach(function(s){if(top(s)<=y)cur=s;});
    if(!cur&&secs.length&&top(secs[0])<scrollY+innerHeight)cur=secs[0];
    cards.forEach(function(k){if(top(k)<=y&&top(k)+k.offsetHeight>scrollY)cc=k;});
    var h=document.documentElement.scrollHeight-innerHeight;apply(cur,cc,h>0?scrollY/h*100:0);}
  function best(list){var b=null,bv=0;list.forEach(function(x){var v=vis.get(x)||0;if(v>bv){bv=v;b=x;}});return b;}
  var hasIO='IntersectionObserver' in window;
  function byView(){var cur=best(secs),cc=best(cards);
    var h=document.documentElement.scrollHeight-innerHeight,i=cur?secs.indexOf(cur):-1;
    apply(cur,cc,(scrollY>0&&h>0)?scrollY/h*100:(i<0?0:(i+1)/secs.length*100));}
  function f(){if(hasIO)byView();else byScroll();}
  if('IntersectionObserver' in window){var th=[];for(var i=0;i<=50;i++)th.push(i/50);
    var io=new IntersectionObserver(function(es){es.forEach(function(e){vis.set(e.target,e.isIntersecting?e.intersectionRect.height:0);});byView();},{threshold:th});
    secs.concat(cards).forEach(function(x){io.observe(x);});}
  addEventListener('scroll',f,{passive:true});addEventListener('resize',f);f();
})();
</script>"""

def build(print_mode=False):
    return f"""<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<title>{html.escape(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,600;1,400&family=Manrope:wght@500;600;700;800&display=swap" rel="stylesheet">
<style>{CSS}{PRINT_CSS if print_mode else ""}</style>
</head>
<body>{'<div class="pagebg"></div>' if print_mode else ""}
<header class="hero festive" id="top"><div class="wrap">
{badge}
<div class="eyebrow">{html.escape(page_h1)}</div>
<div class="greet">{greet}</div>
<a class="scroll" href="#matrix">Открыть разбор ↓</a>
</div></header>
<nav><div class="wrap">{''.join(nav)}</div></nav>
<div class="wrap">
<section class="chart" id="matrix">
<h2>Твоя матрица</h2>
<p class="sub">{html.escape(page_h1)}</p>
<a href="data:image/svg+xml;base64,{svg_b64}" target="_blank" title="Открыть крупно"><img src="data:image/svg+xml;base64,{svg_b64}" alt="Схема матрицы судьбы"></a>
<p class="cap tap">Нажми на схему, чтобы открыть её крупно.</p>
<p class="cap">{caption}</p>
</section>
<main>
{frag}
</main>
</div>
<footer><span class="heart">♡</span>Символический язык для самопознания, а не предсказание событий.</footer>
{"" if print_mode else '<a class="top" href="#top" aria-label="Наверх">↑</a>' + JS}
</body>
</html>"""
page = build()
open(out, 'w', encoding='utf-8').write(page)
print('saved', out, len(page) // 1024, 'KB')

pdf = sys.argv[7] if len(sys.argv) > 7 else None
if pdf:
    import os, tempfile
    tmp = os.path.join(tempfile.mkdtemp(), 'print.html')
    open(tmp, 'w', encoding='utf-8').write(build(True))
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page()
        pg.goto('file://' + tmp)
        pg.wait_for_timeout(1500)
        pg.pdf(path=pdf, format='A4', print_background=True, prefer_css_page_size=True)
        b.close()
    print('saved', pdf, os.path.getsize(pdf) // 1024, 'KB')
