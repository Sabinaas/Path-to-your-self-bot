"""Символ энергии года для подарочного лендинга: 22 фигуры-медальона.

Возраст (например, 40) пишется внутри фигуры, подпись под ней — «энергия года — N».
Фигура выбирается по образу аркана, которому соответствует энергия.
Использование: badge_html(age, energy) -> HTML; python3 gift_symbols.py out.html — лист-превью.
"""
import html
import math

GOLD = '#d4a24c'
BASE = f'fill="url(#hg)" stroke="{GOLD}" stroke-width="3" stroke-linejoin="round"'
LINE = 'fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.6"'


def _star(n, r1, r2, cx=60, cy=60, rot=-90):
    pts = []
    for i in range(n * 2):
        r = r1 if i % 2 == 0 else r2
        a = math.radians(rot + i * 180 / n)
        pts.append(f'{cx + r * math.cos(a):.1f},{cy + r * math.sin(a):.1f}')
    return ' '.join(pts)


def _sparkle():
    pts = []
    for i in range(16):
        a = math.radians(-90 + i * 22.5)
        r = (58 if i % 4 == 0 else 46) if i % 2 == 0 else 33
        pts.append(f'{60 + r * math.cos(a):.1f},{60 + r * math.sin(a):.1f}')
    return ' '.join(pts)


def _flower():
    petals = ''.join(
        f'<circle cx="{60 + 34 * math.cos(math.radians(-90 + i * 72)):.1f}" '
        f'cy="{60 + 34 * math.sin(math.radians(-90 + i * 72)):.1f}" r="22" {BASE}/>' for i in range(5))
    return petals + f'<circle cx="60" cy="60" r="30" {BASE}/>'


def _sun():
    rays = ''.join(
        f'<polygon points="{60 + 40 * math.cos(math.radians(a - 9)):.1f},{60 + 40 * math.sin(math.radians(a - 9)):.1f} '
        f'{60 + 58 * math.cos(math.radians(a)):.1f},{60 + 58 * math.sin(math.radians(a)):.1f} '
        f'{60 + 40 * math.cos(math.radians(a + 9)):.1f},{60 + 40 * math.sin(math.radians(a + 9)):.1f}" '
        f'fill="{GOLD}"/>' for a in range(0, 360, 30))
    return rays + f'<circle cx="60" cy="60" r="40" {BASE}/>'


def _wheel():
    spokes = ''.join(
        f'<line x1="{60 + 40 * math.cos(math.radians(a)):.1f}" y1="{60 + 40 * math.sin(math.radians(a)):.1f}" '
        f'x2="{60 + 54 * math.cos(math.radians(a)):.1f}" y2="{60 + 54 * math.sin(math.radians(a)):.1f}" '
        f'stroke="{GOLD}" stroke-width="3"/>' for a in range(0, 360, 45))
    return f'<circle cx="60" cy="60" r="55" {BASE}/><circle cx="60" cy="60" r="40" {LINE}/>' + spokes


