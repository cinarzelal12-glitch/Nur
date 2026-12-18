import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet } from 'react-native';

import { useTheme } from '../theme';
import { AppText } from './Primitives';

/**
 * Ortak pencere (form, onay). Dışına dokunmak ya da Android geri tuşu kapatır.
 * Klavye açıldığında içerik yukarı kayar.
 */
export function Sheet({
  visible,
  title,
  onClose,
  children,
  testID,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  testID?: string;
}) {
  const { colors, radius, space } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <Pressable style={[styles.backdrop, { backgroundColor: colors.scrim }]} onPress={onClose} accessibilityLabel="Kapat">
          <Pressable
            onPress={() => {}}
            testID={testID}
            accessibilityViewIsModal
            style={[
              styles.sheet,
              { backgroundColor: colors.surface, borderColor: colors.gold, borderRadius: radius.lg },
            ]}
          >
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, gap: space.md }}>
              <AppText variant="cardTitle" accessibilityRole="header">
                {title}
              </AppText>
              {children}
            </ScrollView>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, justifyContent: 'center', padding: 20 },
  sheet: { width: '100%', maxWidth: 440, maxHeight: '90%', alignSelf: 'center', borderWidth: 1 },
});
