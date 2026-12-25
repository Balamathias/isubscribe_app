import { microservice } from './ai.ms'

export type ContactKind = 'email' | 'phone'

type Failure = { ok: false; message: string; status?: number; retryAfter?: number }

const failure = (e: any): Failure => ({
  ok: false,
  message: e?.response?.data?.message || e?.response?.data?.error?.detail || 'Something went wrong. Please try again.',
  status: e?.response?.status,
  retryAfter: Number(e?.response?.headers?.['retry-after']) || undefined,
})

/** Sends a one-time code to the NEW email / phone. The transaction PIN proves it is really the account owner. */
export const requestContactChange = async (kind: ContactKind, value: string, pin: string): Promise<{ ok: true; sentTo: string } | Failure> => {
  try {
    const { data } = await microservice.post('/mobile/profile/contact/request/', { kind, value, pin })
    return { ok: true, sentTo: data?.data?.sent_to ?? '' }
  } catch (e) { return failure(e) }
}

/** Verifies the code; the server applies the change. */
export const confirmContactChange = async (kind: ContactKind, value: string, code: string): Promise<{ ok: true } | Failure> => {
  try {
    await microservice.post('/mobile/profile/contact/confirm/', { kind, value, code })
    return { ok: true }
  } catch (e) { return failure(e) }
}
