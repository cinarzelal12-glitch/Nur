# NÛR 1.0.0 — Yayın Kontrol Listesi

Hazırlanma: 13 Aralık 2026. Bu belge üç şeyi ayırır:
- ✅ **hazır:** bu depoda yapıldı ve denetlendi
- 🟡 **taslak:** hazırlandı ama sizin tamamlamanız ya da gerçek veriyle yenilemeniz gerekiyor
- ⛔ **eksik:** sizin yapmanız gerekiyor; mağazaya gönderimi engeller

> Uygulama **hiçbir gerçek Android ya da iOS cihazında çalıştırılmadı**, mağazalara **hiç gönderilmedi**.
> Native derleme (EAS Build) de yapılmadı; bu ortamda Expo hesabı, Android SDK ve Xcode yok.

---

## 1. Durum özeti

| Konu | Durum | Not |
|---|---|---|
| Uygulama ikonu (iOS, Android uyarlanabilir + tema ikonu, Play 512) | ✅ | `scripts/brand/build_brand_assets.py`; App Store ikonu alfa kanalsız |
| Bildirim ikonu (Android) | ✅ | Beyaz siluet, 96 px |
| Açılış ekranı (açık ve koyu) | ✅ | `expo-splash-screen`; prebuild çıktısında doğrulandı |
| Marka kimliği | ✅ | `assets/brand/MARKA.md` |
| Android yapılandırması | ✅ | Paket kimliği, versionCode, izinler, hedef API 36 (React Native 0.88 varsayılanı) |
| iOS yapılandırması | ✅ | Paket kimliği, buildNumber, iPad, gizlilik bildirimi (PrivacyInfo), şifreleme beyanı, Türkçe yerelleştirme |
| EAS Build yapılandırması | ✅ | `eas.json`: preview (cihaz testi), preview-simulator, production |
| İzinler | ✅ | Yaklaşık konum (tam konum kaldırıldı), bildirim, tam zamanlı alarm, titreşim |
| Gizlilik politikası | 🟡 | `store/privacy-policy.html` (TR + EN). Ad, e-posta ve adres boş; yayımlanması ve hukuki okuma gerekiyor |
| Mağaza metinleri | ✅ | `store/listing.md` (karakter sınırları betikle denetlendi) |
| Ekran görüntüsü tasarımı | 🟡 | Şablon hazır; görüntüler **TASLAK** (örnek veri). Gerçek cihazdan yenilenmeli |
| Play öne çıkan grafik (1024×500) | ✅ | `store/screenshots/google-play-feature-graphic.png` |
| Sürüm numaraları | ✅ | 1.0.0; derleme numaralarını EAS artırır (`appVersionSource: remote`) |
| Yayın öncesi otomatik testler | ✅ | Bölüm 6 |
| Sunucu (Diyanet + QuranEnc) | ⛔ | Yayında değil. **Sunucu olmadan uygulamanın ana işlevi çalışmaz** |
| Gerçek cihaz testleri | ⛔ | Bölüm 5 |
| Hesaplar, sertifikalar, mağaza kayıtları | ⛔ | Bölüm 3 |

---

## 2. Gönderimi engelleyen eksikler (öncelik sırasıyla)

1. **Paket kimliğine (bundle ID) karar verin.**
   - Şu an yer tutucu olarak `com.nurapp.mobile` yazıyor.
   - İlk mağaza yüklemesinden sonra bu kimlik **değiştirilemez**.
   - Bir alan adınız varsa onun tersini kullanın (ör. `com.alanadiniz.nur`). Değiştirmek için `app.json` › `ios.bundleIdentifier` ve `android.package` alanlarını güncelleyin.
2. **Diyanet Awqat Salah erişimini alın** ve **NÛR sunucusunu yayına alın** (`server/README.md`).
   - Sunucu yokken mağaza sürümünde namaz vakitleri ve meal görünmez.
   - Apple bunu "işlevsiz uygulama" olarak reddeder.
3. **Mağaza derlemesine sunucu adresini verin:**
   `eas env:create --name EXPO_PUBLIC_NUR_API_URL --value https://SUNUCU-ADRESINIZ --environment production --visibility plaintext`
   (Cihaz testi için aynısını `--environment preview` ile de yapın.)
