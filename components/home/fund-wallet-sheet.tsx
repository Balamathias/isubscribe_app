import { COLORS } from '@/constants/colors';
import { useGetAccount, useInitiateGuestTransaction, useGuestTransactionStatus, useFundingFeeQuote, QUERY_KEYS } from '@/services/api-hooks';
import { Ionicons } from '@expo/vector-icons';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ActivityIndicator, Clipboard, Platform, Text, ToastAndroid, TouchableOpacity, View, ScrollView } from 'react-native';
import Toast from 'react-native-toast-message';
import { useQueryClient } from '@tanstack/react-query';
import { GlassSheet } from '@/components/ui/glass-sheet';
import { Button } from '@/components/ui/button';
import { Tap } from '@/components/ui/tap';
import { useTokens } from '@/hooks/useTokens';
import { formatNaira } from '@/lib/purchase/money';
import GenerateAccountForm from './generate-account-form';
import FundingMethodSelector from './funding-method-selector';
import { FundingAmountInput, FundingFooter, useFundingForm } from './checkout-funding-view';
import FundingProcessingView from './funding-processing-view';
import FundingStatusView from './funding-status-view';
import MonnifyWebView, { MonnifyPaymentStatus } from '../payment/monnify-webview';
import { useSession } from '../session-context';

// ==============================================
// Types
// ==============================================

type FundingFlow =
  | 'accounts'           // Show virtual accounts (existing)
  | 'method_select'      // Show funding method options
  | 'checkout_form'      // Amount entry form
  | 'webview'            // Monnify WebView open
  | 'processing'         // Polling for status
  | 'success'            // Funding successful
  | 'failed'             // Funding failed
  | 'generate_account';  // Generate account form

interface FundingState {
  flow: FundingFlow;
  amount: number | null;
  paymentReference: string | null;
  checkoutUrl: string | null;
  error: string | null;
}

const initialState: FundingState = {
  flow: 'accounts',
  amount: null,
  paymentReference: null,
  checkoutUrl: null,
  error: null,
};

// ==============================================
// Account card (flat, one fill, same tokens as the rest of the app)
// ==============================================

interface CreditCardProps {
  /** Kept for old callers; the card no longer paints gradients. */
  colors?: string[];
  accountNumber: string;
  bankName: string;
  accountName: string;
  onCopy?: () => void;
}

export const CreditCard: React.FC<CreditCardProps> = ({ accountNumber, bankName, accountName, onCopy }) => {
  const t = useTokens();
  return (
    <View style={{ alignSelf: 'stretch', width: '100%', backgroundColor: t.fill, borderRadius: 24, borderCurve: 'continuous', padding: 18, gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: t.primary + '1f', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="business" size={17} color={t.primary} />
        </View>
        <Text style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>{bankName}</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.muted, fontSize: 12, fontWeight: '600', letterSpacing: 0.6 }}>ACCOUNT NUMBER</Text>
          <Text selectable style={{ color: t.text, fontSize: 28, fontWeight: '700', letterSpacing: 0.5, fontVariant: ['tabular-nums'], marginTop: 2 }}>{accountNumber}</Text>
        </View>
        <Tap haptic="light" onPress={onCopy} accessibilityRole="button" accessibilityLabel={`Copy ${bankName} account number`}
          style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: t.primary + '1f', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="copy-outline" size={20} color={t.primary} />
        </Tap>
      </View>
      <Text style={{ color: t.muted, fontSize: 14 }}>{accountName}</Text>
    </View>
  );
};

/** Tells the customer about the funding fee BEFORE they transfer. Renders nothing when no fee is set. */
export const TransferFeeNotice: React.FC<{ monnify: boolean; palmpay: boolean }> = ({ monnify, palmpay }) => {
  const t = useTokens();
  const m = useFundingFeeQuote(monnify ? 5000 : 0, 'monnify_transfer').quote;
  const p = useFundingFeeQuote(palmpay ? 5000 : 0, 'palmpay_transfer').quote;
  const fees = [monnify && m && m.fee > 0 ? { bank: 'Moniepoint', fee: m.fee } : null, palmpay && p && p.fee > 0 ? { bank: 'Palmpay', fee: p.fee } : null].filter(Boolean) as { bank: string; fee: number }[];
  if (!fees.length) return null;
  const same = fees.length === 1 || fees.every((f) => f.fee === fees[0].fee);
  const text = same
    ? `A funding fee of ${formatNaira(fees[0].fee)} is deducted from each transfer, so your wallet is credited the amount you send minus this fee.`
    : fees.map((f) => `${f.bank}: ${formatNaira(f.fee)} per transfer`).join('. ') + '. The fee is deducted from what you send.';
  return (
    <View accessibilityRole="text" style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 4 }}>
      <Ionicons name="information-circle" size={18} color={t.primary} style={{ marginTop: 1 }} />
      <Text style={{ flex: 1, color: t.muted, fontSize: 13, lineHeight: 19 }}>{text}</Text>
    </View>
  );
};

