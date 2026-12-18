"""store/listing.md içindeki mağaza alanlarının karakter sınırlarını denetler."""
import os, re, sys

p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'store', 'listing.md')
t = open(p, encoding='utf8').read()

def after(label, start=0):
    i = t.index(label, start)
    rest = t[i + len(label):]
    m = re.match(r'\s*\n?(.+?)\n', rest)
    return m.group(1).strip(), i

checks = []
tr = t.index('## Türkçe'); en = t.index('## English')
for label, lim in [('**Ad (≤30):**', 30), ('**Alt başlık (≤30):**', 30), ('**Tanıtım metni (≤170):**', 170),
                   ('**Anahtar kelimeler (≤100, virgülle, boşluksuz):**', 100), ('**Uygulama adı (≤30):**', 30), ('**Kısa açıklama (≤80):**', 80)]:
    v, _ = after(label, tr); checks.append((label, len(v), lim))
for label, lim in [('**Name (≤30):**', 30), ('**Subtitle (≤30):**', 30), ('**Promotional text (≤170):**', 170), ('**Keywords (≤100):**', 100), ('**Play short description (≤80):**', 80)]:
    i = t.index(label, en); v = t[i + len(label):].split('\n')[0].strip(); checks.append((label, len(v), lim))
d0 = t.index('**Açıklama (≤4000):**') + len('**Açıklama (≤4000):**'); d1 = t.index('### Google Play')
desc = t[d0:d1].strip(); checks.append(('Açıklama', len(desc), 4000))
bad = False
for label, n, lim in checks:
    ok = n <= lim; bad |= not ok
    print(f"{'OK ' if ok else 'AŞIM'} {n:5d}/{lim:<5d} {label}")
sys.exit(1 if bad else 0)
