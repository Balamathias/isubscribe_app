import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Tap } from '@/components/ui/tap';
import { useTokens } from '@/hooks/useTokens';

interface FundingMethodSelectorProps {
  onSelectCheckout: () => void;
  onSelectCreateAccount: () => void;
}

/** The two ways to add money for someone without an account number yet: one plain grouped list, as on the web. */
const FundingMethodSelector: React.FC<FundingMethodSelectorProps> = ({ onSelectCheckout, onSelectCreateAccount }) => {
  const t = useTokens();

  const row = (icon: keyof typeof Ionicons.glyphMap, title: string, text: string, onPress: () => void) => (
    <Tap haptic="light" scaleTo={0.99} onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}. ${text}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 16 }}>
      <Ionicons name={icon} size={22} color={t.primary} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.text, fontSize: 16, fontWeight: '500' }}>{title}</Text>
        <Text style={{ color: t.muted, fontSize: 13, marginTop: 2 }}>{text}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={t.muted} />
    </Tap>
  );

  return (
    <View style={{ backgroundColor: t.fill, borderRadius: 20, borderCurve: 'continuous', overflow: 'hidden' }}>
      {row('card-outline', 'Pay now', 'Card, bank transfer or USSD', onSelectCheckout)}
      <View style={{ height: StyleSheet.hairlineWidth, marginLeft: 52, backgroundColor: t.hair }} />
      {row('business-outline', 'Get an account number', 'Set up once with your BVN or NIN', onSelectCreateAccount)}
    </View>
  );
};

export default FundingMethodSelector;
