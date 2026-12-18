"""
Ham ekran görüntüleri (web önizlemesinden). TASLAK içindir: geliştirme sunucusu örnek vakit verisi
kullanır ve "ÖRNEK" etiketi görünür. Mağazaya göndermeden önce gerçek cihazdan, gerçek Diyanet
verisiyle alınmış görüntülerle değiştirin (store/screenshots/README.md).

    npx expo start --web --port 8081   (ayrı terminalde)
    python3 -I scripts/store/capture_raw.py
"""
import asyncio
import json
import os

from playwright.async_api import async_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = os.path.join(ROOT, 'store', 'screenshots', 'raw')
URL = os.environ.get('NUR_WEB_URL', 'http://localhost:8081/')

SETTINGS = {
    'theme': 'light',
    'place': {'cityId': 'ornek-istanbul-merkez', 'cityName': 'İstanbul', 'stateName': 'İstanbul', 'countryName': 'Türkiye'},
    'favorites': [],
    'dataState': 'normal',
}

DEVICES = {
    # 6.9" iPhone: 440×956 nokta × 3 = 1320×2868 piksel
    'iphone': {'viewport': {'width': 440, 'height': 956}, 'scale': 3},
    # 13" iPad: 1032×1376 nokta × 2 = 2064×2752 piksel
    'ipad': {'viewport': {'width': 1032, 'height': 1376}, 'scale': 2},
}


async def shoot(browser, device, name, steps, theme='light'):
    d = DEVICES[device]
    ctx = await browser.new_context(viewport=d['viewport'], device_scale_factor=d['scale'])
    page = await ctx.new_page()
    settings = dict(SETTINGS, theme=theme)
    await page.add_init_script(f"localStorage.setItem('nur:v1:settings', {json.dumps(json.dumps(settings))});")
    await page.goto(URL, wait_until='networkidle')
    await page.wait_for_timeout(2500)
    for s in steps:
        await s(page)
        await page.wait_for_timeout(900)
    os.makedirs(os.path.join(OUT, device), exist_ok=True)
    await page.screenshot(path=os.path.join(OUT, device, f'{name}.png'))
    await ctx.close()


def tab(name):
    return lambda p: p.get_by_test_id(f'tab-{name}').click()


async def tap_zikir(p, n=21):
    for _ in range(n):
        await p.get_by_test_id('zikir-tap').click()


async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        for dev in DEVICES:
            await shoot(b, dev, '01-zikirmatik', [tab('zikirmatik'), tap_zikir])
            await shoot(b, dev, '02-namaz', [tab('namaz')])
            await shoot(b, dev, '03-takvim', [tab('takvim')])
            await shoot(b, dev, '04-dini-gun', [tab('takvim'), lambda p: p.get_by_test_id('next-event').click()])
            await shoot(b, dev, '05-ayet', [tab('ayet')])
            await shoot(b, dev, '06-ana-sayfa-koyu', [], theme='dark')
        await b.close()
    print('Ham görüntüler:', OUT)


asyncio.run(main())
