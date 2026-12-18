"""
Kur'an veri dosyalarını üretir. Geliştirici bilgisayarında elle çalıştırılır;
indirilen paketlerdeki kod ÇALIŞTIRILMAZ, yalnızca veri olarak okunur.

    npm pack quran-json@3.1.2 quran-meta@7.1.0   (ayrı bir klasörde açın)
    python3 -I scripts/build_quran_data.py <quran-json/package> <quran-meta/package>

- Arapça metin: quran-json (QuranEnc.com Uthmani metni, Medine Mushafı / Hafs) — harfi harfine.
- Türkçe sure adları ve ayet sayıları: quran-meta (MIT, Hafs).
- Ayet sayıları iki bağımsız kaynakta karşılaştırılır; tek fark varsa dosya üretilmez.
- Meal bu dosyalarda YOKTUR: meal yalnızca sunucu üzerinden QuranEnc'ten gelir.
"""
import hashlib
import json
import os
import re
import sys

qj, qm = sys.argv[1], sys.argv[2]
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'data', 'quran')

quran = json.load(open(os.path.join(qj, 'dist', 'quran.json'), encoding='utf8'))
dist = os.path.join(qm, 'dist')
hafs_src = open(os.path.join(dist, next(f for f in os.listdir(dist) if f.startswith('HafsLists-'))), encoding='utf8').read()
tr_src = open(os.path.join(dist, next(f for f in os.listdir(dist) if re.match(r'surah\.tr-.*\.js$', f))), encoding='utf8').read()

sl = hafs_src[hafs_src.index('SurahList: ['):]
rows = re.findall(r'\[\s*(-?\d+),\s*(\d+),\s*(\d+),\s*(\d+),\s*"([^"]*)",\s*(true|false)\s*\]', sl)
counts = [int(r[1]) for r in rows[1:115]]
names = re.findall(r'\["([^"]+)",\s*"([^"]+)"\]', tr_src)
if len(counts) != 114 or len(names) != 114:
    sys.exit(f'Beklenmeyen veri: {len(counts)} sayı, {len(names)} ad')

surahs, total = [], 0
for n in range(1, 115):
    c = quran[n - 1]
    if c['id'] != n or len(c['verses']) != counts[n - 1] or c['total_verses'] != counts[n - 1]:
        sys.exit(f'Sure {n}: ayet sayısı uyuşmuyor (quran-json {len(c["verses"])}, quran-meta {counts[n - 1]})')
    total += counts[n - 1]
    surahs.append({'n': n, 'name': names[n - 1][0], 'meaning': names[n - 1][1], 'nameAr': c['name'], 'ayahs': counts[n - 1]})
if total != 6236:
    sys.exit(f'Toplam ayet {total} (6236 olmalı)')

pool = json.load(open(os.path.join(root, 'daily-pool.json'), encoding='utf8'))
verses = {}
for ref in pool['refs']:
    m = re.fullmatch(r'(\d+):(\d+)(?:-(\d+))?', ref)
    if not m:
        sys.exit(f'Geçersiz referans {ref}')
    s, a = int(m[1]), int(m[2])
    b = int(m[3] or a)
    if not (1 <= s <= 114 and 1 <= a <= b <= counts[s - 1] and b - a <= 3):
        sys.exit(f'{ref}: sure/ayet aralığı geçersiz')
    for v in range(a, b + 1):
        t = quran[s - 1]['verses'][v - 1]
        if t['id'] != v:
            sys.exit(f'{s}:{v} sırası bozuk')
        verses[f'{s}:{v}'] = t['text']

blob = json.dumps(verses, ensure_ascii=False, separators=(',', ':'))
checksum = hashlib.sha256(blob.encode('utf8')).hexdigest()
with open(os.path.join(root, 'surahs.json'), 'w', encoding='utf8') as f:
    json.dump(
        {'source': 'quran-meta@7.1.0 (MIT; Hafs ayet sayıları, Türkçe adlar) + quran-json@3.1.2 (QuranEnc.com Arapça sure adları)', 'surahs': surahs},
        f, ensure_ascii=False, indent=1)
with open(os.path.join(root, 'arabic-pool.json'), 'w', encoding='utf8') as f:
    json.dump(
        {
            'source': {
                'name': "QuranEnc.com — Kur'an-ı Kerim Uthmani metni (Medine Mushafı, Hafs rivayeti)",
                'url': 'https://quranenc.com',
                'via': 'quran-json@3.1.2 (npm)',
                'note': 'Metin harfi harfine kopyalanmıştır; değiştirilmez.',
            },
            'sha256': checksum,
            'verses': verses,
        },
        f, ensure_ascii=False, indent=1)
print(f'Tamam: 114 sure, {len(verses)} ayet, sha256 {checksum[:16]}')
