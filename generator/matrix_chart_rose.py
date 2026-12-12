"""Схема Матрицы судьбы (копия claude/Справочник/matrix_chart.py, палитра под бежево-розовое оформление)."""
import math
import sys

from matrix_calc import matrix, rod_lines, age_points, r

C = 450.0
R = 330.0
W = 900
INK = '#4a2b33'
PLUM = '#8a4a63'


def pt(angle_deg, rad=R):
    a = math.radians(angle_deg)
    return C + rad * math.cos(a), C - rad * math.sin(a)


def lerp(p, q, t):
    return p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t


def build(date):
    m = matrix(date)
    rod = rod_lines(date)
    ages = age_points(date)
    o = []
    add = o.append
    add(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-55 -5 {W + 110} {W + 250}" font-family="Lora, DejaVu Serif, serif">')
    add(f'<rect x="-55" y="-5" width="{W + 110}" height="{W + 250}" fill="#fffaf6"/>')
    add('<defs><marker id="ab" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">'
        '<path d="M0,0 L10,5 L0,10 z" fill="#5b7bb0"/></marker>'
        '<marker id="ar" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">'
        '<path d="M0,0 L10,5 L0,10 z" fill="#c4607a"/></marker></defs>')
    keys = ['Б', 'Е', 'В', 'Ё', 'Г', 'Ж', 'Д', 'З']
    ang = {'Б': 180, 'Е': 135, 'В': 90, 'Ё': 45, 'Г': 0, 'Ж': -45, 'Д': -90, 'З': -135}
    P = {k: pt(ang[k]) for k in keys}
    P['А'] = (C, C)

    def line(p, q, col, w, extra=''):
        add(f'<line x1="{p[0]:.1f}" y1="{p[1]:.1f}" x2="{q[0]:.1f}" y2="{q[1]:.1f}" '
            f'stroke="{col}" stroke-width="{w}" {extra}/>')

    oct_pts = ' '.join(f'{P[k][0]:.1f},{P[k][1]:.1f}' for k in keys)
    add(f'<polygon points="{oct_pts}" fill="none" stroke="#c9a7b2" stroke-width="1.6"/>')
    for sq in (['Б', 'В', 'Г', 'Д'], ['Е', 'Ё', 'Ж', 'З']):
        s = ' '.join(f'{P[k][0]:.1f},{P[k][1]:.1f}' for k in sq)
        add(f'<polygon points="{s}" fill="none" stroke="{INK}" stroke-width="2.4"/>')
    add(f'<circle cx="{C}" cy="{C}" r="{R*0.52:.0f}" fill="none" stroke="{INK}" stroke-width="1.3"/>')
    line(P['Б'], P['Г'], INK, 1.4)
    line(P['В'], P['Д'], INK, 1.4)
    line(lerp(P['А'], P['Ж'], 0.08), lerp(P['А'], P['Е'], 0.52), '#5b7bb0', 2, 'marker-end="url(#ab)"')
    line(lerp(P['А'], P['Е'], 0.08), lerp(P['А'], P['Ж'], 0.52), '#5b7bb0', 2, 'marker-end="url(#ab)"')
    line(lerp(P['А'], P['З'], 0.08), lerp(P['А'], P['Ё'], 0.52), '#c4607a', 2, 'marker-end="url(#ar)"')
    line(lerp(P['А'], P['Ё'], 0.08), lerp(P['А'], P['З'], 0.52), '#c4607a', 2, 'marker-end="url(#ar)"')
    for k, txt, col in (('Е', 'линия мужского рода', '#5b7bb0'), ('Ё', 'линия женского рода', '#c4607a')):
        mx, my = lerp(P['А'], P[k], 0.36)
        rot = -45 if k == 'Ё' else 45
        add(f'<text x="{mx:.1f}" y="{my:.1f}" font-size="12" fill="{col}" text-anchor="middle" '
            f'transform="rotate({rot} {mx:.1f} {my:.1f})" dy="-7">{txt}</text>')

    fr = [0.16 + i * 0.68 / 6 for i in range(7)]
    for i, k in enumerate(keys):
        p0, p1 = P[k], P[keys[(i + 1) % 8]]
        dx, dy = p1[0] - p0[0], p1[1] - p0[1]
        L = math.hypot(dx, dy)
        nx, ny = dy / L, -dx / L
        if (p0[0] + nx - C) ** 2 + (p0[1] + ny - C) ** 2 < (p0[0] - C) ** 2 + (p0[1] - C) ** 2:
            nx, ny = -nx, -ny
        seg = ages[i * 8 + 1: i * 8 + 8]
        for t, (lbl, a, v) in zip(fr, seg):
            x, y = lerp(p0, p1, t)
            big = lbl.endswith('5') and ',' not in lbl
            add(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{4 if big else 2.6}" fill="{INK}"/>')
            ex, ey = x + nx * 17, y + ny * 17
            add(f'<text x="{ex:.1f}" y="{ey + 4:.1f}" font-size="{13 if big else 11.5}" '
                f'font-weight="{"bold" if big else "normal"}" text-anchor="middle" fill="#2e1d22">{v}</text>')
            ix, iy = x - nx * 13, y - ny * 13
            txt = f'{lbl} лет' if big else lbl
            add(f'<text x="{ix:.1f}" y="{iy + 3:.1f}" font-size="{9.5 if big else 7.5}" '
                f'font-weight="{"bold" if big else "normal"}" text-anchor="middle" fill="#8a6a72">{txt}</text>')
    for i, k in enumerate(keys):
        x, y = pt(ang[k], R + (104 if ang[k] in (0, 180) else 84))
        add(f'<text x="{x:.1f}" y="{y + 4:.1f}" font-size="12.5" font-weight="bold" '
            f'text-anchor="middle" fill="{PLUM}">{i * 10} лет</text>')

    ST = {
        'big_p': (34, '#a9587c', '#fff', 27), 'big_r': (34, '#d0646b', '#fff', 27),
        'center': (36, '#f0cf8a', '#2e1d22', 30), 'corner': (31, '#fff', '#2e1d22', 26),
        'blue': (19, '#5b7bb0', '#fff', 16), 'lblue': (18, '#86b3d9', '#fff', 15),
        'green': (17, '#79ad7e', '#fff', 14), 'orange': (18, '#e09a5a', '#fff', 15),
        'small': (16, '#fff', '#2e1d22', 14),
    }

    def dot(p, v, style, letter=None, lpos=None):
        rad, fill, tc, fs = ST[style]
        stroke = '#2e1d22' if fill == '#fff' else 'none'
        add(f'<circle cx="{p[0]:.1f}" cy="{p[1]:.1f}" r="{rad}" fill="{fill}" stroke="{stroke}" stroke-width="2"/>')
        add(f'<text x="{p[0]:.1f}" y="{p[1] + fs * 0.36:.1f}" font-size="{fs}" font-weight="bold" '
            f'text-anchor="middle" fill="{tc}">{v}</text>')
        if letter:
            lx, ly = lpos
            add(f'<circle cx="{lx:.1f}" cy="{ly:.1f}" r="11" fill="{PLUM}"/>'
                f'<text x="{lx:.1f}" y="{ly + 4:.1f}" font-size="12.5" font-weight="bold" '
                f'text-anchor="middle" fill="#fff">{letter}</text>')

    A = P['А']
    axes = [('Б', 'Б2', 'Б1', 'big_p', 'blue', 'lblue'), ('В', 'В2', 'В1', 'big_p', 'blue', 'lblue'),
            ('Г', 'Г2', 'Г1', 'big_r', 'small', 'orange'), ('Д', 'Д2', 'Д1', 'big_r', 'small', 'orange')]
    for k, mid, inn, s0, s1, s2 in axes:
        for t, key, st in ((0.16, mid, s1), (0.29, inn, s2)):
            p = lerp(P[k], A, t)
            dot(p, m[key], st)
            tx, ty = (p[0], p[1] - 25) if k in 'БГ' else (p[0] + 27, p[1] + 4)
            add(f'<text x="{tx:.1f}" y="{ty:.1f}" font-size="10.5" font-weight="bold" '
                f'text-anchor="middle" fill="#8a6a72">{key}</text>')
    dot(lerp(P['Б'], A, 0.58), r(m['Б1'] + m['А']), 'green')
    dot(lerp(P['В'], A, 0.58), r(m['В1'] + m['А']), 'green')

    names = {'Е': 'Род отца, духовная', 'Ж': 'Род отца, материальная',
             'Ё': 'Род матери, духовная', 'З': 'Род матери, материальная'}
    for k, nm in names.items():
        _, mid, inn = rod[nm]
        dot(lerp(P[k], A, 0.17), mid, 'small')
        dot(lerp(P[k], A, 0.30), inn, 'small')

    g1 = lerp(P['Г'], A, 0.29); d1 = lerp(P['Д'], A, 0.29)
    kp = lerp(g1, d1, 0.5)
    kp = (kp[0] - 30, kp[1] - 30)
    lp = lerp(g1, kp, 0.5); ip = lerp(kp, d1, 0.5)
    line(g1, kp, '#a08890', 1.4, 'stroke-dasharray="5,4"'); line(kp, d1, '#a08890', 1.4, 'stroke-dasharray="5,4"')
    dot(lp, m['Л'], 'small'); dot(kp, m['К'], 'small'); dot(ip, m['И'], 'small')
    for p, ch in ((lp, 'Л'), (kp, 'К'), (ip, 'И')):
        add(f'<text x="{p[0] - 22:.1f}" y="{p[1] - 14:.1f}" font-size="11" font-weight="bold" fill="{PLUM}">{ch}</text>')
    add(f'<text x="{lp[0] + 18:.1f}" y="{lp[1] - 18:.1f}" font-size="30" font-weight="bold" fill="#5e9a68">$</text>')
    add(f'<text x="{ip[0] - 46:.1f}" y="{ip[1] + 26:.1f}" font-size="28" fill="#d0646b">♥</text>')

    for k in keys:
        style = 'corner' if k in 'ЕЁЖЗ' else ('big_p' if k in 'БВ' else 'big_r')
        dot(P[k], m[k], style, k, pt(ang[k], R + 52))
    dot(A, m['А'], 'center', 'А', (C, C + 47))
    add(f'<text x="{C}" y="{C + 74}" font-size="11" text-anchor="middle" fill="#8a6a72" stroke="#fffaf6" stroke-width="3" paint-order="stroke">ЗОНА КОМФОРТА</text>')

    y0 = W + 22
    add(f'<line x1="0" y1="{y0 - 14}" x2="{W}" y2="{y0 - 14}" stroke="#e8d3d8" stroke-width="1"/>')
    left = [('А', 'центр, зона комфорта'), ('Б', 'внешнее проявление (день)'), ('В', 'главный талант (месяц)'),
            ('Г', 'материальная карма (год)'), ('Д', 'кармический хвост'), ('Е', 'вдохновение; род отца'),
            ('Ё', 'триггер; род матери'), ('Ж, З', 'усилители')]
    right = [('Б1 / Б2', 'родители / дети'), ('В1, В2', 'дополнительные таланты'), ('Г1', 'вход в финансы'),
             ('Г2', 'отношение к материальному'), ('Д1', 'вход в отношения, полудуал'), ('Д2', 'помощница хвоста'),
             ('К / И / Л', 'дуал / взаимоотношения / прибыль'), ('●', 'зелёные — анахата; на диагоналях — род')]
    for col, items in ((10, left), (455, right)):
        for i, (k, txt) in enumerate(items):
            yy = y0 + i * 27
            add(f'<text x="{col}" y="{yy}" font-size="14" font-weight="bold" fill="{PLUM}">{k}</text>'
                f'<text x="{col + 78}" y="{yy}" font-size="14" fill="#2e1d22">{txt}</text>')
    add('</svg>')
    return '\n'.join(o)


if __name__ == '__main__':
    open(sys.argv[2], 'w', encoding='utf-8').write(build(sys.argv[1]))
    print('saved', sys.argv[2])
