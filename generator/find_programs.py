"""Поиск программ Лисовской для всех линий матрицы (с учётом перестановок энергий).

Использование: python3 find_programs.py ДД.ММ.ГГГГ
"""
import itertools
import json
import os
import sys

from matrix_calc import matrix

HERE = os.path.dirname(os.path.abspath(__file__))
INDEX = json.load(open((os.path.join(HERE, 'program_index.json') if os.path.exists(os.path.join(HERE, 'program_index.json')) else os.path.join(HERE, 'out', 'program_index.json')), encoding='utf-8'))
KARMIC = {'Кармический хвост', 'Материальная карма'}


def find(triple):
    hits = []
    for p in sorted(set(itertools.permutations(triple))):
        key = '-'.join(map(str, p))
        if key in INDEX:
            hits.append((key, INDEX[key]))
    return hits


def report(date):
    m = matrix(date)
    print(f'Матрица {date}: Б={m["Б"]} В={m["В"]} Г={m["Г"]} Д={m["Д"]} А={m["А"]}')
    for line, triple in m['линии'].items():
        kind = 'кармическая' if line in KARMIC else 'простая'
        hits = find(triple)
        label = '; '.join(f'{k} ({", ".join(v)})' for k, v in hits) if hits else 'в книгах не найдена'
        print(f'  {line:20} {"-".join(map(str, triple)):9} [{kind}] → {label}')


if __name__ == '__main__':
    report(sys.argv[1] if len(sys.argv) > 1 else '12.11.1986')
