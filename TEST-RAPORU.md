# NÛR — Test Raporu (v0.7.1)

Tarih: 13 Aralık 2026 · Kapsam: bütün ekranlar ve işlevler, istenen hata senaryoları.

> **Önemli:** Bu turda **hiçbir gerçek Android ya da iOS cihazında, emülatörde veya simülatörde test yapılmadı.**
> "Geçti" yazan her şey otomatik testlerde (Jest, sahte yerel modüller) ve web derlemesinde geçti.
> Cihaz gerektiren davranışlar aşağıda ayrıca **"Cihazda doğrulanmadı"** olarak işaretlidir.

## 1. Yöntem

| Katman | Araç | Ne sınanır |
|---|---|---|
| Birim | Jest | Saf mantık: sayaç, zaman, plan, hicri tarih, referans doğrulama |
| Depo / senaryo | Jest + React Native Testing Library | Kalıcılık, internet kesintisi, tarih değişimi, uygulamanın kapanıp açılması |
| Ekran | expo-router test ortamı | Gerçek gezinme ve dokunuşlarla tam akışlar |
| Platform | `jest-expo/ios` ve `jest-expo/android` ön ayarları, **ayrı ayrı** | Platforma göre dallanan kod (kanallar, izinler, metinler) |
| Bildirim merkezi | Durumlu sahte (`test-utils/fakeNotificationCenter.ts`) | Aynı kimlikle yeniden kurma, iptal, izin |
| Web | `expo export` + Playwright (390 px ve 1024 px) | Üretim derlemesi açılıyor mu, konsol hatası, sayaç kalıcılığı |

Komutlar: `npm test` (ana takım) · `npm run test:platforms` (iOS + Android ayrı) · `npx tsc --noEmit`.

## 2. Sonuçlar

| Takım | Sonuç |
|---|---|
| Ana takım | **34 dosya, 132 test — hepsi geçti** |
| Platform takımı | **iOS: 9/9, Android: 9/9 geçti** (5 dosya × 2 platform) |
| TypeScript | Hatasız |
| Web üretim derlemesi | Derlendi; telefon ve tablet genişliğinde konsol hatası yok; 40 dokunuş 40 sayıldı ve sayfa yeniden açılınca 40 olarak geldi |

## 3. Bulunan hatalar (önem sırasına göre) — hepsi düzeltildi

### Kritik

**K1 — Namaz bildirimleri uyarısız kesiliyordu.**
iOS'un 64 bildirim sınırı yüzünden en çok 60 bildirim kuruluyor. Tüm vakitler (ve ön hatırlatmalar) açıkken bu, yaklaşık 5–10 günlük bildirim demek. Uygulama bu süre içinde açılmazsa bildirimler **hiçbir uyarı olmadan** bitiyordu. "Vakitleri güncelleyin" hatırlatması yalnızca *veri* bittiğinde kuruluyordu, *pencere* dolduğunda değil.
Düzeltme: Pencere doluyorsa, son vakit bildiriminden bir önceki günün akşamı "Planlanan namaz bildirimleri yarın bitiyor, NÛR'u açın" bildirimi kuruluyor.
Test: `prayer.model.test.ts › iOS sınırı`.

### Yüksek

**Y1 — Şehir değiştirilirken "yenileniyor" durumu takılı kalıyordu.**
Önceki şehrin isteği sürerken yeni şehir seçilince eski istek yok sayılıyor ama "yenileniyor" bayrağı hiç kapanmıyordu. Sonuç: dakikalık otomatik yenileme sonsuza dek duruyordu.
Test: `senaryo/internet-kesintisi › şehir değiştirilirken…`.

**Y2 — İnternet geri gelince vakitler kendiliğinden toparlanmıyordu.**
Bir hata oluştuktan sonra otomatik deneme yoktu; kullanıcı elle yenilemedikçe hata kalıyordu. Kayıtlı veri gece yarısı bittiyse o gün hiç vakit görünmüyordu.
Düzeltme: Hata varsa uygulama öne gelince hemen, açık kaldıkça 5 dakikada bir yeniden deneniyor.
Test: `senaryo/internet-kesintisi › çevrimdışı açılış…`.

