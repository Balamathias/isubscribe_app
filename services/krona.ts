import { microservice } from '@/services/ai.ms'

export interface KronaAction { type: 'action'; kind: 'airtime' | 'data' | 'open_page'; title: string; subtitle: string; cta: string; href: string }
export interface KronaReply { conversation_id: string; reply: string; fallback: boolean; ticket: TicketRef | null; actions?: KronaAction[] }
export interface KronaMsg { role: 'user' | 'assistant'; content: string; created_at?: string; ticket?: TicketRef | null; actions?: KronaAction[] }
export interface TicketRef { number: number; id: string; whatsapp_url?: string | null }
export interface KronaConversationRow { id: string; title: string; updated_at?: string }

type Result<T> = { data: T | null; error?: { message: string }; status?: number }

const fail = (e: any): Result<any> => {
  const message = e?.response?.data?.error?.detail || e?.response?.data?.message || (e?.code === 'ECONNABORTED' ? 'Krona took too long to answer.' : e?.message) || 'Something went wrong'
  return { data: null, error: { message }, status: e?.response?.status }
}

export const sendKronaMessage = async (text: string, conversationId?: string | null): Promise<Result<KronaReply>> => {
  try {
    const { data } = await microservice.post('/mobile/krona/message/', { text, conversation_id: conversationId || undefined }, { timeout: 60_000 })
    return data
  } catch (e) { return fail(e) }
}

export const getKronaConversations = async (): Promise<Result<KronaConversationRow[]>> => {
  try { return (await microservice.get('/mobile/krona/conversations/')).data } catch (e) { return fail(e) }
}

/** Ids arrive from route params, which a crafted link can control: accept only UUID-shaped values and encode them into the path. */
const ID = /^[0-9a-f-]{8,64}$/i
const pathId = (id: string): string | null => (ID.test(id) ? encodeURIComponent(id) : null)
const badId = (): Result<any> => ({ data: null, error: { message: 'That link is not valid.' }, status: 400 })

export const getKronaConversation = async (id: string): Promise<Result<{ id: string; messages: KronaMsg[] }>> => {
  const pid = pathId(id); if (!pid) return badId()
  try { return (await microservice.get(`/mobile/krona/conversations/${pid}/`)).data } catch (e) { return fail(e) }
}

/**
 * Krona's cards carry WEB paths (the server builds them from validated values). Map them onto this app's routes.
 * Unknown destinations return null so the card is simply not tappable rather than opening a wrong screen.
 */
export const toAppHref = (href: string): string | null => {
  const [path, query = ''] = href.split('?')
  const suffix = query ? `?${query}` : ''
  const map: Record<string, string> = {
    '/dashboard/airtime': '/services/airtime',
    '/dashboard/data': '/services/data',
    '/dashboard/electricity': '/services/electricity',
    '/dashboard/tv-cable': '/services/tv-cable',
    '/dashboard/education': '/services/education',
    '/dashboard/transactions': '/(tabs)/history',
    '/dashboard/settings': '/(tabs)/settings',
    '/dashboard': '/(tabs)',
    '/dashboard/share': '/(tabs)/settings',
    '/dashboard/promo': '/promo',
  }
  const target = map[path]
  return target ? `${target}${suffix}` : null
}


// ---- support requests (a person on the team replies here) -------------------------------------------------------------
export interface SupportMessage { id: string; from: 'you' | 'support' | 'krona' | 'system'; body: string; created_at: string }
export interface SupportTicket { id: string; number: number; subject: string; status: 'open' | 'pending' | 'waiting_customer' | 'resolved' | 'closed' | string; unread?: boolean; whatsapp_url?: string | null; messages: SupportMessage[] }

/** "Talk to a person". One request per conversation while it is open: the server adds to it instead of opening another. */
export const createSupportTicket = async (body: { subject: string; message: string; conversation_id?: string | null }): Promise<Result<TicketRef>> => {
  try { return (await microservice.post('/mobile/support/tickets/', { ...body, conversation_id: body.conversation_id || undefined })).data } catch (e) { return fail(e) }
}

export const getSupportTickets = async (): Promise<Result<Omit<SupportTicket, 'messages'>[]>> => {
  try { return (await microservice.get('/mobile/support/tickets/')).data } catch (e) { return fail(e) }
}

export const getSupportTicket = async (id: string): Promise<Result<SupportTicket>> => {
  const pid = pathId(id); if (!pid) return badId()
  try { return (await microservice.get(`/mobile/support/tickets/${pid}/`)).data } catch (e) { return fail(e) }
}

export const replySupportTicket = async (id: string, body: string): Promise<Result<SupportTicket>> => {
  const pid = pathId(id); if (!pid) return badId()
  try { return (await microservice.post(`/mobile/support/tickets/${pid}/reply/`, { body })).data } catch (e) { return fail(e) }
}
