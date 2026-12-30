import { useSession } from '@/components/session-context'
import { getSupportTickets } from '@/services/krona'
import { useQuery } from '@tanstack/react-query'

/** The customer's support requests, shared by the tab badge and Krona so an unread reply is easy to find. */
export function useSupportTickets() {
  const { profile } = useSession()
  const q = useQuery({
    queryKey: ['support-tickets'],
    queryFn: async () => (await getSupportTickets()).data ?? [],
    enabled: !!profile,
    staleTime: 30_000,
    refetchInterval: 60_000,
  })
  const unreadTickets = (q.data ?? []).filter((t) => t.unread)
  return { unreadTickets, unread: unreadTickets.length }
}
