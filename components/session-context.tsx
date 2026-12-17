import { queryClient } from '@/lib/query-client'
import { readIntroSeen, writeIntroSeen } from '@/lib/auth-store'
import { supabase } from '@/lib/supabase'
import { AppConfig, ListDataPlans, TVData, WalletBalance, getUserProfile } from '@/services/api'
import { useGetAppConfig, useGetBeneficiaries, useGetLatestTransactions, useGetWalletBalance, useListDataPlans, useListElectricityServices, useListTVServices } from '@/services/api-hooks'
import { Tables } from '@/types/database'
import { Session, User } from '@supabase/supabase-js'
import { useQuery } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

/**
 * The ONE place that decides where the user belongs.
 *
 *  loading      – we do not know yet (reading the stored session / the profile). Show the splash, never a flash of the wrong screen.
 *  signed-out   – no session. Auth screens only.
 *  recovery     – verified a password-reset code; only the "set new password" screen is allowed.
 *  error        – signed in but the profile could not be loaded (network/server). Offer retry; never guess.
 *  onboarding   – signed in, PIN not set up yet.
 *  ready        – the real app.
 *
 * The root layout turns this into route guards (Stack.Protected); no screen should redirect on its own.
 */
export type AuthStatus = 'loading' | 'signed-out' | 'recovery' | 'error' | 'onboarding' | 'ready'

interface SessionContextType {
  status: AuthStatus
  introSeen: boolean
  markIntroSeen: () => Promise<void>
  /** Call after a password-reset code was verified (it signs the user in) so the guards allow the reset screen. */
  beginRecovery: () => void
  endRecovery: () => void
  signOut: () => Promise<void>
  retryProfile: () => void

  session: Session | null
  user: User | null
  /** True only while the very first answer to "who is this?" is pending. Prefer `status`. */
  isLoading: boolean
  walletBalance: WalletBalance | null
  refetchBalance: () => void
  loadingBalance: boolean
  latestTransactions: Tables<'history'>[] | null
  refetchTransactions: () => void
  loadingTransactions: boolean
  dataPlans: ListDataPlans | null
  refetchDataPlans: () => void
  loadingDataPlans: boolean
  profile: Tables<'profile'> | null
  refetchProfile: () => void
  loadingProfile: boolean
  beneficiaries?: Tables<'beneficiaries'>[] | null
  refetchBeneficiaries?: () => void
  loadingBeneficiaries?: boolean
  electricityServices?: Tables<'electricity'>[] | null
  refetchElectricityServices?: () => void
  loadingElectricityServices?: boolean
  tvServices?: TVData | null
  refetchTVServices?: () => void
  loadingTVServices?: boolean
  appConfig?: AppConfig | null
  refetchAppConfig?: () => void
  loadingAppConfig?: boolean
}

const SessionContext = createContext<SessionContextType | undefined>(undefined)

export const PROFILE_QUERY_KEY = ['getUserProfile']

/** Profile query that distinguishes "no profile yet" from "could not reach the server" (the API helpers swallow errors into data:null). */
const fetchProfile = async () => {
  const res = await getUserProfile()
  const status = res?.status as number | undefined
  if (res?.error && (status === undefined || status >= 500 || status === 408 || status === 429)) {
    const msg = typeof res.error === 'string' ? res.error : (res.error as any)?.message
    const e: any = new Error(msg || 'Could not load your profile')
    e.status = status
    throw e
  }
  return res
}