**Y3 — Konum bulma sonsuza dek "Konum alınıyor…" diyebiliyordu.**
GPS kapalı alanda sonuç vermezse ya da adres servisi yanıt vermezse süre sınırı yoktu.
Düzeltme:
- 15 sn süre sınırı var.
- Süre dolunca son bilinen konuma (6 saat içindeyse) dönülüyor.
- Konum servisi kapalıysa bu açıkça söyleniyor.

Test: `senaryo/konum-izni`.

**Y4 — Açılışta, kayıt okunmadan yapılan zikir dokunuşları kayboluyordu.**
Kayıt diskten yüklenince ekrandaki sayının üzerine yazıyordu.
Düzeltme: Erken dokunuşlar sıraya alınıyor ve yüklenen kaydın üzerine ekleniyor.
Test: `senaryo/zikir-acilis`.

**Y5 — Şehir değiştiği anda eski şehrin vakitleri yeni şehrin adıyla gösterilebiliyordu.**
Aynı anda bu vakitlerle, yeni şehrin adını taşıyan bildirim planı da kurulabiliyordu.
Düzeltme: Veri, seçili şehirle eşleşmiyorsa hiç kullanılmıyor.

### Orta

**O1 — Her açılışta vakit bildirimleri bir an iptal edilip yeniden kuruluyordu.**
Plan, vakit verisi diskten okunmadan kuruluyordu. Uygulama tam o anda kapanırsa bildirim kalmayabilirdi.
Düzeltme: Plan, veri okunduktan sonra kuruluyor. Test, açılışta hiç iptal olmadığını doğruluyor.

**O2 — Bazı isteklerde süre sınırı eksikti.**
- Takvim güncellemesinde hiç süre sınırı yoktu; düğme "Denetleniyor…" durumunda kalabiliyordu.
- Vakit ve ayet isteklerinde süre, yanıt gövdesi okunmadan bitiyordu.

Düzeltme: Bütün istekler ortak `core/http.ts` üzerinden geçiyor ve süre gövde okunana kadar işliyor.
Test: `senaryo/api-yanit-yok`.

**O3 — Cihaz saati geri alınınca vakitler yenilenmiyordu.**
Kayıt "gelecekte" göründüğü için yenileme gerekmiyor sanılıyordu.

**O4 — Zikir sayıları yanlış güne yazılmaya devam ediyordu.**
Saat ileri alınıp geri düzeltilince sayılar ileri tarihe yazılıyordu. Artık sayılar silinmiyor ve doğru güne çekiliyor.

**O5 — Günün ayetinde iki sorun vardı.**
- Uygulama gece yarısı açık kalınca ayet değişmiyordu.
- İnternet geri gelince meal kendiliğinden yüklenmiyordu.

Düzeltme: Dakikalık gün denetimi ve öne gelişte yeniden deneme eklendi.

### Düşük

**D1 — Android'de bir kez reddedilen konum izni "Sorulmadı" görünüyordu.**
Artık "Reddedildi · dokunarak yeniden isteyin" yazıyor. Yeniden sorulamıyorsa sistem ayarları açılıyor.

## 4. İstenen alanlara göre durum

Durum değerleri:
- **Otomatik test geçti:** Jest testlerinde geçti.
- **Platform testi geçti:** Jest'in iOS ve Android ön ayarlarıyla ayrı ayrı geçti.
- **Cihazda doğrulanmadı:** Gerçek telefon gerektiriyor; bu turda denenmedi.

| Alan | Otomatik test | Gerçek cihaz |
|---|---|---|
| Sayaç doğruluğu (tek çizimde 200 dokunuş, hedef geçişi, geri alma, sıfırlama) | Geçti | Cihazda doğrulanmadı (dokunma hızı, titreşim) |
| Veri kaydı (zikir, ayarlar, bildirim, hatırlatma, favori) | Geçti | Cihazda doğrulanmadı |
| Şehir değiştirme | Geçti (Y1, Y5 düzeltildi) | Cihazda doğrulanmadı |
| Namaz vakitleri | Geçti (örnek veri ve sahte sunucu) | **Gerçek Diyanet sunucusuna bağlanılmadı** |
| Geri sayım | Geçti (saf mantık; ekran saniyede bir) | Cihazda doğrulanmadı |
| Bildirimler (plan, tekilleştirme, izin, kanal) | Geçti; platform testi geçti | **Cihazda doğrulanmadı: bildirimlerin gerçekten zamanında geldiği hiç görülmedi** |
| Hicri takvim | Geçti (resmî veri denetimi, dönüşüm) | — (cihazdan bağımsız) |
| Günün ayeti | Geçti (sahte sunucu) | **Gerçek QuranEnc sunucusuna bağlanılmadı** |
| Favoriler | Geçti (çevrimdışı açılış dahil) | Cihazda doğrulanmadı |
| Paylaşım | Geçti (metin içeriği; paylaşım penceresi sahte) | Cihazda doğrulanmadı (gerçek paylaşım penceresi ve hedef uygulamalar) |
| Çevrimdışı kullanım | Geçti | Cihazda doğrulanmadı (uçak modu) |
| Android uyumluluğu | Platform testi geçti | **Cihazda doğrulanmadı** |
| iOS uyumluluğu | Platform testi geçti | **Cihazda doğrulanmadı** |