4. **Yayın bilgilerini doldurun:** `app.json` › `extra.release` alanları:
   - `developerName`
   - `supportEmail`
   - `privacyPolicyUrl`
   - `supportUrl` (isteğe bağlı; Apple destek adresi ister)

   Bu alanlar boşsa mağaza derlemesi **bilerek** hata verip durur (`app.config.ts`).
5. **Gizlilik politikasını yayımlayın.**
   - `store/privacy-policy.html` içindeki [GELİŞTİRİCİ ADI], [E-POSTA] ve [ADRES/ŞEHİR] alanlarını doldurun.
   - Sayfayı herkese açık bir https adresinde yayımlayın (GitHub Pages ya da kendi alan adınız).
   - Aynı adresi `privacyPolicyUrl`, App Store Connect ve Play Console'a yazın.
6. **Gerçek cihaz testlerini yapın** (bölüm 5). Bildirimlerin zamanında geldiği hiç doğrulanmadı.
7. **Ekran görüntülerini gerçek derlemeden yenileyin** (`store/screenshots/README.md`). Taslaklarda "ÖRNEK" etiketi ve "meal yok" kutusu görünüyor.
8. **(Yalnızca yeni kişisel Play hesabıysa) kapalı testi yapın.** En az 12 test kullanıcısı, kesintisiz 14 gün katılmalı. Bunu tamamlamadan üretime başvuramazsınız (bölüm 3.4).

---

## 3. Sizin yapmanız gereken hesap, sertifika ve mağaza işlemleri

### 3.1 Hesaplar
| Hesap | Neden | Not |
|---|---|---|
| **Expo hesabı** (expo.dev) | EAS Build ve Submit | Ücretsiz plan derleme için yeterli; kuyruk süresi uzayabilir |
| **Apple Developer Program** | App Store, TestFlight, iPhone'a test kurulumu | Yıllık ücretli üyelik. Şirket adına açılacaksa D-U-N-S numarası gerekir |
| **Google Play Console** | Play Store | Tek seferlik kayıt ücreti ve kimlik doğrulama. Kişisel ya da kuruluş hesabı (kuruluş için D-U-N-S) |
| **Cloudflare** | NÛR sunucusu (Worker + KV) | Ücretsiz katman başlangıç için yeterli olabilir; kullanımınıza göre kontrol edin |
| **Diyanet Awqat Salah** | Resmî namaz vakti verisi | Başvuru formuyla erişim alınır; kullanım koşullarını okuyun |

Ücretler değişebildiği için tutarları başvuru sırasında resmî sayfalardan kontrol edin.

### 3.2 Bilgisayarınızda ilk kurulum
```bash
npm install -g eas-cli
cd nur
npm install
eas login
eas init            # projeyi Expo hesabınıza bağlar (app.json'a projectId yazar)
npx expo-doctor     # bu ortamda 18/20 geçti; kalan 2 denetim internet istiyor
```

### 3.3 Sertifikalar ve imzalama
- **iOS:** `eas build -p ios` ilk çalıştırmada Apple hesabınızla giriş ister. Dağıtım sertifikasını ve provisioning profile'ı EAS sizin adınıza oluşturup saklar. Elle sertifika üretmeniz gerekmez.
- **Android:** EAS bir yükleme anahtarı (upload keystore) üretip saklar. Play Console'da **Play App Signing** açık kalsın.
  - Keystore'un yedeğini alın: `eas credentials` › Android › Download.
  - Kaybederseniz güncelleme yükleyemezsiniz; bu durumda Google'a anahtar sıfırlama başvurusu gerekir.

### 3.4 Google Play Console
1. Uygulama oluşturun: varsayılan dil Türkçe, ad "NÛR: Namaz Vakti ve Zikir", Uygulama, Ücretsiz.
2. **Uygulama içeriği** bölümünü doldurun (yanıtlar `store/listing.md` dosyasında):
   - Gizlilik politikası URL'si
   - Uygulama erişimi: giriş gerekmez
   - Reklamlar: yok
   - İçerik derecelendirmesi (IARC anketi)
   - Hedef kitle: 13+ ya da 18+
   - Veri güvenliği: veri toplanmıyor
   - Haber uygulaması değil; devlet uygulaması değil
3. **Mağaza girişi:**
   - Kısa ve uzun açıklama
   - 512 px ikon
   - 1024×500 öne çıkan grafik
   - En az 2 telefon ekran görüntüsü (gerçek görüntüler)
