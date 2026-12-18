# nur-api — Diyanet vakit ara sunucusu

NÛR uygulaması namaz vakitlerini doğrudan Diyanet'ten değil, bu küçük sunucudan alır.
Sebep: Diyanet Awqat Salah API'si kullanıcı adı/şifre ister ve bu bilgiler mobil uygulamaya
gömülemez. Sunucu kimlik bilgilerini saklar, belirteçleri yeniler, yanıtı doğrular ve önbelleğe alır.

## Durum

- Kod ve birim testleri hazır (`__tests__/server.test.ts`, sahte Diyanet yanıtlarıyla).
- **Canlı Diyanet API'siyle henüz denenmedi.** Erişim için hesap gerekiyor.
- Diyanet yanıt alan adları (`fajr`, `sunrise`, `dhuhr`, `asr`, `maghrib`, `isha`,
  `gregorianDateShortIso8601`, `greenwichMeanTimeZone`…) açık kaynak `@xsor/awqat-salah-client`
  paketinin tip tanımlarından alındı. İlk gerçek yanıtla doğrulanmalı.

## Erişim başvurusu

1. https://awqatsalah.diyanet.gov.tr adresindeki "Kullanıcı İstek ve Taahhüt Formu"nu indirin.
2. Formu doldurup üzerinde yazan adrese gönderin.
3. **Formdaki koşulları okuyun:** ticari kullanım, önbellekleme, üçüncü kişilere dağıtım ve kaynak
   gösterme hakkında sitede yazılı bir hüküm yok. Bu sunucu verileri önbelleğe alıp uygulama
   kullanıcılarına dağıtır; bunun koşullara uygun olduğunu teyit edin.

## Kota

Sitede belirtilen sınırlar: her servis parametre başına 10 erişim (hesabın ilk 15 günü 100),
`DateRange` konum başına ayda 10. Sunucu aynı şehir için günde en çok bir `Monthly` isteği atar,
yer listelerini 30 gün saklar ve belirteçleri KV'de tutar (soğuk başlangıçta yeniden giriş yapmaz).
Kalan kota: `GET /api/Quota/My`.

## Kurulum (Cloudflare Workers)

```sh
cp wrangler.toml.example wrangler.toml      # KV kimliğini girin
npx wrangler kv namespace create NUR_CACHE
npx wrangler secret put AWQAT_EMAIL
npx wrangler secret put AWQAT_PASSWORD
npx wrangler deploy
```

Uygulamada: `EXPO_PUBLIC_NUR_API_URL=https://<worker-adresi>` (EAS ortam değişkeni).
Bu değişken tanımlı değilse üretim sürümü vakit göstermez, "kaynak bağlı değil" der.

## Uç noktalar

| Yol | Açıklama |
| --- | --- |
| `GET /v1/places/countries` | Ülkeler |
| `GET /v1/places/states?countryId=` | İller / eyaletler |
| `GET /v1/places/cities?stateId=` | İlçeler |
| `GET /v1/prayer-times?cityId=` | ~30 günlük vakit; `fetchedAt` Diyanet'ten alınma anı |
| `GET /v1/health` | Sağlık kontrolü |

Hata yanıtları ayrıntı sızdırmaz: `{ "error": "quota" | "auth" | "upstream" | "invalid_upstream_data" }`.
Tek bir gün bile doğrulamadan geçmezse yanıtın tamamı reddedilir ve önbelleğe yazılmaz.

## Takvim güncelleme (her yıl)

Diyanet her yıl için "Dini Günler Listesi" yayımlar (https://vakithesaplama.diyanet.gov.tr → Dini Günler Listesi).

1. `src/data/religious-calendar/diyanet-YYYY.json` dosyasını mevcut dosyaların biçiminde oluşturun.
   Listedeki **her satırı** aktarın: dini günler ve boş etiketli ay başı satırları (`monthStarts`).
   Resmî listede görünmeyip ay başından hesaplanan satırlara `"check": "derived"` ve açıklama yazın.
2. `npm test` çalıştırın. `calendar.data.test.ts` her tarihi ay başından yeniden hesaplar, hafta gününü
   ve ay uzunluklarını (29/30) denetler. Tek bir hata varsa dosya yayına giremez.
3. `server/src/calendar.ts` dosyasına yeni yılı ekleyip sunucuyu yayına alın. Uygulamalar günde bir kez
   kontrol eder ve yeni yılı (ya da düzeltilmiş, `revision` değeri artırılmış bir yılı) indirir.
   Uygulama gelen dosyayı da aynı denetimden geçirir; tutarsız dosyayı kullanmaz.

## Günün ayeti (QuranEnc.com)

`GET /v1/ayahs?refs=13:28,94:5-6` Arapça metni ve Türkçe meali QuranEnc.com API'sinden alır (anahtar gerekmez).

- Arapça: Medine Mushafı (Hafs) Uthmani metni. Meal: `QURANENC_TRANSLATION` (varsayılan `turkish_rwwad`,
  Rowwad Tercüme Merkezi).
- QuranEnc yeniden yayın koşulları: metin değiştirilmez/eklenmez/silinmez, yayıncı ve kaynak belirtilir,
  sürüm numarası belirtilir, en son sürüm kullanılır, uygunsuz reklam yanında gösterilmez.
  Sunucu metni olduğu gibi aktarır, dipnotları korur; sürüm önbellek anahtarındadır.
- Mealin telif sahibiyle ayrıca anlaşma yapılmadıysa uygulamada reklam gösterilmemelidir.
- Yanıttaki her ayet, istenen sure/ayet ile birebir eşleşmezse reddedilir (502 `invalid_upstream_data`).