# энергия: (аркан, символ, svg-фигура, центр числа по y, размер шрифта)
SYMBOLS = {
    1: ('Маг', 'звезда-искра', f'<polygon points="{_sparkle()}" {BASE}/>', 61, 32),
    2: ('Жрица', 'зеркало', f'<ellipse cx="60" cy="58" rx="40" ry="52" {BASE}/>'
        f'<ellipse cx="60" cy="58" rx="31" ry="43" {LINE}/>', 59, 36),
    3: ('Императрица', 'цветок', _flower(), 61, 32),
    4: ('Император', 'корона', f'<path d="M12 100 L12 38 L38 62 L60 18 L82 62 L108 38 L108 100 Z" {BASE}/>'
        f'<circle cx="12" cy="36" r="5" fill="{GOLD}"/><circle cx="60" cy="16" r="5" fill="{GOLD}"/>'
        f'<circle cx="108" cy="36" r="5" fill="{GOLD}"/><line x1="18" y1="90" x2="102" y2="90" {LINE}/>', 72, 34),
    5: ('Иерофант', 'арка храма', f'<path d="M20 114 L20 54 A40 40 0 0 1 100 54 L100 114 Z" {BASE}/>'
        f'<path d="M30 114 L30 56 A30 30 0 0 1 90 56 L90 114" {LINE}/>', 72, 36),
    6: ('Влюблённые', 'сердце', '<path d="M60 112 C24 86 4 66 4 42 C4 24 18 12 34 12 C46 12 55 19 60 28 '
        f'C65 19 74 12 86 12 C102 12 116 24 116 42 C116 66 96 86 60 112Z" {BASE}/>', 55, 38),
    7: ('Колесница', 'орден победы', f'<path d="M42 84 L30 116 L44 108 L52 118 L58 88 Z" fill="{GOLD}"/>'
        f'<path d="M78 84 L90 116 L76 108 L68 118 L62 88 Z" fill="{GOLD}"/>'
        f'<polygon points="{_star(16, 52, 45, cy=52)}" {BASE}/><circle cx="60" cy="52" r="36" {LINE}/>', 53, 34),
    8: ('Справедливость', 'ромб равновесия', f'<path d="M60 4 L114 60 L60 116 L6 60 Z" {BASE}/>'
        f'<path d="M60 18 L100 60 L60 102 L20 60 Z" {LINE}/>', 61, 34),
    9: ('Отшельник', 'фонарь', f'<circle cx="60" cy="10" r="6" fill="none" stroke="{GOLD}" stroke-width="3"/>'
        f'<path d="M38 24 L82 24 L92 36 L28 36 Z" fill="{GOLD}"/>'
        f'<rect x="28" y="36" width="64" height="66" rx="12" {BASE}/>'
        f'<rect x="36" y="102" width="48" height="10" rx="3" fill="{GOLD}"/>', 70, 34),
    10: ('Колесо Фортуны', 'колесо', _wheel(), 61, 34),
    11: ('Сила', 'щит', f'<path d="M60 4 L108 18 L108 58 C108 88 86 106 60 116 C34 106 12 88 12 58 L12 18 Z" {BASE}/>'
         f'<path d="M60 16 L96 27 L96 58 C96 81 80 95 60 103 C40 95 24 81 24 58 L24 27 Z" {LINE}/>', 58, 36),
    12: ('Повешенный', 'кристалл', f'<path d="M60 4 L106 30 L106 90 L60 116 L14 90 L14 30 Z" {BASE}/>'
         f'<path d="M14 30 L60 46 L106 30 M60 46 L60 56" {LINE}/>', 80, 32),
    13: ('Смерть', 'бабочка', f'<path d="M58 54 C44 10 4 4 6 38 C8 58 34 64 58 60 Z" {BASE}/>'
         f'<path d="M62 54 C76 10 116 4 114 38 C112 58 86 64 62 60 Z" {BASE}/>'
         f'<path d="M58 64 C30 66 12 86 24 104 C36 118 54 98 58 76 Z" {BASE}/>'
         f'<path d="M62 64 C90 66 108 86 96 104 C84 118 66 98 62 76 Z" {BASE}/>'
         f'<ellipse cx="60" cy="62" rx="4" ry="26" fill="{GOLD}"/>', 62, 30),
    14: ('Умеренность', 'капля', '<path d="M60 4 C60 4 104 56 104 78 C104 100 84 116 60 116 '
         f'C36 116 16 100 16 78 C16 56 60 4 60 4 Z" {BASE}/>', 80, 36),
    15: ('Дьявол', 'пламя', '<path d="M60 4 C72 30 98 44 98 76 C98 100 80 116 60 116 C40 116 22 100 22 76 '
         f'C22 56 36 46 40 30 C48 44 50 50 56 54 C60 36 56 20 60 4 Z" {BASE}/>', 84, 34),
    16: ('Башня', 'башня', '<path d="M24 116 L24 18 L38 18 L38 30 L52 30 L52 18 L68 18 L68 30 L82 30 L82 18 '
         f'L96 18 L96 116 Z" {BASE}/><path d="M50 116 L50 100 A10 10 0 0 1 70 100 L70 116" {LINE}/>', 64, 34),
    17: ('Звезда', 'звезда надежды', f'<polygon points="{_star(5, 60, 30, cy=64)}" {BASE}/>', 68, 30),
    18: ('Луна', 'луна', f'<circle cx="60" cy="60" r="55" {BASE}/>'
         '<path d="M74 12 A50 50 0 1 1 22 92 A44 44 0 1 0 74 12 Z" fill="#fff" fill-opacity=".14"/>', 61, 38),
    19: ('Солнце', 'солнце', _sun(), 61, 34),
    20: ('Суд', 'колокол', '<path d="M60 10 C38 10 30 30 30 52 L30 76 L14 96 L106 96 L90 76 L90 52 C90 30 82 10 60 10 Z" '
         f'{BASE}/><circle cx="60" cy="106" r="8" fill="{GOLD}"/>'
         f'<circle cx="60" cy="7" r="5" fill="none" stroke="{GOLD}" stroke-width="3"/>', 62, 34),
    21: ('Мир', 'земной шар', f'<circle cx="60" cy="60" r="55" {BASE}/><ellipse cx="60" cy="60" rx="24" ry="55" {LINE}/>'
         f'<path d="M5 60 L115 60 M13 32 L107 32 M13 88 L107 88" {LINE}/>', 61, 38),
    22: ('Шут', 'воздушный шар', '<path d="M60 4 C88 4 106 26 106 50 C106 78 80 94 60 98 C40 94 14 78 14 50 '
         f'C14 26 32 4 60 4 Z" {BASE}/><path d="M54 98 L66 98 L60 106 Z" fill="{GOLD}"/>'
         f'<path d="M60 106 C52 110 68 114 58 120" fill="none" stroke="{GOLD}" stroke-width="2"/>'
         f'<path d="M34 30 C40 18 50 14 58 13" {LINE}/>', 51, 38),
}

