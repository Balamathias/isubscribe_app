import { supabase } from "@/lib/supabase";
import { microservice } from "./ai.ms";
import { PaginatedResponse, Response } from "@/types/ai-ms.generics";
import { Tables } from "@/types/database";

export const getCurrentUser = async () => {
    const { data, error } = await supabase.auth.getUser()
    if (error) {
        throw error
    }

    return { data }
}

export const getAccount = async (id?: string) => {
    const { data: { user } } = await getCurrentUser()
    const { data, error } = await supabase.from('account').select('*').eq('user', id ?? user?.id!).single()

    if (error) return { data, error }

    return { data, error }
}

export interface RecentDataPurchase {
    id: string
    date: string
    amount: number
    phone: string
    network: string
    plan_id: string
    plan_name: string
    status?: string
    category: string
    meta_data: any
}

export const getRecentDataPurchases = async (): Promise<Response<RecentDataPurchase[]>> => {
    try {
        const { data, status } = await microservice.get('/mobile/quick-buy/data/')
        return data
    } catch (error: any) {
        return {
            data: [],
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

export const generatePalmpayAccount = async () => {
    const { data: user, error: userError } = await getUserProfile()

    if (!user) {
        return { data: null, error: { message: 'User not found' } };
    }

    const { data: account } = await getAccount()

    if (!account || !account?.palmpay_account_number) {
        try {
            const { data, status } = await microservice.post<Response<any>>('https://isubscribe-ai-microservice.onrender.com/api/v1/palmpay/create_virtual_account/', {
                email: user.email || '',
                customer_name: user?.full_name || '',
            })

            console.log(data)

            if (status === 201) {
                const req = data

                const { data: accountData, error } = await supabase.from('account').upsert({
                    id: account?.id,
                    palmpay_account_number: req.data.virtual_account_no,
                    palmpay_account_name: req.data.virtual_account_name,
                    metadata: {
                        palmpay: req.data
                    },
                    user: user.id,
                    updated_at: new Date().toISOString(),
                }).select().single()

                if (error) {
                    console.log(`Error`, error)
                    return { data: accountData, error }
                }

                return { data: accountData, error: null }
            } else {
                return {
                    data: null,
                    error: { message: `Palmpay account creation failed with status: ${status}` }
                }
            }
        } catch (error: any) {
            console.error('Error creating Palmpay account:', error);
            return {
                data: null,
                error: {
                    message: error?.response?.data?.message || error?.message || 'Failed to create Palmpay account'
                }
            }
        }
    } else {
        return { data: null, error: { message: 'Palmpay account already exists, please refresh.' } }
    }
}

export interface WalletBalance {
    balance: number,
    cashback_balance: number,
    data_bonus: string,
}

export const getWalletBalance = async (): Promise<Response<WalletBalance | null>> => {
    try {
        const { data, status } = await microservice.get('/mobile/wallets/')
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

export const generateReservedAccount = async (params: { bvn?: string, nin?: string }): Promise<Response<Tables<'account'> | null>> => {
    try {
        const { data, status } = await microservice.post('/mobile/reserved-account/', params)
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

export const getLatestTransactions = async (): Promise<Response<Tables<'history'>[]>> => {
    try {
        const { data, status } = await microservice.get('/mobile/transactions/latest/')
        return data
    } catch (error: any) {
        return {
            data: [],
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

export interface TransactionFilters { search?: string; status?: string; type?: string; date_from?: string; date_to?: string; sort?: 'asc' | 'desc' }

export const getTransactions = async (limit: number = 30, offset: number = 0, filters?: TransactionFilters): Promise<PaginatedResponse<Tables<'history'>[]>> => {
    try {
        const params: Record<string, any> = { limit, offset }
        for (const [k, v] of Object.entries(filters ?? {})) if (v) params[k] = v
        const { data, status } = await microservice.get('/mobile/transactions/', { params })
        return data
    } catch (error: any) {
        return {
            data: [],
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message,
            count: 0,
            next: '',
            previous: ''
        }
    }
}

export const getTransaction = async (id: string): Promise<Response<Tables<'history'>>> => {
    try {
        const { data, status } = await microservice.get(`/mobile/transactions/${id}/`)
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

interface ProcessTxResponse extends Tables<'history'> {

    /**
     * Electricity Only Value:
     * token: The token for the electricity transaction.
     */
    token?: string

    /**
     * Electricity Only Value:
     * formatted_token: The formatted token for the electricity transaction.
     */
    formatted_token?: string

    /**
     * Education Only Values:
     * pins: The pins for the education transaction.
     */
    pins?: string[]

    /**
     * Education Only Values:
     * cards: The cards for the education transaction.
     */
    cards?: EducationCard[]

}

/**
 * Processes a transaction based on the provided transaction data.
 * @param transactionData - The data to process the transaction, typically includes details like amount, type, and other necessary information. A differentiating field is the `channel` field which can either be `airtime`, `data_bundle`, `electricity`, `tv`, or `education`.
 * @returns A promise that resolves to a Response object containing the processed transaction data or an error message.
 */
export const processTransaction = async (transactionData: Record<string, any>): Promise<Response<ProcessTxResponse>> => {
    try {
        const { data, status } = await microservice.post('/mobile/process-transactions/', { ...transactionData, source: 'mobile' })
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

export const getBeneficiaries = async (limit: number = 5): Promise<Response<Tables<'beneficiaries'>[]>> => {
    try {
        const { data, status } = await microservice.get('/mobile/beneficiaries/', {
            params: {
                limit
            }
        })
        return data
    } catch (error: any) {
        return {
            data: [],
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}


export interface SuperPlansMB extends Tables<'n3t'> {
    data_bonus: string,
    data_bonus_price: string
}

export interface BestPlansMB extends Tables<'gsub'> {
    data_bonus: string,
    data_bonus_price: string
}

export interface RegularPlansMB extends Tables<'vtpass'> {
    data_bonus: string,
    data_bonus_price: string
}

export interface ListDataPlans {
    Super: SuperPlansMB[],
    Best: BestPlansMB[],
    Regular: RegularPlansMB[]
}

export const listDataPlans = async (): Promise<Response<ListDataPlans | null>> => {
    try {
        const { data, status } = await microservice.get('/mobile/list-plans/')
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

export const listElectricityServices = async (): Promise<Response<Tables<'electricity'>[] | null>> => {
    try {
        const { data, status } = await microservice.get('/mobile/list-electricity/')
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

export interface TVData {
    dstv: Tables<'tv'>[];
    startimes: Tables<'tv'>[];
    gotv: Tables<'tv'>[];
    showmax: Tables<'tv'>[];
}

export const listTVServices = async (): Promise<Response<TVData | null>> => {
    try {
        const { data, status } = await microservice.get('/mobile/list-tv/')
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

export interface AppConfig {
    app_name: string;
    app_version: string;
    support_email: string;
    support_phone: string;
    jamb_price: number;
    waec_price: number;
    electricity_commission_rate: number;
    update_available: boolean;
    update_url: string;
    update_message: string;
}

export const getAppConfig = async (): Promise<Response<AppConfig | null>> => {
    try {
        const { data, status } = await microservice.get('/mobile/app-config/')
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

export interface VerifyMerchantResponse {
    Customer_Name: string;
    Address: string;
    MeterNumber: string;
    Min_Purchase_Amount: number;
    Outstanding: number;
    Customer_Arrears: string | null;
    Meter_Type: string;
    WrongBillersCode: boolean;
    commission_details: {
        amount: string | null;
        rate: string;
        rate_type: string;
        computation_type: string;
    };
}

export interface VerifyMerchantRequest {
    type: 'prepaid' | 'postpaid';
    billersCode: string;
    serviceID: string;
}

export const verifyMerchant = async (transactionData: VerifyMerchantRequest): Promise<Response<VerifyMerchantResponse | null>> => {
    try {
        const { data, status } = await microservice.post('/mobile/verify-merchant/', transactionData)
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

export const verifyPin = async (transactionData: Record<string, any>): Promise<Response<{ is_valid: boolean, pin_set?: boolean } | null>> => {
    try {
        const { data, status } = await microservice.post('/mobile/verify-pin/', transactionData)
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

export const verifyPhone = async (phone: string): Promise<Response<{ network: string } | null>> => {
    try {
        const { data, status } = await microservice.post('/mobile/verify-phone/', { phone })
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

export const createRating = async (_req_data: { comment: string, rating: number }): Promise<Response<Tables<'ratings'> | null>> => {
    try {
        const { data, status } = await microservice.post('/mobile/ratings/', { ..._req_data })
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

export const listRatings = async (limit?: number, offset: number = 0): Promise<Response<(Tables<'ratings'> & { profile: Tables<'profile'> })[] | null>> => {
    try {
        const { data, status } = await microservice.get('/mobile/ratings/', {
            params: {
                limit,
                offset
            }
        })
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

export const deleteAccount = async (): Promise<Response<any | null>> => {
    try {
        const { data, status } = await microservice.delete('/mobile/delete-account/')
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

export const getNotifications = async () => {
    const { data, error } = await supabase.from('announcements').select('*').eq('published', true).order('created_at', { ascending: false })

    if (error) throw error

    return { data }
}

export const requestPinResetOTP = async (): Promise<Response<{ message: string } | null>> => {
    try {
        const { data, status } = await microservice.post('/pin-reset/request/')
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

export const verifyResetPinOTP = async (params: { otp: string }): Promise<Response<{ message: string } | null>> => {
    try {
        const { data, status } = await microservice.post('/pin-reset/verify-otp/', params)
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

export const resetPinWithOTP = async (params: { otp: string, new_pin: string, requires_otp?: boolean }): Promise<Response<{ message: string } | null>> => {
    try {
        const { data, status } = await microservice.post('/pin-reset/reset/', params)
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

export interface AdminCreatePushTokenData {
    user_id: string;
    token: string;
    device_type?: 'ios' | 'android' | 'web';
    active?: boolean;
}

export const createPushToken = async (data: AdminCreatePushTokenData): Promise<Response<Tables<'push_tokens'> | null>> => {
    try {
        const { data: response, status } = await microservice.post('/mobile/push-tokens/', data)
        return response
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

export const updateProfile = async (profileData: Partial<Tables<'profile'>>): Promise<Response<Tables<'profile'> | null>> => {
    try {
        const { data, status } = await microservice.put('/mobile/profile/', profileData)
        return data
    } catch (error: any) {
        console.error('Error updating profile:', error);
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

export const getUserProfile = async (): Promise<Response<Tables<'profile'> | null>> => {
    try {
        const { data, status } = await microservice.get('/mobile/profile/')
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

export interface PromoBanner {
    id: number;
    title: string;
    description: string;
    image_url: string;
    cta_link: string;
    is_active: boolean;
    priority: number;
}

export const listPromoBanners = async (): Promise<Response<PromoBanner[] | null>> => {
    try {
        const { data, status } = await microservice.get('/mobile/promo/banners/')
        return data
    } catch (error: any) {
        return {
            data: [],
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

export const generateWebAuthLink = async (targetUrl?: string): Promise<Response<{ url: string } | null>> => {
    try {
        const { data, status } = await microservice.post('/mobile/auth/web-link/', { target_url: targetUrl })
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

export interface TransactionAnalytics {
    total_spent: number;
    by_category: {
        name: string;
        value: number;
        count: number;
        color: string;
        legendFontColor: string;
        legendFontSize: number;
    }[];
    monthly_trend: {
        label: string;
        value: number;
        date: string;
    }[];
    currency: string;
}

export const getTransactionAnalytics = async (): Promise<Response<TransactionAnalytics | null>> => {
    try {
        const { data, status } = await microservice.get('/mobile/analytics/transactions/')
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

// ==============================================
// Guest Checkout / Wallet Funding Types
// ==============================================

export type CheckoutChannel = 'airtime' | 'data_bundle' | 'wallet_fund'
export type GuestPaymentStatus = 'pending' | 'paid' | 'expired' | 'failed'
export type GuestFulfillmentStatus = 'pending' | 'processing' | 'success' | 'failed'

export interface GuestCheckoutPayload {
    channel: CheckoutChannel
    amount: number
    guest_email?: string
    guest_phone?: string
    recipient_phone?: string
    network?: string
    plan_id?: number
    category?: 'best' | 'super' | 'regular'
    /** Set to true to get checkout_url for WebView (mobile apps) */
    mobile?: boolean
}

export interface GuestTransactionInitResponse {
    id: string
    payment_reference: string
    /** Monnify checkout URL (only returned when mobile=true) */
    checkout_url?: string
    amount: number
    cashback_amount: number
    expires_at: string
    channel: CheckoutChannel
}

export interface GuestTransactionStatusResponse {
    id: string
    payment_reference: string
    payment_status: GuestPaymentStatus
    fulfillment_status: GuestFulfillmentStatus
    fulfillment_error?: string
    amount: number
    cashback_amount: number
    created_at: string
    expires_at: string
}

// ==============================================
// Guest Checkout / Wallet Funding Functions
// ==============================================

/**
 * Initiate a guest checkout transaction (wallet funding, airtime, data)
 * Returns a payment reference and checkout URL for Monnify
 */
export const initiateGuestTransaction = async (
    payload: GuestCheckoutPayload
): Promise<Response<GuestTransactionInitResponse | null>> => {
    try {
        const { data, status } = await microservice.post('/mobile/guest/initiate/', payload)
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

/**
 * Get the status of a guest checkout transaction
 * Used for polling after Monnify payment completes
 */
export const getGuestTransactionStatus = async (
    reference: string
): Promise<Response<GuestTransactionStatusResponse | null>> => {
    try {
        const { data, status } = await microservice.get(`/mobile/guest/transaction/${reference}/`)
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

// ==============================================
// Education (WAEC/JAMB/DE) Types & Functions
// ==============================================

export interface EducationService {
    id: number
    name: string
    variation_code: string
    price: number
    total_price: number
    display_price: string
    service_type: 'jamb' | 'waec' | 'de'
    is_active: boolean
}

export interface EducationServicesData {
    jamb: EducationService[]
    waec: EducationService[]
    de: EducationService[]
}

export interface VerifyEducationMerchantRequest {
    serviceID: 'jamb' | 'de'
    billersCode: string  // Profile ID
    variation_code: string
}

export interface VerifyEducationMerchantResponse {
    Customer_Name?: string
    Address?: string
    error?: string
}

export interface EducationCard {
    Serial: string
    Pin: string
}

export interface EducationPurchaseResponse {
    pins?: string[]
    cards?: EducationCard[]
    data_bonus?: number
}

/**
 * List available education services grouped by type (jamb, waec, de)
 */
export const listEducationServices = async (): Promise<Response<EducationServicesData | null>> => {
    try {
        const { data, status } = await microservice.get('/mobile/list-education/')
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

/**
 * Verify education merchant (Profile ID for JAMB/DE)
 */
export const verifyEducationMerchant = async (
    request: VerifyEducationMerchantRequest
): Promise<Response<VerifyEducationMerchantResponse | null>> => {
    try {
        const { data, status } = await microservice.post('/mobile/verify-education-merchant/', request)
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

// ==============================================
// Inter-Wallet Transfer Types & Functions
// ==============================================

export interface TransferRecipient {
    id: string
    full_name: string
    avatar: string | null
    username: string | null
    email_masked: string
    phone_masked: string
    is_verified: boolean
    is_onboarded: boolean
    has_wallet: boolean
}

export interface LookupRecipientResponse {
    recipient: TransferRecipient
    identifier_type: 'email' | 'phone' | 'account_number'
}

export interface InitiateTransferRequest {
    recipient_id: string
    amount: number
    description?: string
}

export interface InitiateTransferResponse {
    transaction_id: string
    amount: number
    balance_after: number
    status: 'success' | 'failed'
}

export interface TransferLimits {
    min_amount: number
    max_per_transaction: number
    daily_limit: number
    daily_used: number
    daily_remaining: number
    hourly_rate_limit: number
    hourly_count: number
    hourly_remaining: number
    wallet_balance: number
    can_transfer: boolean
}

export interface RecentTransferRecipient {
    id: string
    full_name: string
    avatar: string | null
    email_masked: string
    phone_masked: string
}

/**
 * Look up a transfer recipient by email, phone, or account number
 */
export const lookupTransferRecipient = async (
    identifier: string
): Promise<Response<LookupRecipientResponse | null>> => {
    try {
        const { data, status } = await microservice.post('/mobile/transfer/lookup/', { identifier })
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

/**
 * Initiate an inter-wallet transfer
 */
export const initiateTransfer = async (
    request: InitiateTransferRequest
): Promise<Response<InitiateTransferResponse | null>> => {
    try {
        const { data, status } = await microservice.post('/mobile/transfer/initiate/', request)
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

/**
 * Get transfer limits (daily, hourly, min/max amounts)
 */
export const getTransferLimits = async (): Promise<Response<TransferLimits | null>> => {
    try {
        const { data, status } = await microservice.get('/mobile/transfer/limits/')
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

/**
 * Get recent transfer recipients
 */
export const getRecentTransferRecipients = async (
    limit: number = 5
): Promise<Response<RecentTransferRecipient[] | null>> => {
    try {
        const { data, status } = await microservice.get('/mobile/transfer/recent-recipients/', {
            params: { limit }
        })
        return data
    } catch (error: any) {
        return {
            data: null,
            error: {
                message: error?.response?.data?.message || error?.message
            },
            status: error?.response?.status,
            message: error?.response?.data?.message || error?.message
        }
    }
}

/** Where a deposit comes from; the fee can differ per channel (set in admin Pricing). */
export type FundingChannel = 'checkout' | 'monnify_transfer' | 'palmpay_transfer'
export interface FundingFeeQuote { fee: number; credit: number; enabled: boolean }

/** What a deposit costs in funding fee, from the same database function that credits the wallet. Throws if unreadable. */
export const getFundingFee = async (amount: number, channel: FundingChannel): Promise<FundingFeeQuote> => {
    const { data } = await microservice.get('/mobile/funding-fee/', { params: { amount, channel } })
    const q = data?.data
    if (!q || typeof q.fee !== 'number' || typeof q.credit !== 'number') throw new Error('Fee quote unavailable')
    return q
}


// ---------------------------------------------------------------------------------------------------------------------
// Dynamic promos (admin managed; the same data the website uses)
// ---------------------------------------------------------------------------------------------------------------------
export interface PromoTheme { palette?: string; from?: string; to?: string; accent?: string; emoji?: string }
export interface ActivePromo {
    slug: string
    name: string
    kind: string
    headline: string | null
    subtitle: string | null
    bonus_name: string | null
    cta_label: string | null
    not_active_message: string | null
    banner_image_url: string | null
    theme: PromoTheme | null
    max_plan_price: number
    starts_at: string
    ends_at: string
    claims_per_user: number
    phase: 'live' | 'upcoming' | 'off' | 'ended'
}

/** The promo running now (`active`) and the next scheduled one (`upcoming`). Never throws: no promo is a valid answer. */
export const getActivePromo = async (): Promise<{ active: ActivePromo | null; upcoming: ActivePromo | null }> => {
    try {
        const { data } = await microservice.get('/mobile/promo/active/')
        return { active: data?.data?.active ?? null, upcoming: data?.data?.upcoming ?? null }
    } catch {
        return { active: null, upcoming: null }
    }
}

export interface PromoPlan {
    id: number | string
    category: 'super' | 'best' | 'regular'
    network_name: string
    final_price: number
    name?: string | null
    quantity?: string | null
    duration?: string | null
    value?: string | null
}

/** One gift plan per network for this user, or [] with the server's reason (already claimed, not live, fully claimed). */
export const getPromoPlans = async (): Promise<{ plans: PromoPlan[]; message: string }> => {
    const { data } = await microservice.get('/mobile/promo/plans/')
    return { plans: Array.isArray(data?.data) ? data.data : [], message: data?.message || '' }
}

export interface PromoClaimResult { ok: boolean; pending: boolean; message: string }

/** Claim the free gift. Server rules (eligibility, one per user, caps) decide; we just relay the outcome. */
export const claimPromo = async (body: { phone: string; category: string; plan_id: number | string }): Promise<PromoClaimResult> => {
    try {
        const { data } = await microservice.post('/mobile/promo/claim/', body)
        const pending = /pending/i.test(data?.message || '')
        return { ok: !pending, pending, message: data?.message || 'Promo claimed successfully!' }
    } catch (error: any) {
        const d = error?.response?.data
        return { ok: false, pending: false, message: d?.message || (typeof d?.error === 'string' ? d.error : '') || error?.message || 'Could not claim the promo.' }
    }
}
