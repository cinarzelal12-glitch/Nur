import type { ReactNode } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { AppText, Card, Screen, StackHeader } from '@/design/components/Primitives';
import { Logo } from '@/design/components/Logo';
import { OrnamentDivider } from '@/design/ornaments/Ornaments';
import { useTheme } from '@/design/theme';
import { releaseInfo } from '@/core/release';
import { API_URL } from '@/features/prayer-times/api';

import { MotifSectionHeader } from './components/SettingsUI';
import { appVersion, goBack } from './SettingsScreen';

function Para({ children }: { children: ReactNode }) {
  return <AppText variant="body">{children}</AppText>;
}

function Bullets({ items }: { items: ReactNode[] }) {
  const { space, colors } = useTheme();
  return (
    <View style={{ gap: space.xs }}>
      {items.map((t, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: space.sm }}>
          <AppText variant="body" style={{ color: colors.gold }}>
            ✦
          </AppText>
          <AppText variant="body" style={{ flex: 1 }}>
            {t}
          </AppText>
        </View>
      ))}
    </View>
  );
}

function SourceLink({ label, url }: { label: string; url: string }) {
  return (
    <Pressable onPress={() => Linking.openURL(url)} accessibilityRole="link" hitSlop={6}>
      <AppText variant="captionStrong" tone="accent">
        {label} ↗
      </AppText>
    </Pressable>
  );
}

function ContactCard() {
  const { space } = useTheme();
  const r = releaseInfo();
  return (
    <Card>
      <View style={{ gap: space.xs }} testID="contact-card">
        <AppText variant="body">{r.developerName || 'Geliştirici bilgisi bu sürümde tanımlı değil.'}</AppText>
        {r.supportEmail ? <SourceLink label={r.supportEmail} url={`mailto:${r.supportEmail}`} /> : null}
        {r.privacyPolicyUrl ? <SourceLink label="Gizlilik politikası (web)" url={r.privacyPolicyUrl} /> : null}
        {r.supportUrl ? <SourceLink label="Destek sayfası" url={r.supportUrl} /> : null}
      </View>
    </Card>
  );
}

// ─── Gizlilik politikası ────────────────────────────────────────────────────

export function PrivacyScreen() {
  const { space } = useTheme();
  return (
    <Screen>
      <StackHeader overline="Ayarlar" title="Gizlilik politikası" onBack={goBack} />
      <AppText variant="caption" tone="secondary" testID="privacy-version">
        Sürüm {appVersion()} için geçerlidir. Son güncelleme: 13 Aralık 2026.
      </AppText>

      <MotifSectionHeader label="Kısaca" />
      <Card>
        <Bullets
          items={[
            'NÛR hesap açtırmaz; adınızı, e-postanızı ya da telefon numaranızı istemez.',
            'Reklam, analiz ya da izleme aracı yoktur.',
            'Tercihleriniz, zikir sayılarınız ve favori ayetleriniz yalnızca bu cihazda saklanır.',
          ]}
        />
      </Card>

      <MotifSectionHeader label="Cihazda saklananlar" />
      <Card>
        <Bullets
          items={[
            'Seçtiğiniz şehir, tema ve bildirim tercihleri.',
            'Zikir sayıları ve geçmişi, özel zikirleriniz.',
            'Favori ayetler ve önceden indirilen günün ayetleri, namaz vakitleri ve takvim güncellemeleri (internetsiz kullanım için).',
          ]}
        />
        <View style={{ marginTop: space.sm }}>
          <Para>Uygulamayı silince bu veriler de silinir. Yedekleme, işletim sisteminin kendi yedeklemesi açıksa onun kapsamındadır.</Para>
        </View>
      </Card>

      <MotifSectionHeader label="Konum" />
      <Card>
        <Para>
          Konum izni isteğe bağlıdır ve yalnızca "Konumumla bul" dediğinizde, uygulama açıkken bir kez okunur. Şehir adı telefonun kendi adres
          servisiyle bulunur (Android'de Google, iOS'ta Apple hizmetleri). Konumunuz saklanmaz ve NÛR sunucusuna gönderilmez; sunucuya
          yalnızca seçilen şehrin Diyanet kimlik numarası gider. Arka planda konum hiç istenmez.
        </Para>
      </Card>

      <MotifSectionHeader label="Sunucuya giden istekler" />
      <Card>
        <Bullets
          items={[
            'Namaz vakitleri: seçilen şehrin kimlik numarası.',
            'Günün ayeti: istenen ayetlerin sure ve ayet numaraları.',
            'Dini takvim: yeni yıl dosyası olup olmadığı.',
          ]}
        />
        <View style={{ marginTop: space.sm }}>
          <Para>
            Bu isteklerde kişisel bilgi yoktur. Her internet isteğinde olduğu gibi IP adresiniz sunucunun barındırma hizmetinin (Cloudflare)
            kayıtlarında kısa süre bulunabilir; NÛR bu kayıtları kullanmaz ve kullanıcıyla eşleştirmez.
            {API_URL ? '' : ' Bu sürüm sunucuya bağlı değildir; hiçbir istek gönderilmez.'}
          </Para>
        </View>
      </Card>

      <MotifSectionHeader label="Bildirimler" />
      <Card>
        <Para>
          Bütün bildirimler telefonunuzda yerel olarak planlanır. Anlık bildirim (push) hizmeti ve cihaz kimliği kullanılmaz.
        </Para>
      </Card>

      <MotifSectionHeader label="Paylaşım" />
      <Card>
        <Para>Ayet paylaştığınızda metin, seçtiğiniz uygulamaya telefonun paylaşım penceresiyle gider; NÛR araya girmez.</Para>
      </Card>

      <MotifSectionHeader label="Çocuklar" />
      <Card>
        <Para>NÛR her yaşa uygundur ve hiçbir kullanıcıdan, çocuklar dahil, kişisel veri toplamaz.</Para>
      </Card>

      <MotifSectionHeader label="İletişim" />
      <ContactCard />
    </Screen>
  );
}