4. **İlk yükleme elle yapılır** (Google, API ile yeni uygulama oluşturmaya izin vermez):
   - `eas build -p android --profile production` ile .aab dosyasını alın.
   - Play Console › Test › Dahili test › Yeni sürüm ile yükleyin.
   - Sonraki yüklemelerde `eas submit -p android` kullanabilirsiniz. Bunun için bir Google Cloud hizmet hesabı anahtarı oluşturup Play Console'da yetkilendirin.
5. **Yeni kişisel hesapsanız:**
   - Kapalı test kanalı açın ve en az 12 test kullanıcısının Gmail adresini ekleyin.
   - Kullanıcılar test bağlantısından katılıp uygulamayı **Play üzerinden** kursun.
   - 14 gün kesintisiz katılım sürsün.
   - Sonra "Üretime erişim başvurusu" yapın.
6. Üretim sürümünü oluşturun ve incelemeye gönderin.

### 3.5 App Store Connect
1. **Uygulama kaydı oluşturun.** App Store Connect › Uygulamalar › + bölümünde şu bilgileri girin:
   - Ad: "NÛR: Namaz Vakti ve Zikir"
   - Birincil dil: Türkçe
   - Paket kimliği: bölüm 2.1'de seçtiğiniz kimlik
   - SKU: ör. `nur-ios-1`
   - Bu ad başka bir uygulamada kullanılıyorsa kabul edilmez; o zaman alt başlığı ya da adı değiştirin.
2. **Uygulama Bilgileri:**
   - Kategori: Yaşam Tarzı
   - İçerik hakları: üçüncü taraf içerik var (Diyanet, QuranEnc); kullanma hakkınız olduğunu beyan edeceksiniz
   - Yaş derecelendirmesi anketi
3. **Uygulama Gizliliği:** "Veri toplanmıyor" (gerekçesi `store/listing.md` dosyasında). Gizlilik politikası URL'si.
4. **Fiyat ve bulunabilirlik:** Ücretsiz; ülkeleri seçin.
5. **Sürüm 1.0.0 sayfası:**
   - Tanıtım metni, açıklama, anahtar kelimeler, destek URL'si, telif
   - 6.9" iPhone ve 13" iPad ekran görüntüleri
   - İnceleme notları (`store/listing.md`)
6. **Derlemeyi yükleyin:**
   - `eas build -p ios --profile production`
   - `eas submit -p ios`. EAS, App Store Connect API anahtarını sizin onayınızla oluşturabilir.
7. **TestFlight dahili testi.** Kendi hesabınızdaki test kullanıcıları için Apple incelemesi gerekmez. Bölüm 5'teki testler bitince sürümü incelemeye gönderin.
8. **Şifreleme beyanı:** `ITSAppUsesNonExemptEncryption = false` ayarlandı; uygulama yalnızca standart HTTPS kullanıyor. Ek belge gerekmemeli, ama soru gelirse bu bilgiyi verin.

### 3.6 Hukuk ve içerik izinleri (sizin sorumluluğunuzda)
- **Gizlilik politikası:** Bir hukukçuya okutun (KVKK; yurt dışında dağıtacaksanız GDPR).
- **QuranEnc yeniden yayın koşulları:** metin değiştirilmez, kaynak ve sürüm gösterilir, en son sürüm kullanılır, uygunsuz reklam gösterilmez. Uygulama bunlara uyuyor. Reklam ya da ticari kullanım düşünüyorsanız yazılı onay alın.
- **Diyanet Awqat Salah:** Erişim sözleşmesindeki kullanım ve atıf koşullarına uyun.

---

## 4. Sürüm numaraları

| Alan | Değer | Kim yönetir |
|---|---|---|
| Kullanıcıya görünen sürüm (`version`) | 1.0.0 | Siz. Her mağaza sürümünde artırın (1.0.1, 1.1.0 …) |
| iOS `buildNumber` / Android `versionCode` | 1'den başlar | EAS (`appVersionSource: remote`, `autoIncrement: true`). `app.json`'daki değerler yalnızca başlangıç değeridir |
| `package.json` sürümü | 1.0.0 | Uygulama sürümüyle aynı tutulur |

Sürüm notu (1.0.0): "NÛR'un ilk sürümü: Diyanet namaz vakitleri ve vakit bildirimleri, zikirmatik, Diyanet dini takvimi ve kandil/bayram hatırlatmaları, günün ayeti ve favoriler."

