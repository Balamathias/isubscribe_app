import { microservice } from '@/services/ai.ms'

export interface ReferralItem { id: string; status: 'pending' | 'verified' | 'claimed' | string; reward: number | null; created_at: string; name: string }
export interface ReferralOverview {
  code: string | null
  enabled: boolean
  referrer_reward: number
  referee_reward: number
  min_funding: number
  monthly_cap: number
  window_days: number
  invited: number
  qualified: number
  claimable_count: number
  claimable_amount: number
  claimed_amount: number
  recent: ReferralItem[]
}

/** Same endpoints and shapes as the web's Share & Earn. */
export const getReferralOverview = async (): Promise<ReferralOverview> => {
  const { data } = await microservice.get('/mobile/referrals/')
  if (!data?.data) throw new Error('Could not load Share & Earn')
  return data.data as ReferralOverview
}

export const claimReferral = async (referral_id: string): Promise<number> => {
  const { data } = await microservice.post('/mobile/referrals/claim/', { referral_id })
  return Number(data?.data?.reward ?? 0)
}

export const REFERRAL_ORIGIN = 'https://www.isubscribe.ng'
export const referralLink = (code: string) => `${REFERRAL_ORIGIN}/sign-up?referral=${encodeURIComponent(code)}`