export const SessionProvider = ({ children }: { children: React.ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null)
  const [initializing, setInitializing] = useState(true)
  const [introSeen, setIntroSeen] = useState(false)
  const [introKnown, setIntroKnown] = useState(false)
  const [recovery, setRecovery] = useState(false)
  const lastUserId = useRef<string | null>(null)

  const user = session?.user ?? null
  const signedIn = !!session

  // ---- session lifecycle -------------------------------------------------------------------------------------------------
  const applySession = useCallback((next: Session | null) => {
    const nextId = next?.user?.id ?? null
    // Different person (or signed out): wipe every cached byte of the previous one so nothing leaks across accounts.
    if (lastUserId.current !== nextId) {
      if (lastUserId.current !== null) queryClient.clear()
      lastUserId.current = nextId
      if (nextId === null) setRecovery(false)
    }
    setSession(next)
  }, [])

  useEffect(() => {
    let active = true
    readIntroSeen().then((seen) => { if (active) { setIntroSeen(seen); setIntroKnown(true) } })

    supabase.auth
      .getSession()
      .then(({ data }) => { if (active) applySession(data.session) })
      .catch((e) => console.warn('getSession failed', e))
      .finally(() => { if (active) setInitializing(false) })

    // NOTE: never await another supabase call inside this callback (it deadlocks the client); only set state here.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      applySession(next)
    })
    return () => { active = false; subscription.unsubscribe() }
  }, [applySession])

  // ---- data (user-scoped queries run only while signed in) -----------------------------------------------------------------
  const profileQuery = useQuery({
    queryKey: PROFILE_QUERY_KEY,
    queryFn: fetchProfile,
    enabled: signedIn,
  })
  const { data: walletBalance, isPending: loadingBalance, refetch: refetchBalance } = useGetWalletBalance(signedIn)
  const { data: latestTransactions, isPending: loadingTransactions, refetch: refetchTransactions } = useGetLatestTransactions(signedIn)
  const { data: beneficiaries, isPending: loadingBeneficiaries, refetch: refetchBeneficiaries } = useGetBeneficiaries(5, signedIn)

  // Catalogues are the same for everyone.
  const { data: dataPlans, isPending: loadingDataPlans, refetch: refetchDataPlans } = useListDataPlans()
  const { data: electricityServices, isPending: loadingElectricityServices, refetch: refetchElectricityServices } = useListElectricityServices()
  const { data: tvServices, isPending: loadingTVServices, refetch: refetchTVServices } = useListTVServices()
  const { data: appConfig, isPending: loadingAppConfig, refetch: refetchAppConfig } = useGetAppConfig()

  const profile = (profileQuery.data?.data as Tables<'profile'> | null | undefined) ?? null

  // ---- the single routing decision -----------------------------------------------------------------------------------------
  const status: AuthStatus = useMemo(() => {
    if (initializing || !introKnown) return 'loading'
    if (!session) return 'signed-out'
    if (recovery) return 'recovery'
    if (profileQuery.isPending) return 'loading'
    if (profileQuery.isError && !profile) return 'error'
    if (profile?.onboarded !== true) return 'onboarding'
    return 'ready'
  }, [initializing, introKnown, session, recovery, profileQuery.isPending, profileQuery.isError, profile])

  // ---- actions -------------------------------------------------------------------------------------------------------------
  const markIntroSeen = useCallback(async () => {
    await writeIntroSeen()
    setIntroSeen(true)
  }, [])

  const signOut = useCallback(async () => {
    try {
      await supabase.auth.signOut()
    } catch (e) {
      console.warn('signOut failed, clearing local session anyway', e)
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
    }
    applySession(null) // do not wait for the event: the guards must react immediately
  }, [applySession])

  const gated = useCallback((fn: () => unknown) => () => { if (signedIn) fn() }, [signedIn])

  const contextValue = useMemo<SessionContextType>(() => ({
    status,
    introSeen,
    markIntroSeen,
    beginRecovery: () => setRecovery(true),
    endRecovery: () => setRecovery(false),
    signOut,
    retryProfile: () => { profileQuery.refetch() },

    session,
    user,
    isLoading: status === 'loading',
    walletBalance: walletBalance?.data || null,
    refetchBalance: gated(refetchBalance),
    loadingBalance: signedIn && loadingBalance,
    latestTransactions: latestTransactions?.data || null,
    refetchTransactions: gated(refetchTransactions),
    loadingTransactions: signedIn && loadingTransactions,
    dataPlans: dataPlans?.data || null,
    refetchDataPlans: () => { refetchDataPlans() },
    loadingDataPlans,
    profile,
    refetchProfile: gated(profileQuery.refetch),
    loadingProfile: signedIn && profileQuery.isPending,
    beneficiaries: beneficiaries?.data || null,
    refetchBeneficiaries: gated(refetchBeneficiaries),
    loadingBeneficiaries: signedIn && loadingBeneficiaries,
    electricityServices: electricityServices?.data || null,
    refetchElectricityServices: () => { refetchElectricityServices() },
    loadingElectricityServices,
    tvServices: tvServices?.data || null,
    refetchTVServices: () => { refetchTVServices() },
    loadingTVServices,
    appConfig: appConfig?.data || null,
    refetchAppConfig: () => { refetchAppConfig() },
    loadingAppConfig,
  }), [
    status, introSeen, markIntroSeen, signOut, session, user, signedIn, gated, profile, profileQuery.isPending, profileQuery.refetch,
    walletBalance?.data, refetchBalance, loadingBalance,
    latestTransactions?.data, refetchTransactions, loadingTransactions,
    dataPlans?.data, refetchDataPlans, loadingDataPlans,
    beneficiaries?.data, refetchBeneficiaries, loadingBeneficiaries,
    electricityServices?.data, refetchElectricityServices, loadingElectricityServices,
    tvServices?.data, refetchTVServices, loadingTVServices,
    appConfig?.data, refetchAppConfig, loadingAppConfig,
  ])

  return <SessionContext.Provider value={contextValue}>{children}</SessionContext.Provider>
}

export const useSession = () => {
  const context = useContext(SessionContext)
  if (context === undefined) throw new Error('useSession must be used within a SessionProvider')
  return context
}

export const useAuth = () => {
  const { session, user, isLoading, status } = useSession()
  return { session, user, isLoading, status }
}