### Hata senaryoları

| Senaryo | Otomatik test | Not |
|---|---|---|
| İnternet kesilmesi | Geçti | Kayıtlı veri gösteriliyor, hata yazılıyor, internet gelince toparlanıyor |
| Konum izninin reddedilmesi | Geçti | Kalıcı ve geçici ret ayrı; listeden seçim her zaman açık |
| Bildirim izninin reddedilmesi | Geçti; platform testi geçti | Uyarı ve sistem ayarları yolu (iOS ve Android ayrı); izin yokken bildirim kurulmuyor; sonradan kapatılınca plan temizleniyor, açılınca yeniden kuruluyor |
| Uygulamanın kapatılması | Geçti | Zikir, ayar ve favoriler yeniden açılışta geliyor; bildirim planı yinelenmiyor |
| Telefonun yeniden başlatılması | Kısmen | Uygulamanın kendi tarafı test edildi: aynı plan yeniden kurulmuyor. Bildirimlerin yeniden başlatmadan sonra kalması işletim sistemine bağlı (aşağıya bakın); **cihazda doğrulanmadı** |
| Tarih ve saat değişmesi | Geçti | İleri ve geri saat, gece yarısı, saat dilimi |
| API'nin yanıt vermemesi | Geçti | 15 sn sınırı; başlık gelip gövde gelmezse de kesiliyor |

## 5. Gerçek cihazda yapılması gereken testler (yayından önce)

1. **Android 14 ve üstü:** "Tam zamanlı alarm" izni yeni kurulumlarda varsayılan olarak kapalı.
   - İzin kapalıyken bildirimlerin ne kadar geciktiğini ölç.
   - Uygulamadaki uyarının ve izin düğmesinin çalıştığını doğrula.
2. **Android'de pil tasarrufu (Doze) ve üretici kısıtları** (Xiaomi, Huawei, Samsung): telefon kilitliyken ve uygulama kapalıyken bildirim geliyor mu?
3. **Yeniden başlatma:**
   - Android'de `expo-notifications` kütüphanesinin açılış alıcısı (`RECEIVE_BOOT_COMPLETED`) planı yeniden kuruyor mu?
   - iOS'ta bekleyen bildirimler yeniden başlatmadan sonra kalıyor mu?
4. **iOS:** Sessiz mod, Odak modları, bildirim özeti; 60 bildirim sınırına yakın planlar.
5. **İzin akışı:** İlk açılışta izin penceresi; "İzin verme" ve "Bir daha sorma"; sistem ayarlarından geri açma.
6. **Saat dilimi ve tarih:** Seyahat (farklı saat dilimi) ile elle tarih ve saat değiştirme.
7. **Gerçek sunucular:** Diyanet Awqat Salah ve QuranEnc ile uçtan uca (sunucu yayına alındıktan sonra).
8. **Erişilebilirlik:** VoiceOver ve TalkBack ile ana akışlar; büyük yazı boyutu.
9. **Paylaşım:** WhatsApp, Mesajlar ve e-posta hedeflerinde Arapça metnin düzgün görünmesi.

## 6. Bilinen sınırlamalar (bu turda düzeltilmedi)

- Vakit önbelleği yalnızca son seçilen şehri tutar. İnternetsizken eski şehre dönülürse vakit gösterilmez ve "veri yok" açıkça yazılır.
- Geri sayım ve bildirimler cihaz saatine dayanır. Cihaz saati yanlışsa ikisi de yanlış olur; bu tasarım gereğidir.
- Web sürümünde yerel bildirim ve titreşim yoktur; bu açıkça gösterilir.
