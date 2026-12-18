"""
NÛR marka görselleri: tek kaynak SVG geometrisinden bütün uygulama ikonları ve açılış görseli.

    python3 -I scripts/brand/build_brand_assets.py

Gerekenler: rsvg-convert (librsvg) ve ImageMagick `convert` (alfa kanalını kaldırmak için).
Çıktılar assets/images/ ve assets/brand/ altına yazılır. Elle düzenlemeyin; bu betiği değiştirip yeniden çalıştırın.
"""
import math
import os
import subprocess
import tempfile

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
IMG = os.path.join(ROOT, 'assets', 'images')
BRAND = os.path.join(ROOT, 'assets', 'brand')
os.makedirs(BRAND, exist_ok=True)

EMERALD = '#173B32'
EMERALD_DEEP = '#0F2A23'
EMERALD_LIGHT = '#21503F'
GOLD = '#C5A66A'
GOLD_LIGHT = '#E6D3A1'
GOLD_DEEP = '#9C7C43'
IVORY = '#F3EBDD'


def r(x):
    return f'{x:.2f}'.rstrip('0').rstrip('.')


def star_points(cx, cy, outer):
    inner = outer * math.cos(math.pi / 4) / math.cos(math.pi / 8)
    pts = []
    for i in range(16):
        rad = outer if i % 2 == 0 else inner
        a = i * math.pi / 8 - math.pi / 2
        pts.append(f'{r(cx + rad * math.cos(a))},{r(cy + rad * math.sin(a))}')
    return ' '.join(pts)


def crescent_path(cx, cy, R, thickness=0.42):
    """Uygulamadaki Crescent bileşeniyle aynı geometri (src/design/ornaments/geometry.ts)."""
    rr = R * 0.82
    d = R * thickness
    ix = (R * R - rr * rr + d * d) / (2 * d)
    iy = math.sqrt(max(R * R - ix * ix, 0))
    top = f'{r(cx + ix)} {r(cy - iy)}'
    bottom = f'{r(cx + ix)} {r(cy + iy)}'
    return f'M{top} A{r(R)} {r(R)} 0 1 0 {bottom} A{r(rr)} {r(rr)} 0 1 1 {top} Z'


GOLD_DEFS = f'''
  <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="{GOLD_LIGHT}"/>
    <stop offset="0.5" stop-color="{GOLD}"/>
    <stop offset="1" stop-color="{GOLD_DEEP}"/>
  </linearGradient>'''


def lattice(size, step, opacity, color=GOLD):
    """İznik esinli sekiz köşeli yıldız örgüsü (çok soluk, yalnızca doku)."""
    out = []
    n = int(size / step) + 2
    for i in range(-1, n):
        for j in range(-1, n):
            cx = i * step + (step / 2 if j % 2 else 0)
            cy = j * step * 0.87
            out.append(f'<polygon points="{star_points(cx, cy, step * 0.3)}" fill="none" stroke="{color}" stroke-width="{r(step * 0.025)}"/>')
    return f'<g opacity="{opacity}">{"".join(out)}</g>'


def mark(cx, cy, R, fill='url(#gold)', solid=False):
    """Marka işareti: çift telli sekiz köşeli yıldız (tezhip) içinde yıldızlı hilal."""
    outer = f'<polygon points="{star_points(cx, cy, R)}" fill="none" stroke="{fill}" stroke-width="{r(R * 0.055)}" stroke-linejoin="round"/>'
    inner = f'<polygon points="{star_points(cx, cy, R * 0.86)}" fill="none" stroke="{fill}" stroke-width="{r(R * 0.018)}" stroke-linejoin="round" opacity="{1 if solid else 0.85}"/>'
    cres = f'<path d="{crescent_path(cx - R * 0.07, cy, R * 0.44)}" fill="{fill}"/>'
    small = f'<polygon points="{star_points(cx + R * 0.30, cy - R * 0.02, R * 0.12)}" fill="{fill}"/>'
    return outer + inner + cres + small


