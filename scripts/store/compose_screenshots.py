"""
Mağaza ekran görüntüsü tasarımı: ham ekran görüntüsünü NÛR çerçevesine (zümrüt zemin, İznik örgüsü,
altın çift tel, başlık) yerleştirir. Ayrıca Google Play öne çıkan görselini (1024×500) üretir.

    python3 -I scripts/store/compose_screenshots.py          # TASLAK filigranlı (örnek veriyle alınmış ham görüntüler)
    python3 -I scripts/store/compose_screenshots.py --final  # filigransız (YALNIZCA gerçek cihaz/gerçek veri görüntüleriyle)

Ham görüntüler: store/screenshots/raw/{iphone,ipad}/NN-ad.png
Çıktı: store/screenshots/{app-store-iphone-6.9,app-store-ipad-13,google-play-phone}/ ve store/screenshots/google-play-feature-graphic.png
Bütün çıktılar alfa kanalsız PNG'dir (App Store şartı).
"""
import asyncio
import unicodedata
import math
import os
import subprocess
import sys

from playwright.async_api import async_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
SHOTS = os.path.join(ROOT, 'store', 'screenshots')
FONTS = os.path.join(ROOT, 'assets', 'fonts')
FINAL = '--final' in sys.argv

CAPTIONS = {
    '01-zikirmatik': ('Tesbih gibi, dokundukça', 'Hedef, geri alma ve günlük geçmiş'),
    '02-namaz': ('Diyanet namaz vakitleri', 'Sıradaki vakte saniye saniye geri sayım'),
    '03-takvim': ('Diyanet dini takvimi', 'Hicri ve miladi tarih bir arada'),
    '04-dini-gun': ('Kandil ve bayramlar', 'Geri sayım ve isteğe bağlı hatırlatma'),
    '05-ayet': ('Her gün bir ayet', 'Arapça metin, meal, kaynak ve referans'),
    '06-ana-sayfa-koyu': ('Koyu tema', 'Telefonunuzun temasını izler'),
}

TARGETS = [
    # (klasör, ham kaynak, genişlik, yükseklik, başlık alanı, başlık punto)
    ('app-store-iphone-6.9', 'iphone', 1320, 2868, 560, 104),
    ('app-store-ipad-13', 'ipad', 2064, 2752, 520, 112),
    ('google-play-phone', 'iphone', 1080, 1920, 380, 72),
]


def star(cx, cy, R):
    inner = R * math.cos(math.pi / 4) / math.cos(math.pi / 8)
    pts = []
    for i in range(16):
        r = R if i % 2 == 0 else inner
        a = i * math.pi / 8 - math.pi / 2
        pts.append(f'{cx + r * math.cos(a):.1f},{cy + r * math.sin(a):.1f}')
    return ' '.join(pts)


def crescent(cx, cy, R, thickness=0.42):
    rr = R * 0.82
    d = R * thickness
    ix = (R * R - rr * rr + d * d) / (2 * d)
    iy = math.sqrt(max(R * R - ix * ix, 0))
    return f'M{cx + ix:.1f} {cy - iy:.1f} A{R:.1f} {R:.1f} 0 1 0 {cx + ix:.1f} {cy + iy:.1f} A{rr:.1f} {rr:.1f} 0 1 1 {cx + ix:.1f} {cy - iy:.1f} Z'