---

## 5. Gerçek cihaz testleri (yayından önce zorunlu)

Adım adım kurulum ve test için bu belgenin sonundaki **"Cihazda test yönergesi"** bölümüne bakın. Ayrıca `TEST-RAPORU.md` › bölüm 5'teki maddeleri doğrulayın.

---

## 6. Bu ortamda yapılan yayın öncesi denetimler (13 Aralık 2026)

| Denetim | Sonuç |
|---|---|
| Ana test takımı (Jest) | 35 dosya, 136 test geçti |
| iOS ve Android platform testleri (ayrı ayrı) | 9/9 ve 9/9 geçti |
| TypeScript | Hatasız |
| Yayın yapılandırması testleri | Sürüm ve kimlik biçimi; izinlerin doğru olduğu; eksik bilgiyle mağaza derlemesinin durduğu |
| `expo prebuild` (iOS + Android) | Başarılı. Kontroller aşağıda |
| Native JS paketleri (`expo export`, Hermes) | Android ve iOS paketleri derlendi |
| expo-doctor | 18/20 geçti. 2 denetim (yapılandırma şeması ve React Native Directory) Expo sunucusuna erişim istediği için burada çalışmadı; kendi bilgisayarınızda çalıştırın |
| Native derleme (Gradle / Xcode) | **Yapılmadı** (bu ortamda yok). İlk EAS derlemesinde doğrulanacak |

`expo prebuild` çıktısında doğrulananlar:
- Android manifest izinleri: INTERNET, yaklaşık konum, bildirim, tam zamanlı alarm ve titreşim. Kütüphanelerden gelen RECEIVE_BOOT_COMPLETED da var.
- Tam konum, arka plan konumu ve harici depolama izinleri kaldırıldı.
- iOS Info.plist: yalnızca "kullanılırken" konum metni var ve varsayılan olarak yaklaşık konum isteniyor.
- iOS'ta gizlilik bildirimi (PrivacyInfo.xcprivacy) üretiliyor.
- İkon, bildirim ikonu ve açılış görselleri iki platformda da üretiliyor.

---

## Cihazda test yönergesi

### Hazırlık (bir kez)
1. Bölüm 3.2'deki kurulumu yapın.
2. Sunucu yayındaysa önizleme derlemesine adresini verin:
   `eas env:create --name EXPO_PUBLIC_NUR_API_URL --value https://SUNUCU-ADRESINIZ --environment preview --visibility plaintext`
3. Sunucu henüz yoksa önizleme derlemesi vakit ve meal göstermez ("kaynak yapılandırılmamış" der). Zikirmatik, takvim ve hatırlatmalar yine test edilebilir.

### Android telefonda
1. `eas build -p android --profile preview` komutunu çalıştırın. Derleme bitince EAS bir bağlantı ve QR kod verir.
2. QR kodu telefonun kamerasıyla okutun ve .apk dosyasını indirin.
3. Kurulum için "Bilinmeyen uygulamaları yükle" iznini, kullandığınız tarayıcıya ya da dosya yöneticisine verin.
4. Uygulamayı açın. Ayarlar › Şehir'den bir ilçe seçin.
5. Ayarlar › Namaz bildirimleri'nden bir vakti açın ve bildirim iznine "İzin ver" deyin.
6. **Android 12 ve üzeri:** Ayarlar › Uygulamalar › NÛR › Alarmlar ve hatırlatıcılar iznini açın. Bu izin olmadan bildirimler birkaç dakika gecikebilir; uygulama da bunu uyarır.
7. Bildirim ekranındaki "Test bildirimi" düğmesine basın. 5 saniye içinde bildirim gelmeli.
8. Bölüm "Her iki platformda kontrol listesi"ni uygulayın.
9. İsterseniz Play Console › Dahili test kanalını kullanın. Böylece uygulama mağazadan kurulur ve gerçek kurulum akışını da denemiş olursunuz.

### iPhone'da (iki yol)

**Yol A: Doğrudan kurulum (dahili dağıtım)**

