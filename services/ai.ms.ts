import { supabase } from '@/lib/supabase';
import axios from 'axios';

// Our own domain: Airtel Nigeria does not answer *.vercel.app.
const API_URL = 'https://api.isubscribe.ng/api/v1';
// const API_URL = 'https://c97f929eb901.ngrok-free.app/api/v1';



const client = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

client.interceptors.request.use(
  async (config) => {

    const token = (await supabase.auth.getSession()).data?.session?.access_token || null;

    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

let refreshing: Promise<string | null> | null = null

/** One shared refresh for any number of simultaneous 401s. */
const refreshAccessToken = (): Promise<string | null> => {
  if (!refreshing) {
    refreshing = supabase.auth
      .refreshSession()
      .then(({ data, error }) => (error ? null : data.session?.access_token ?? null))
      .catch(() => null)
      .finally(() => { refreshing = null })
  }
  return refreshing
}

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config
    if (error.response?.status === 401 && original && !original._retry) {
      original._retry = true
      const token = await refreshAccessToken()
      if (token) {
        original.headers['Authorization'] = `Bearer ${token}`
        return client(original)
      }
      // The refresh token is dead: end the session cleanly; the route guards send the user to sign-in.
      await supabase.auth.signOut().catch(() => {})
    }
    return Promise.reject(error)
  }
)

client.defaults.xsrfHeaderName = 'x-csrftoken';
client.defaults.xsrfCookieName = 'csrftoken';
client.defaults.withCredentials = true;

export { client as microservice };