def lattice_svg(w, h, step):
    items = []
    for i in range(-1, int(w / step) + 2):
        for j in range(-1, int(h / (step * 0.87)) + 2):
            cx = i * step + (step / 2 if j % 2 else 0)
            cy = j * step * 0.87
            items.append(f'<polygon points="{star(cx, cy, step * 0.3)}" fill="none" stroke="#C5A66A" stroke-width="{step * 0.02:.1f}"/>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" style="position:absolute;inset:0;opacity:.07">{"".join(items)}</svg>'


FONT_CSS = f'''
@font-face {{ font-family: Cormorant; src: url("file://{FONTS}/CormorantGaramond_600SemiBold.ttf"); }}
@font-face {{ font-family: InterNur; src: url("file://{FONTS}/Inter_500Medium.ttf"); }}
@font-face {{ font-family: Amiri; src: url("file://{FONTS}/AmiriQuran_400Regular.ttf"); }}
'''


def page_html(w, h, cap_h, pt, title, sub, img):
    raw_w, raw_h = (1320, 2868) if 'iphone' in img else (2064, 2752)
    avail_h = h - cap_h - int(h * 0.035)
    bezel = int(w * 0.018)
    sh = avail_h - bezel * 2
    sw = int(sh * raw_w / raw_h)
    radius = int(sw * (0.11 if raw_w == 1320 else 0.045))
    ribbon = '' if FINAL else f'''
      <div style="position:absolute;top:{int(h*0.02)}px;right:{int(w*0.03)}px;padding:{int(pt*0.18)}px {int(pt*0.35)}px;
        border:2px dashed #E6D3A1;color:#E6D3A1;font:{int(pt*0.32)}px InterNur;letter-spacing:.12em;border-radius:12px;">
        TASLAK · ÖRNEK VERİ</div>'''
    return f'''<!DOCTYPE html><html><head><meta charset="utf-8"><style>{FONT_CSS}
      html,body{{margin:0;width:{w}px;height:{h}px;overflow:hidden}}
      body{{position:relative;background:radial-gradient(120% 80% at 50% 20%,#21503F 0%,#173B32 55%,#0F2A23 100%)}}
      .frame{{position:absolute;inset:{int(w*0.022)}px;border:3px solid #C5A66A;border-radius:{int(w*0.03)}px}}
      .frame::after{{content:"";position:absolute;inset:{int(w*0.008)}px;border:1px solid rgba(197,166,106,.55);border-radius:{int(w*0.024)}px}}
      .cap{{position:absolute;top:0;left:0;right:0;height:{cap_h}px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 8%}}
      h1{{margin:0;font:{pt}px/1.1 Cormorant;color:#E6D3A1;letter-spacing:.01em}}
      p{{margin:{int(pt*0.25)}px 0 0;font:{int(pt*0.42)}px/1.35 InterNur;color:#F3EBDD;opacity:.9}}
      .orn{{display:flex;align-items:center;gap:{int(pt*0.2)}px;margin-top:{int(pt*0.25)}px}}
      .orn span{{display:block;width:{int(pt*1.2)}px;height:2px;background:linear-gradient(90deg,transparent,#C5A66A)}}
      .orn span:last-child{{transform:scaleX(-1)}}
      .device{{position:absolute;left:50%;top:{cap_h}px;transform:translateX(-50%);padding:{bezel}px;background:#0b1f1a;border-radius:{radius+bezel}px;
        box-shadow:0 0 0 2px #C5A66A, 0 {int(h*0.01)}px {int(h*0.03)}px rgba(0,0,0,.45)}}
      .device img{{display:block;width:{sw}px;height:{sh}px;border-radius:{radius}px;object-fit:cover;object-position:top}}
    </style></head><body>
      {lattice_svg(w, h, w / 5)}
      <div class="frame"></div>
      <div class="cap"><h1>{title}</h1>
        <div class="orn"><span></span><svg width="{int(pt*0.4)}" height="{int(pt*0.4)}" viewBox="-10 -10 20 20"><polygon points="{star(0,0,10)}" fill="#C5A66A"/></svg><span></span></div>
        <p>{sub}</p></div>
      <div class="device"><img src="file://{img}"></div>
      {ribbon}
    </body></html>'''


def feature_html():
    w, h = 1024, 500
    mark = f'''<svg width="300" height="300" viewBox="-150 -150 300 300">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E6D3A1"/><stop offset=".5" stop-color="#C5A66A"/><stop offset="1" stop-color="#9C7C43"/></linearGradient></defs>
      <polygon points="{star(0,0,130)}" fill="none" stroke="url(#g)" stroke-width="7" stroke-linejoin="round"/>
      <polygon points="{star(0,0,112)}" fill="none" stroke="url(#g)" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="{crescent(-9, 0, 57)}" fill="url(#g)"/>
      <polygon points="{star(39,-3,15.6)}" fill="url(#g)"/></svg>'''
    return f'''<!DOCTYPE html><html><head><meta charset="utf-8"><style>{FONT_CSS}
      html,body{{margin:0;width:{w}px;height:{h}px;overflow:hidden}}
      body{{position:relative;background:radial-gradient(90% 120% at 25% 50%,#21503F 0%,#173B32 55%,#0F2A23 100%);display:flex;align-items:center;gap:40px;padding-left:80px;box-sizing:border-box}}
      .t h1{{margin:0;font:600 110px/1 Cormorant;letter-spacing:.2em;color:#E6D3A1}}
      .t .ar{{font:52px/1.9 Amiri;color:#C5A66A;margin-top:-6px;height:84px;overflow:visible}}
      .t p{{margin:18px 0 0;font:22px/1.4 InterNur;color:#F3EBDD;opacity:.9;white-space:nowrap}}
    </style></head><body>{lattice_svg(w, h, 200)}<div style="position:relative">{mark}</div>
      <div class="t" style="position:relative"><h1>NÛR</h1><div class="ar">نور</div><p>Namaz vakti · Zikirmatik · Dini takvim · Günün ayeti</p></div>
    </body></html>'''


async def render(browser, html, w, h, out):
    page = await browser.new_page(viewport={'width': w, 'height': h}, device_scale_factor=1)
    tmp = out + '.html'
    with open(tmp, 'w', encoding='utf8') as f:
        f.write(html)
    await page.goto('file://' + tmp)
    await page.wait_for_timeout(400)
    await page.screenshot(path=out)
    await page.close()
    os.unlink(tmp)
    subprocess.run(['convert', out, '-background', '#173B32', '-alpha', 'remove', '-alpha', 'off', out], check=True)


async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=['--allow-file-access-from-files'])
        for folder, src, w, h, cap_h, pt in TARGETS:
            outdir = os.path.join(SHOTS, folder)
            os.makedirs(outdir, exist_ok=True)
            for name, (title, sub) in CAPTIONS.items():
                raw = os.path.join(SHOTS, 'raw', src, f'{name}.png')
                if not os.path.exists(raw):
                    print('Eksik ham görüntü:', raw)
                    continue
                title, sub = unicodedata.normalize('NFC', title), unicodedata.normalize('NFC', sub)
                await render(b, page_html(w, h, cap_h, pt, title, sub, raw), w, h, os.path.join(outdir, f'{name}.png'))
        await render(b, feature_html(), 1024, 500, os.path.join(SHOTS, 'google-play-feature-graphic.png'))
        await b.close()
    print('Tamam' + (' (TASLAK filigranlı)' if not FINAL else ''))


asyncio.run(main())
