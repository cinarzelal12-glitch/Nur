import { StyleSheet, View } from 'react-native';

import { useTheme } from '../theme';
import { AppText, Button } from './Primitives';
import { Sheet } from './Sheet';

/**
 * Onay penceresi (silme, sıfırlama). `Alert.alert` web'de çalışmadığı ve görünümü
 * platforma göre değiştiği için uygulamanın kendi penceresi kullanılır.
 * Geri tuşu ve dışarı dokunma "Vazgeç" sayılır.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  destructive = true,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { space } = useTheme();
  return (
    <Sheet visible={visible} title={title} onClose={onCancel} testID="confirm-dialog">
      <AppText variant="body" tone="secondary">
        {message}
      </AppText>
      <View style={[styles.actions, { gap: space.sm }]}>
        <Button label="Vazgeç" variant="secondary" onPress={onCancel} testID="confirm-cancel" />
        <Button label={confirmLabel} variant={destructive ? 'danger' : 'primary'} onPress={onConfirm} testID="confirm-ok" />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap' },
});
