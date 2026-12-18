import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, TextField } from '@/design/components/Primitives';
import { Sheet } from '@/design/components/Sheet';
import { useTheme } from '@/design/theme';

import { NAME_MAX, TARGET_MAX, TARGET_PRESETS, validateNewZikir, validateTarget, type NewZikirInput, type ZikirState } from '../zikir.logic';

/** Hedef seçici: 33 / 99 / 100 / Özel. Özel değer bir pencereden girilir. */
export function TargetPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const { colors, radius, space } = useTheme();
  const [customOpen, setCustomOpen] = useState(false);
  const isPreset = (TARGET_PRESETS as readonly number[]).includes(value);
  const options: { label: string; selected: boolean; onPress: () => void; testID: string }[] = [
    ...TARGET_PRESETS.map((n) => ({ label: String(n), selected: value === n, onPress: () => onChange(n), testID: `target-${n}` })),
    { label: isPreset ? 'Özel' : `Özel · ${value}`, selected: !isPreset, onPress: () => setCustomOpen(true), testID: 'target-custom' },
  ];
  return (
    <>
      <View style={[styles.segment, { borderColor: colors.border, borderRadius: radius.md, gap: space.xxs }]} accessibilityRole="radiogroup">
        {options.map((o) => (
          <Pressable
            key={o.testID}
            testID={o.testID}
            onPress={o.onPress}
            accessibilityRole="radio"
            accessibilityState={{ checked: o.selected }}
            style={[
              styles.segItem,
              { borderRadius: radius.sm, backgroundColor: o.selected ? colors.accent : 'transparent' },
            ]}
          >
            <AppText variant="bodyStrong" style={{ color: o.selected ? colors.onAccent : colors.textPrimary }} numberOfLines={1}>
              {o.label}
            </AppText>
          </Pressable>
        ))}
      </View>
      <CustomTargetSheet
        visible={customOpen}
        initial={isPreset ? '' : String(value)}
        onClose={() => setCustomOpen(false)}
        onSave={(n) => {
          onChange(n);
          setCustomOpen(false);
        }}
      />
    </>
  );
}

function parseTarget(text: string): number {
  return /^\d+$/.test(text.trim()) ? Number(text.trim()) : NaN;
}

function CustomTargetSheet({
  visible,
  initial,
  onClose,
  onSave,
}: {
  visible: boolean;
  initial: string;
  onClose: () => void;
  onSave: (n: number) => void;
}) {
  const [text, setText] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (visible) {
      setText(initial);
      setError(null);
    }
  }, [visible, initial]);

  const submit = () => {
    const n = parseTarget(text);
    const err = validateTarget(n);
    if (err) setError(err);
    else onSave(n);
  };

  return (
    <Sheet visible={visible} title="Özel hedef" onClose={onClose}>
      <TextField
        label={`Hedef sayı (1–${TARGET_MAX})`}
        value={text}
        onChangeText={(t) => {
          setText(t.replace(/[^\d]/g, ''));
          setError(null);
        }}
        keyboardType="number-pad"
        maxLength={4}
        error={error}
        testID="custom-target-input"
      />
      <SheetActions onCancel={onClose} onSave={submit} saveLabel="Kaydet" saveTestID="custom-target-save" />
    </Sheet>
  );
}

/** Özel zikir ekleme formu. Ad zorunlu; Arapça yazılış ve anlam isteğe bağlı. */
export function AddZikirSheet({
  visible,
  state,
  onClose,
  onAdd,
}: {
  visible: boolean;
  state: ZikirState;
  onClose: () => void;
  onAdd: (input: NewZikirInput) => void;
}) {
  const { space } = useTheme();
  const [name, setName] = useState('');
  const [arabic, setArabic] = useState('');
  const [meaning, setMeaning] = useState('');
  const [target, setTarget] = useState(33);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setName('');
      setArabic('');
      setMeaning('');
      setTarget(33);
      setError(null);
    }
  }, [visible]);

  const submit = () => {
    const input = { name, arabic, meaning, target };
    const err = validateNewZikir(state, input);
    if (err) setError(err);
    else onAdd(input);
  };

  return (
    <Sheet visible={visible} title="Yeni zikir" onClose={onClose} testID="add-zikir-sheet">
      <TextField
        label="Zikir adı"
        value={name}
        onChangeText={(t) => {
          setName(t);
          setError(null);
        }}
        placeholder="Örn. Lâ havle ve lâ kuvvete illâ billâh"
        maxLength={NAME_MAX}
        error={error}
        testID="zikir-name-input"
      />
      <TextField label="Arapça yazılışı (isteğe bağlı)" value={arabic} onChangeText={setArabic} maxLength={200} rtl />
      <TextField label="Anlamı (isteğe bağlı)" value={meaning} onChangeText={setMeaning} maxLength={200} />
      <View style={{ gap: space.xs }}>
        <AppText variant="captionStrong" tone="secondary">
          Hedef
        </AppText>
        <TargetPicker value={target} onChange={setTarget} />
      </View>
      <SheetActions onCancel={onClose} onSave={submit} saveLabel="Ekle" saveTestID="zikir-add-save" />
    </Sheet>
  );
}

function SheetActions({
  onCancel,
  onSave,
  saveLabel,
  saveTestID,
}: {
  onCancel: () => void;
  onSave: () => void;
  saveLabel: string;
  saveTestID: string;
}) {
  const { space } = useTheme();
  return (
    <View style={[styles.actions, { gap: space.sm }]}>
      <Button label="Vazgeç" variant="secondary" onPress={onCancel} />
      <Button label={saveLabel} onPress={onSave} testID={saveTestID} />
    </View>
  );
}

const styles = StyleSheet.create({
  segment: { flexDirection: 'row', borderWidth: StyleSheet.hairlineWidth, padding: 4 },
  segItem: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap' },
});
