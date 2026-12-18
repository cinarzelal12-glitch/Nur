# Mağaza ekran görüntüleri

Bu klasördeki görüntüler **TASLAKTIR** ve sağ üst köşede "TASLAK · ÖRNEK VERİ" filigranı taşır. Bu görüntüleri olduğu gibi mağazaya yüklemeyin.

Neden taslak:
- Görüntüler web önizlemesinden alındı.
- Namaz vakitleri geliştirme sürümünün örnek verisidir ve ekranda "ÖRNEK" etiketi görünür.
- Sunucu bağlı olmadığı için günün ayetinde meal yerine "meal yok" kutusu görünür.

Mağaza kuralları, ekran görüntülerinin uygulamanın gerçek kullanımını göstermesini ister.

## Gerçek görüntülerle yenileme

1. Mağaza derlemesini (gerçek sunucu adresiyle) cihaza kurun. Şehir seçin, birkaç bildirim açın.
2. Aynı ekranların görüntüsünü alın:
   - 6.9" iPhone (iPhone 16/17 Pro Max ya da Plus; 1320×2868 veya 1290×2796) → `raw/iphone/`
   - 13" iPad (2064×2752) → `raw/ipad/`
   Dosya adları aynı kalmalı: `01-zikirmatik.png` … `06-ana-sayfa-koyu.png`.
3. `npm run store:screenshots -- --final` komutunu çalıştırın. Filigran kalkar; çıktılar alfa kanalsız PNG olur.

Elinizde 6.9" iPhone yoksa simülatörde (Xcode › iPhone 17 Pro Max) alabilirsiniz. Ancak simülatörde yerel bildirimler ve konum, gerçek cihazdan farklı davranabilir.

## Çıktılar

| Klasör | Boyut | Nereye |
|---|---|---|
| `app-store-iphone-6.9/` | 1320×2868 | App Store Connect › iPhone 6.9" |
| `app-store-ipad-13/` | 2064×2752 | App Store Connect › iPad 13" (uygulama iPad'i desteklediği için zorunlu) |
| `google-play-phone/` | 1080×1920 (9:16) | Play Console › Telefon ekran görüntüleri (en az 2) |
| `google-play-feature-graphic.png` | 1024×500 | Play Console › Öne çıkan grafik (zorunlu) |
| `../../assets/brand/play-store-icon-512.png` | 512×512 | Play Console › Uygulama simgesi |
