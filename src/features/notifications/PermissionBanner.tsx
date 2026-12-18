import { Linking, Platform, View } from 'react-native';

import { AppText, Button, Card } from '@/design/components/Primitives';
import { Icon } from '@/design/icons/Icon';
import { useTheme } from '@/design/theme';

import { useNotifications } from './notifications.store';

/**
 * Bildirim izni yoksa ne olacağını açıkça söyler. Bir bildirim türü açıkken ve izin
 * reddedildiyse uyarı olarak gösterilir; `always` ile izin henüz sorulmamışsa da görünür.
 */
export function PermissionBanner({ always = false }: { always?: boolean }) {
  const { colors, space } = useTheme();
  const n = useNotifications();
  if (!n.supported) {
    return always ? (
      <Card variant="sacred">
        <AppText variant="bodyStrong">Bu platformda yerel bildirim yok</AppText>
        <AppText variant="caption" tone="secondary">
          Bildirimler Android ve iOS uygulamasında çalışır. Tercihleriniz kaydedilir.
        </AppText>
      </Card>
    ) : null;
  }
  const p = n.permission;
  if (!p || p.notifications === 'granted') return null;
  if (!always && !n.blocked) return null;
  const denied = p.notifications === 'denied' || !p.canAskAgain;
  return (
    <Card variant="sacred">
      <View style={{ gap: space.xs }} testID="permission-banner">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Icon name="bell" size={20} color={colors.sacred} />
          <AppText variant="bodyStrong" style={{ flex: 1 }}>
            {denied ? 'Bildirim izni reddedildi' : 'Bildirim izni gerekli'}
          </AppText>
        </View>
        <AppText variant="caption" tone="secondary">
          {denied
            ? `Açtığınız namaz ve dini gün bildirimleri bu izin olmadan GELMEZ. ${
                Platform.OS === 'ios' ? 'Ayarlar › NÛR › Bildirimler' : 'Ayarlar › Uygulamalar › NÛR › Bildirimler'
              } yolundan izni açabilirsiniz. Tercihleriniz kayıtlı kalır; izin verince bildirimler kendiliğinden kurulur.`
            : 'Bildirimler cihazınızda planlanır; internet gerekmez ve bildirim bilgisi sunucuya gönderilmez.'}
        </AppText>
        <View style={{ alignSelf: 'flex-start' }}>
          {denied ? (
            <Button label="Sistem ayarlarını aç" variant="secondary" onPress={() => Linking.openSettings()} testID="open-settings" />
          ) : (
            <Button label="İzin ver" icon="bell" onPress={n.askPermission} testID="ask-permission" />
          )}
        </View>
      </View>
    </Card>
  );
}