// ==============================================
// Main Component
// ==============================================

interface FundWalletBottomSheetProps {
  isVisible: boolean;
  onClose: () => void;
}

const FundWalletBottomSheet: React.FC<FundWalletBottomSheetProps> = ({ isVisible, onClose }) => {
  const queryClient = useQueryClient();
  const { profile, refetchBalance, walletBalance } = useSession();

  // Account data
  const { data: accountData, isPending: isLoadingAccount, refetch: refetchAccount } = useGetAccount();
  const account = accountData?.data || null;
  const hasPalmPayAccount = !!account?.palmpay_account_number;
  const hasReservedAccount = !!account?.account_number;
  const hasAnyAccount = hasPalmPayAccount || hasReservedAccount;

  // Funding state
  const [amountText, setAmountText] = useState('');
  const form = useFundingForm(amountText);
  const [state, setState] = useState<FundingState>(initialState);
  const { flow, amount, paymentReference, checkoutUrl, error } = state;

  // Track wallet balance to detect successful payment
  const previousBalanceRef = useRef<number | null>(null);

  // iOS can present only one modal at a time. The sheet and the checkout are both modals, so: the checkout waits until the
  // sheet has fully closed, and the sheet waits until the checkout has fully dismissed.
  const [sheetGone, setSheetGone] = useState(false);
  const [cooling, setCooling] = useState(false);

  // API hooks
  const { mutateAsync: initiateCheckout, isPending: isInitiating } = useInitiateGuestTransaction();

  // Poll for transaction status
  const { data: txStatusData } = useGuestTransactionStatus(paymentReference, {
    enabled: flow === 'processing' && !!paymentReference,
  });

  // ==============================================
  // Effects
  // ==============================================

  // Reset state when sheet opens/closes
  useEffect(() => {
    if (isVisible) {
      // Always reset to initial state when opening
      setState(initialState);
      setSheetGone(false);
      setAmountText('');
      refetchAccount();
    }
    // Note: We don't reset on close since handleDone already does that
    // and resetting on close can cause flickering
  }, [isVisible, refetchAccount]);

  // Set initial flow after account data loads
  useEffect(() => {
    if (isVisible && !isLoadingAccount) {
      if (hasAnyAccount) {
        setState(prev => ({ ...prev, flow: 'accounts' }));
      } else {
        setState(prev => ({ ...prev, flow: 'method_select' }));
      }
    }
  }, [isVisible, isLoadingAccount, hasAnyAccount]);

  // Handle transaction status updates from polling
  useEffect(() => {
    if (txStatusData?.data && flow === 'processing') {
      const txStatus = txStatusData.data.fulfillment_status;

      if (txStatus === 'success') {
        setState(prev => ({ ...prev, flow: 'success', error: null }));
        // Refresh balance
        refetchBalance?.();
        queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.getWalletBalance] });
        queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.getLatestTransactions] });
        Toast.show({ type: 'success', text1: 'Wallet funded successfully!' });
      } else if (txStatus === 'failed') {
        setState(prev => ({
          ...prev,
          flow: 'failed',
          error: txStatusData.data?.fulfillment_error || 'Transaction failed',
        }));
      }
    }
  }, [txStatusData, flow, refetchBalance, queryClient]);

  // Monitor wallet balance changes while WebView is open
  // This is the PRIMARY detection method for successful payments
  // since wallet balance updates in real-time via Supabase subscription
  useEffect(() => {
    if (flow === 'webview' && walletBalance?.balance !== undefined) {
      const currentBalance = walletBalance.balance;
      const previousBalance = previousBalanceRef.current;

      // If balance increased while WebView is open, payment was successful
      if (previousBalance !== null && currentBalance > previousBalance) {
        // Payment successful - close immediately
        Toast.show({ type: 'success', text1: 'Payment successful!' });
        refetchBalance?.();
        queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.getWalletBalance] });
        queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.getLatestTransactions] });
        // Reset state and close
        setState(initialState);
        onClose();
      }
    }
  }, [flow, walletBalance?.balance, refetchBalance, queryClient, onClose]);

  // ==============================================
  // Handlers
  // ==============================================

  const handleCopy = useCallback(async (text: string) => {
    try {
      await Clipboard.setString(text);

      if (Platform.OS === 'android') {
        ToastAndroid.show('Account number copied to clipboard', ToastAndroid.SHORT);
      } else {
        Toast.show({
          type: 'success',
          text1: 'Account Number copied successfully.'
        });
      }
    } catch (error) {
      console.error('Failed to copy text:', error);
    }
  }, []);

  // Transition to checkout form
  const handleSelectCheckout = useCallback(() => {
    setState(prev => ({ ...prev, flow: 'checkout_form' }));
  }, []);

  // Transition to generate account form
  const handleSelectCreateAccount = useCallback(() => {
    setState(prev => ({ ...prev, flow: 'generate_account' }));
  }, []);

  // Handle done (close sheet) - defined early so other handlers can use it
  const handleDone = useCallback(() => {
    setState(initialState);
    onClose();
  }, [onClose]);

  // Handle checkout form submission
  const handleProceedWithAmount = useCallback(async (fundAmount: number) => {
    try {
      const response = await initiateCheckout({
        channel: 'wallet_fund',
        amount: fundAmount,
        guest_email: profile?.email || undefined,
        mobile: true, // Request checkout URL for WebView
      });

      if (response.error || !response.data) {
        Toast.show({
          type: 'error',
          text1: 'Error',
          text2: response.message || 'Failed to initiate funding',
        });
        return;
      }

      const { payment_reference, checkout_url } = response.data;

      // Ensure we have a checkout URL for the WebView
      if (!checkout_url) {
        Toast.show({
          type: 'error',
          text1: 'Payment Error',
          text2: 'Unable to initialize payment gateway. Please try again.',
        });
        return;
      }

      // Store current balance before opening WebView to detect changes
      previousBalanceRef.current = walletBalance?.balance ?? null;

      setState(prev => ({
        ...prev,
        flow: 'webview',
        amount: fundAmount,
        paymentReference: payment_reference,
        checkoutUrl: checkout_url, // Already validated above
        error: null,
      } as FundingState));
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: err?.message || 'An error occurred',
      });
    }
  }, [initiateCheckout, profile?.email, walletBalance?.balance]);

  useEffect(() => { if (flow !== 'webview') setSheetGone(false) }, [flow])
  const showWebview = flow === 'webview' && sheetGone && !!checkoutUrl && !!paymentReference
  useEffect(() => {
    if (!showWebview) return
    return () => { setCooling(true); setTimeout(() => setCooling(false), 450) }
  }, [showWebview])

  // Handle Monnify payment completion
  const handlePaymentComplete = useCallback((status: MonnifyPaymentStatus) => {
    if (status === 'success') {
      // Payment successful - close modal immediately
      // Wallet balance updates in real-time via Supabase subscription
      Toast.show({ type: 'success', text1: 'Payment successful!' });
      refetchBalance?.();
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.getWalletBalance] });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.getLatestTransactions] });
      handleDone();
    } else if (status === 'pending') {
      // Payment pending - start polling to confirm
      setState(prev => ({ ...prev, flow: 'processing' }));
    } else if (status === 'cancelled') {
      // User cancelled - go back to form
      setState(prev => ({
        ...prev,
        flow: 'checkout_form',
        paymentReference: null,
        checkoutUrl: null,
      }));
    } else {
      // Failed
      setState(prev => ({
        ...prev,
        flow: 'failed',
        error: 'Payment was not completed',
      }));
    }
  }, [refetchBalance, queryClient, handleDone]);

  // Handle WebView close (user manually closes)
  const handleWebViewClose = useCallback(() => {
    // If payment reference exists, check status via polling
    if (paymentReference) {
      setState(prev => ({ ...prev, flow: 'processing' }));
    } else {
      setState(prev => ({
        ...prev,
        flow: 'checkout_form',
        checkoutUrl: null,
      }));
    }
  }, [paymentReference]);

  // Handle back navigation
  const handleBack = useCallback(() => {
    if (flow === 'checkout_form') {
      setState(prev => ({
        ...prev,
        flow: hasAnyAccount ? 'accounts' : 'method_select',
        amount: null,
        error: null,
      }));
    } else if (flow === 'generate_account') {
      setState(prev => ({
        ...prev,
        flow: hasAnyAccount ? 'accounts' : 'method_select',
      }));
    }
  }, [flow, hasAnyAccount]);

  // Handle retry after failure
  const handleRetry = useCallback(() => {
    setState(prev => ({
      ...prev,
      flow: 'checkout_form',
      paymentReference: null,
      checkoutUrl: null,
      error: null,
    }));
  }, []);

  // Handle generate account success
  const handleGenerateAccountSuccess = useCallback(() => {
    refetchAccount();
    setState(prev => ({ ...prev, flow: 'accounts' }));
  }, [refetchAccount]);

  // ==============================================
  // Render Helpers
  // ==============================================

  // Render accounts view with "Fund Now" button
  const t = useTokens();
  const renderAccountsView = () => (
    <View style={{ gap: 12 }}>
      {hasReservedAccount && (
        <CreditCard
          accountNumber={account?.account_number || ''}
          bankName="Moniepoint"
          accountName={"iSubscribe Network Technology.-" + account?.account_name}
          onCopy={() => handleCopy(account?.account_number || '')}
        />
      )}
      {hasPalmPayAccount && (
        <CreditCard
          accountNumber={account?.palmpay_account_number || '**********'}
          bankName="Palmpay"
          accountName={account?.palmpay_account_name || '****** ******'}
          onCopy={() => handleCopy(account?.palmpay_account_number || '**********')}
        />
      )}

      <TransferFeeNotice monnify={hasReservedAccount} palmpay={hasPalmPayAccount} />

      <Button label="Fund with card, bank or USSD" onPress={handleSelectCheckout} style={{ marginTop: 4 }} />

      {/* Generate Account Option (if only PalmPay exists) */}
      {!hasReservedAccount && hasPalmPayAccount && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: t.fill, borderRadius: 20, borderCurve: 'continuous', padding: 16 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.text, fontSize: 15, fontWeight: '600' }}>Need an alternative?</Text>
            <Text style={{ color: t.muted, fontSize: 13, marginTop: 2 }}>Generate a reserved account for bank transfers</Text>
          </View>
          <Tap haptic="light" onPress={handleSelectCreateAccount} style={{ backgroundColor: t.primary + '1f', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 }}>
            <Text style={{ color: t.primary, fontSize: 14, fontWeight: '700' }}>Generate</Text>
          </Tap>
        </View>
      )}
    </View>
  );

  // ==============================================
  // Render
  // ==============================================

  // Get title based on flow
  const getTitle = () => {
    switch (flow) {
      case 'checkout_form':
        return 'Fund Wallet';
      case 'processing':
        return 'Processing';
      case 'success':
        return 'Success';
      case 'failed':
        return 'Failed';
      case 'generate_account':
        return 'Create Account';
      default:
        return 'Fund Your Wallet';
    }
  };

  const canGoBack = flow === 'checkout_form' || flow === 'generate_account';

  return (
    <>
      <GlassSheet
        open={isVisible && flow !== 'webview' && !showWebview && !cooling}
        onClose={handleDone}
        onClosed={() => setSheetGone(true)}
        footer={flow === 'checkout_form' ? <FundingFooter form={form} onProceed={handleProceedWithAmount} isLoading={isInitiating} /> : undefined}
      >
        {/* Title row: back (when a step can go back), title, close */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {canGoBack && (
            <Tap haptic="light" onPress={handleBack} accessibilityRole="button" accessibilityLabel="Back"
              style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: t.fill, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="chevron-back" size={20} color={t.text} />
            </Tap>
          )}
          <Text style={{ flex: 1, color: t.text, fontSize: 20, fontWeight: '700', letterSpacing: -0.3 }}>{getTitle()}</Text>
          <Tap haptic="light" onPress={handleDone} accessibilityRole="button" accessibilityLabel="Close"
            style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: t.fill, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="close" size={20} color={t.text} />
          </Tap>
        </View>

        {/* Loading State */}
        {isLoadingAccount && (
          <View className="items-center justify-center py-8">
            <ActivityIndicator color={COLORS.light.primary} />
          </View>
        )}

        {/* Accounts View */}
        {!isLoadingAccount && flow === 'accounts' && renderAccountsView()}

        {/* Method Selector (for users without accounts) */}
        {!isLoadingAccount && flow === 'method_select' && (
          <FundingMethodSelector
            onSelectCheckout={handleSelectCheckout}
            onSelectCreateAccount={handleSelectCreateAccount}
          />
        )}

        {/* Checkout Form (the fee summary and Fund button are the sheet footer, so the keyboard never covers them) */}
        {flow === 'checkout_form' && <FundingAmountInput text={amountText} setText={setAmountText} hint={form.hint} />}

        {/* Processing View */}
        {flow === 'processing' && amount && (
          <FundingProcessingView amount={amount} />
        )}

        {/* Success/Failed View */}
        {(flow === 'success' || flow === 'failed') && amount && (
          <FundingStatusView
            status={flow}
            amount={amount}
            error={error || undefined}
            onDone={handleDone}
            onRetry={flow === 'failed' ? handleRetry : undefined}
          />
        )}

        {/* Generate Account Form */}
        {flow === 'generate_account' && (
          <GenerateAccountForm
            isVisible={true}
            onClose={handleBack}
            onSuccess={handleGenerateAccountSuccess}
            isInline={true}
          />
        )}
      </GlassSheet>

      {/* Monnify WebView (full screen) */}
      {showWebview && checkoutUrl && paymentReference && (
        <MonnifyWebView
          isVisible={true}
          checkoutUrl={checkoutUrl}
          paymentReference={paymentReference}
          onPaymentComplete={handlePaymentComplete}
          onClose={handleWebViewClose}
        />
      )}
    </>
  );
};

export default FundWalletBottomSheet;