DEFS = ('<defs><linearGradient id="hg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e07aa8"/>'
        '<stop offset=".55" stop-color="#9b3f8f"/><stop offset="1" stop-color="#4a2d73"/></linearGradient></defs>')


def badge_html(age, energy):
    energy = int(energy)
    arcana, sym, shape, ny, fs = SYMBOLS[energy]
    cap = f'энергия года — {energy}'
    return (f'<div class="heart-badge" title="{html.escape(cap)} · {arcana} · {sym}">'
            f'<svg viewBox="0 0 120 120" role="img" aria-label="{html.escape(str(age))}, {cap}">{DEFS}{shape}'
            f'<text x="60" y="{ny}" text-anchor="middle" dominant-baseline="central" fill="#fff" '
            f'font-family="Manrope, sans-serif" font-weight="800" font-size="{fs}" '
            f'style="paint-order:stroke" stroke="rgba(60,20,70,.25)" stroke-width="2">{html.escape(str(age))}</text>'
            f'</svg></div><div class="hb-cap">{html.escape(cap)}</div>')


if __name__ == '__main__':
    import sys
    cells = ''.join(f'<div class="c">{badge_html(40, e)}<small>{SYMBOLS[e][0]} · {SYMBOLS[e][1]}</small></div>'
                    for e in range(1, 23))
    page = ('<!doctype html><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Manrope:wght@700;800'
            '&display=swap" rel="stylesheet"><style>body{background:#f7effa;font-family:Manrope,sans-serif;margin:0;padding:20px}'
            '.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:18px}'
            '.c{text-align:center;background:#fff;border-radius:16px;padding:14px 6px}'
            '.heart-badge{width:130px;height:130px;margin:0 auto;filter:drop-shadow(0 8px 14px rgba(122,59,143,.3))}'
            '.heart-badge svg{width:100%;height:100%;overflow:visible}'
            '.hb-cap{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#c06a98;font-weight:700;margin:6px 0 2px}'
            'small{color:#6b4a7a}</style><div class="g">' + cells + '</div>')
    open(sys.argv[1] if len(sys.argv) > 1 else 'symbols.html', 'w').write(page)
