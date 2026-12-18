# NÛR tasarım sistemi (v0.1)

Canlı vitrin: uygulamada **Ayarlar → Tasarım sistemini aç** (`/tasarim`). Sayfa, gerçek bileşenlerden çizilir.

## İlkeler
1. Süsleme çerçevede, içerik sade yüzeyde. Desenler %5–14 opaklıkta, metnin arkasında okunurluğu bozmaz.
2. Altın, tel ve süslemedir. Açık zeminde yazı rengi olarak kullanılmaz (fildişi üzerinde 1.96:1).
3. Her ekranda tek bir öne çıkan süslü kart (`ornate` ya da mihrap kartı); diğerleri sade kalır.
4. Ekranlar renk, boyut ve font yazmaz. Yalnızca `useTheme()` ile tokenları ve `AppText` stillerini kullanır.

## Dosyalar
| Dosya | İçerik |
| --- | --- |
| `src/design/tokens.ts` | Palet, anlamsal renkler (açık/koyu), boşluk, yarıçap, çizgi |
| `src/design/typography.ts` | Fontlar ve yazı ölçeği (`screenTitle`, `quranHero` …) |
| `src/design/theme.tsx` | `ThemeProvider`, `useTheme`, tema tercihi |
| `src/design/ornaments/` | Sekiz köşeli yıldız, hilal, İznik deseni, tezhip köşesi, altın çerçeve, mihrap kemeri, ayet gülü, ayırıcı |
| `src/design/icons/Icon.tsx` | 17 ikon; 24 ızgara, 1.6 çizgi |
| `src/design/components/` | `Screen`, `ScreenHeader`, `SectionHeader`, `Card`, `Button`, `IconButton`, `Chip`, `Badge`, `TabBar` |

## Kart sistemi
| Tür | Ne zaman |
| --- | --- |
| `plain` | Listeler, ikincil bilgi |
| `ornate` | Ekranın tek öne çıkan içeriği |
| `hero` | Zümrüt zemin, tek ana bilgi (sıradaki vakit, zikir sayacı) |
| `sacred` | Kandil ve bayram |

## Fontlar (SIL OFL, `assets/fonts`)
Amiri Quran (Kur'an metni), Cormorant Garamond (başlık, meal), Inter (gövde, rakamlar).

## Türkçe büyük harf
`overline` etiketleri `trUpper` ile büyütülür (i → İ). `textTransform: 'uppercase'` kullanılmaz.

## Örnek veri
`src/data/sample/` altındaki her şey prototip içindir. Vakitler Diyanet verisi değildir, çeviri yayın meali değildir.
