import { useTokens } from '@/hooks/useTokens';
import { QUERY_KEYS, useGenerateReservedAccount } from '@/services/api-hooks';
import { useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ActivityIndicator, Linking, Text, TextInput, View } from 'react-native';
import Toast from 'react-native-toast-message';
import BottomSheet from '../ui/bottom-sheet';
import { Tap } from '../ui/tap';

interface GenerateAccountFormProps {
  isVisible: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  /** When true, renders form content directly without BottomSheet wrapper */
  isInline?: boolean;
}

const IDS = {
  nin: { label: 'NIN', code: '*346#' },
  bvn: { label: 'BVN', code: '*565*0#' },
} as const;
type Kind = keyof typeof IDS;

/** Opens the member's own bank account number. Same one-field form as the web. */
const GenerateAccountForm: React.FC<GenerateAccountFormProps> = ({ isVisible, onClose, onSuccess, isInline = false }) => {
  const [kind, setKind] = useState<Kind>('nin');
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const t = useTokens();
  const queryClient = useQueryClient();
  const { mutateAsync, isPending } = useGenerateReservedAccount();
  const id = IDS[kind];
  const ready = value.length === 11;

  const reset = () => { setKind('nin'); setValue(''); setError(''); };

  const submit = async () => {
    if (!ready || isPending) return;
    setError('');
    const result = await mutateAsync(kind === 'nin' ? { nin: value } : { bvn: value });
    if (!result?.data) {
      setError(result?.message || 'We couldn’t reach the server. Check your connection and try again.');
      return;
    }
    Toast.show({ type: 'success', text1: 'Your account number is ready' });
    // Show it at once, then let the server copy replace it.
    queryClient.setQueriesData({ queryKey: [QUERY_KEYS.getAccount] }, { data: result.data, error: null });
    queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.getAccount] });
    reset();
    onSuccess?.();
    // Inline, the host moves to the account view itself; `onClose` there means "go back".
    if (!isInline) onClose();
  };

  const form = (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', backgroundColor: t.fill, borderRadius: 999, padding: 4 }}>
        {(Object.keys(IDS) as Kind[]).map((k) => (
          <Tap key={k} haptic="selection" disabled={isPending} wrapStyle={{ flex: 1 }}
            onPress={() => { setKind(k); setValue(''); setError(''); }}
            accessibilityRole="radio" accessibilityState={{ selected: kind === k }}
            style={{ alignItems: 'center', paddingVertical: 10, borderRadius: 999, backgroundColor: kind === k ? (t.dark ? t.fillStrong : '#ffffff') : 'transparent' }}>
            <Text style={{ color: kind === k ? t.text : t.muted, fontSize: 14, fontWeight: '600' }}>{IDS[k].label}</Text>
          </Tap>
        ))}
      </View>

      <View>
        <TextInput
          value={value} editable={!isPending} autoFocus
          onChangeText={(v) => { setValue(v.replace(/\D/g, '').slice(0, 11)); setError(''); }}
          placeholder={`11-digit ${id.label}`} placeholderTextColor={t.muted} selectionColor={t.primary}
          keyboardType="number-pad" accessibilityLabel={`Your ${id.label}`}
          style={{ height: 56, borderRadius: 18, paddingHorizontal: 16, backgroundColor: t.fill, color: t.text, fontSize: 18, fontVariant: ['tabular-nums'] }}
        />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginTop: 8, paddingHorizontal: 4 }}>
          {error ? (
            <Text accessibilityRole="alert" style={{ flex: 1, color: t.colors.destructive, fontSize: 13 }}>{error}</Text>
          ) : (
            <Text style={{ flex: 1, color: t.muted, fontSize: 13 }}>
              Don’t know it? Dial{' '}
              <Text style={{ color: t.primary }} onPress={() => Linking.openURL(`tel:${encodeURIComponent(id.code)}`)}>{id.code}</Text>
            </Text>
          )}
          <Text style={{ color: t.muted, fontSize: 13, fontVariant: ['tabular-nums'] }}>{value.length}/11</Text>
        </View>
      </View>

      <Tap haptic="light" onPress={submit} disabled={!ready || isPending} accessibilityRole="button"
        style={{ height: 52, borderRadius: 18, backgroundColor: t.primary, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' }}>
        {isPending && <ActivityIndicator size="small" color={t.onPrimary} />}
        <Text style={{ color: t.onPrimary, fontSize: 16, fontWeight: '600' }}>{isPending ? 'Creating your number…' : 'Create account number'}</Text>
      </Tap>
      <Text style={{ color: t.muted, fontSize: 12, textAlign: 'center' }}>Your {id.label} goes to our banking partner to confirm it’s you.</Text>
    </View>
  );

  if (isInline) return isVisible ? form : null;

  return (
    <BottomSheet isVisible={isVisible} onClose={() => { reset(); onClose(); }} title="Your account number">
      {form}
    </BottomSheet>
  );
};

export default GenerateAccountForm;