// ─── Veri kaynakları ────────────────────────────────────────────────────────

export function SourcesScreen() {
  const { space } = useTheme();
  const block = (title: string, body: string, links: { label: string; url: string }[]) => (
    <Card>
      <View style={{ gap: space.xs }}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="body">{body}</AppText>
        {links.map((l) => (
          <SourceLink key={l.url} {...l} />
        ))}
      </View>
    </Card>
  );
  return (
    <Screen>
      <StackHeader overline="Ayarlar" title="Veri kaynakları" onBack={goBack} />
      <AppText variant="caption" tone="secondary">
        NÛR dini içeriği kendisi üretmez. Aşağıdaki kaynaklardan, kullanım koşullarına uyarak alır.
      </AppText>

      <MotifSectionHeader label="Namaz vakitleri" />
      {block(
        'Diyanet İşleri Başkanlığı — Awqat Salah',
        "Vakitler Diyanet'in resmî hizmetinden, NÛR'un ara sunucusu üzerinden alınır. Hizmete erişim Diyanet'in başvuru formuyla verilir; erişim bilgileri uygulamada değil, sunucuda saklanır. Vakitler hesaplanmaz ve tahmin edilmez.",
        [{ label: 'awqatsalah.diyanet.gov.tr', url: 'https://awqatsalah.diyanet.gov.tr' }],
      )}

      <MotifSectionHeader label="Dini takvim" />
      {block(
        'Diyanet İşleri Başkanlığı — Dini Günler Listesi',
        "Kandil, bayram ve özel günler Diyanet'in yıllık listesinden aktarılır; her tarih resmî hicri ay başından yeniden denetlenir. Hicri tarihler yalnızca bu ay başlarından sayılır.",
        [{ label: 'vakithesaplama.diyanet.gov.tr', url: 'https://vakithesaplama.diyanet.gov.tr' }],
      )}

      <MotifSectionHeader label="Kur'an-ı Kerim" />
      {block(
        'QuranEnc.com — Kur’an-ı Kerim Meali Ansiklopedisi',
        'Arapça metin: Medine Mushafı (Hafs rivayeti) Uthmani metni, değiştirilmeden. Türkçe meal: QuranEnc yayın koşullarıyla (metin değiştirilmeden, yayıncı ve sürüm belirtilerek, en son sürüm kullanılarak). Diyanet meali, kullanım izni alınmadığı için kullanılmaz.',
        [
          { label: 'quranenc.com', url: 'https://quranenc.com' },
          { label: 'Türkçe meal (Rowwad)', url: 'https://quranenc.com/tr/browse/turkish_rwwad' },
        ],
      )}
      {block(
        'Sure adları ve ayet sayıları',
        'quran-meta (MIT lisansı, Hafs ayet sayıları ve Türkçe sure adları). Sayılar ikinci bir kaynakla karşılaştırılarak doğrulanır.',
        [{ label: 'quran-meta (npm)', url: 'https://www.npmjs.com/package/quran-meta' }],
      )}

      <MotifSectionHeader label="Yazı tipleri" />
      {block(
        'Amiri Quran, Cormorant Garamond, Inter',
        'Üçü de SIL Open Font License 1.1 ile dağıtılır; lisans metinleri uygulama dosyalarında yer alır.',
        [{ label: 'SIL Open Font License', url: 'https://openfontlicense.org' }],
      )}
    </Screen>
  );
}

// ─── Hakkında ───────────────────────────────────────────────────────────────

export function AboutScreen() {
  const { space } = useTheme();
  return (
    <Screen>
      <StackHeader overline="Ayarlar" title="Uygulama hakkında" onBack={goBack} />
      <Card variant="ornate">
        <View style={{ alignItems: 'center', gap: space.sm }}>
          <Logo size="lg" />
          <AppText variant="caption" tone="secondary" testID="about-version">
            Sürüm {appVersion()}
          </AppText>
          <OrnamentDivider width={140} />
          <AppText variant="body" style={{ textAlign: 'center' }}>
            NÛR; namaz vakitleri, zikirmatik, dini takvim ve günün ayetini sade bir arada sunan bir ibadet yardımcısıdır.
          </AppText>
        </View>
      </Card>

      <MotifSectionHeader label="İlkeler" />
      <Card>
        <Bullets
          items={[
            'Dini veri resmî ve izinli kaynaklardan gelir; uygulama tahmin etmez, üretmez.',
            'Veri eksikse açıkça söylenir; eski veri güncelmiş gibi gösterilmez.',
            'İnternet olmadan da kayıtlı veriler açılır.',
            'Kişisel veri toplanmaz; reklam ve izleme yoktur.',
          ]}
        />
      </Card>

      <MotifSectionHeader label="İletişim" />
      <ContactCard />

      {__DEV__ && (
        <>
          <MotifSectionHeader label="Geliştirme durumu" />
          <Card>
            <AppText variant="body">
              Geliştirme sürümü. Bildirimler gerçek Android ve iOS cihazlarında henüz sınanmadı (TEST-RAPORU.md).
            </AppText>
          </Card>
        </>
      )}
    </Screen>
  );
}