def background(size, deep=False):
    c0, c1 = (EMERALD, EMERALD_DEEP) if deep else (EMERALD_LIGHT, EMERALD)
    return f'''
  <radialGradient id="bg" cx="0.5" cy="0.42" r="0.75">
    <stop offset="0" stop-color="{c0}"/>
    <stop offset="1" stop-color="{c1}"/>
  </radialGradient>''', f'<rect width="{size}" height="{size}" fill="url(#bg)"/>' + lattice(size, size / 6, 0.07)


def svg(size_w, size_h, defs, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{size_w}" height="{size_h}" viewBox="0 0 {size_w} {size_h}"><defs>{defs}</defs>{body}</svg>'


def render(svg_text, out_png, w, h=None, flatten=None):
    with tempfile.NamedTemporaryFile('w', suffix='.svg', delete=False) as f:
        f.write(svg_text)
        path = f.name
    args = ['rsvg-convert', '-w', str(w), '-h', str(h or w), path, '-o', out_png]
    subprocess.run(args, check=True)
    if flatten:
        # Mağaza ikonları alfa kanalı içeremez (App Store).
        subprocess.run(['convert', out_png, '-background', flatten, '-alpha', 'remove', '-alpha', 'off', out_png], check=True)
    os.unlink(path)


def write_svg(name, text):
    with open(os.path.join(BRAND, name), 'w', encoding='utf8') as f:
        f.write(text)


S = 1024

# 1) Ana ikon (iOS, genel, Play 512): zümrüt zemin, soluk örgü, altın işaret. Alfa yok.
bg_defs, bg_body = background(S)
icon = svg(S, S, GOLD_DEFS + bg_defs, bg_body + mark(S / 2, S / 2, 340))
write_svg('icon.svg', icon)
render(icon, os.path.join(IMG, 'icon.png'), S, flatten=EMERALD)
render(icon, os.path.join(BRAND, 'play-store-icon-512.png'), 512, flatten=EMERALD)
render(icon, os.path.join(IMG, 'favicon.png'), 48, flatten=EMERALD)

# 2) Android uyarlanabilir ikon: ön plan güvenli alanda (çap ≈ %61), arka plan ayrı.
fg = svg(S, S, GOLD_DEFS, mark(S / 2, S / 2, 270))
write_svg('android-foreground.svg', fg)
render(fg, os.path.join(IMG, 'android-icon-foreground.png'), S)
bgonly = svg(S, S, bg_defs, bg_body)
render(bgonly, os.path.join(IMG, 'android-icon-background.png'), S, flatten=EMERALD)
mono = svg(S, S, '', mark(S / 2, S / 2, 270, fill='#FFFFFF', solid=True))
render(mono, os.path.join(IMG, 'android-icon-monochrome.png'), S)

# 3) Android bildirim ikonu: yalnızca beyaz siluet, saydam zemin (sistem renklendirir).
notif = svg(96, 96, '', f'<path d="{crescent_path(44, 48, 34)}" fill="#FFFFFF"/><polygon points="{star_points(70, 46, 13)}" fill="#FFFFFF"/>')
render(notif, os.path.join(IMG, 'notification-icon.png'), 96)

# 4) Açılış görseli: işaret + NÛR yazısı + نور (saydam; zemin rengi yapılandırmadan gelir).
SW, SH = 1024, 1280
splash = svg(
    SW,
    SH,
    GOLD_DEFS,
    mark(SW / 2, 470, 330)
    + f'<text x="{SW / 2}" y="1010" text-anchor="middle" font-family="Cormorant Garamond" font-weight="600" font-size="190" letter-spacing="40" fill="url(#gold)">NÛR</text>'
    + f'<text x="{SW / 2}" y="1190" text-anchor="middle" font-family="Amiri Quran" font-size="120" fill="{GOLD}" opacity="0.9">نور</text>',
)
write_svg('splash.svg', splash)
render(splash, os.path.join(IMG, 'splash-icon.png'), SW, SH)

print('Tamam: icon.png, android-icon-*.png, notification-icon.png, splash-icon.png, favicon.png, brand/play-store-icon-512.png')