Ücretli Apple Developer üyeliği gerekir.
1. `eas device:create` komutunu çalıştırın. Çıkan bağlantıyı iPhone'da Safari ile açın ve profili yükleyin: Ayarlar › Profil İndirildi › Yükle. Bu adım cihazı hesabınıza kaydeder.
2. `eas build -p ios --profile preview` komutunu çalıştırın. EAS, kaydettiğiniz cihazı içeren bir provisioning profile oluşturur.
3. Derleme bağlantısını iPhone'da Safari ile açıp "Yükle"ye dokunun.
4. iOS 16 ve üzerinde **Ayarlar › Gizlilik ve Güvenlik › Geliştirici Modu**'nu açın. Telefon yeniden başlar.
5. Uygulamayı açın; Android'deki 4., 5. ve 7. adımları uygulayın.

**Yol B: TestFlight**

1. `eas build -p ios --profile production` komutunu çalıştırın. Mağaza derlemesi olduğu için bölüm 2'deki 2., 3. ve 4. maddelerin önce tamamlanması gerekir.
2. `eas submit -p ios` ile derlemeyi App Store Connect'e gönderin.
3. App Store Connect › TestFlight › Dahili Test bölümünden kendinizi ekleyin.
4. iPhone'a App Store'dan TestFlight uygulamasını kurun, gelen daveti kabul edin ve NÛR'u kurun.

**Simülatör (isteğe bağlı, Mac + Xcode)**
- `eas build -p ios --profile preview-simulator` ile simülatör derlemesi alabilirsiniz.
- Bildirim, konum ve titreşim simülatörde gerçek cihaz gibi davranmaz. Yalnızca arayüz kontrolü ve ekran görüntüsü için kullanın.

### Her iki platformda kontrol listesi
İşaretlemeden önce her maddeyi gerçekten görün:

- [ ] Uygulama ikonu ana ekranda doğru görünüyor.
  - Android'de tema (monokrom) ikonu da düzgün.
  - Açılış ekranı açık ve koyu temada zümrüt zeminli.
- [ ] Şehir seçimi çalışıyor ve vakitler Diyanet'in sitesindeki vakitlerle aynı.
- [ ] "Konumumu bul":
  - İzin verince doğru ilçe öneriliyor.
  - "İzin verme" denince listeden seçim sunuluyor.
  - Konum servisi kapalıyken açık bir mesaj çıkıyor.
- [ ] Geri sayım doğru ve vakit geçince sıradaki vakte geçiyor.
- [ ] **Bildirim gerçekten vaktinde geliyor:**
  - En yakın vakit için açın ve vakti bekleyin.
  - Aynısını ekran kilitliyken ve uygulama kapalıyken (görev listesinden kaydırarak) deneyin.
- [ ] **Telefonu yeniden başlatın.** Bir sonraki vakit bildirimi yine geliyor.
- [ ] Bildirim izni ayarlardan kapatıldığında uygulama uyarı gösteriyor; açılınca bildirimler yeniden kuruluyor.
- [ ] Kandil/bayram hatırlatması:
  - Bir günü zil ile açın.
  - Telefon tarihini o günün bir gün öncesine, 19:58'e alın.
  - 20:00'de bildirim geliyor mu bakın. Test bitince tarihi otomatiğe geri alın.
- [ ] Zikirmatik:
  - Hızlı dokunuşlar tek tek sayılıyor ve titreşim çalışıyor.
  - Uygulamayı kapatıp açınca sayı korunuyor.
  - Gece yarısından sonra sayı geçmişe taşınıyor.
- [ ] Günün ayeti:
  - Arapça metin, meal, kaynak ve sürüm görünüyor.
  - Favoriye eklenen ayet uçak modunda açılıyor.
  - Paylaşımda (WhatsApp, Mesajlar, e-posta) Arapça metin ve referans düzgün görünüyor.
- [ ] Uçak modunda açılış: kayıtlı vakitler görünüyor ve "internete ulaşılamadı" mesajı çıkıyor. İnternet açılınca kendiliğinden toparlanıyor.
- [ ] Koyu tema ve "Sistem" seçeneği telefonun temasını izliyor.
- [ ] Büyük yazı boyutunda (Erişilebilirlik ayarları) ekranlar taşmıyor.
- [ ] VoiceOver / TalkBack ana ekranı ve zikir sayacını okuyabiliyor.
- [ ] iPad'de (destekleniyorsa) yerleşim düzgün.

Bulduğunuz her sorunu cihaz modeli, işletim sistemi sürümü, adımlar ve ekran görüntüsüyle not edin.
