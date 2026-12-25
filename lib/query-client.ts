import { QueryClient } from '@tanstack/react-query'

/** Shared so the auth layer can wipe every cached byte of the previous user on sign-out / account switch. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10 * 1000,
      gcTime: 5 * 60 * 1000,
      refetchOnReconnect: true,
      // Never hammer the server on a definitive client error (401/403/404/422); do retry flaky networks and 5xx.
      retry: (failureCount, error: any) => {
        const status = error?.response?.status ?? error?.status
        if (status && status >= 400 && status < 500) return false
        return failureCount < 2
      },
    },
  },
})
