import { Linking } from 'react-native'
import Toast from 'react-native-toast-message'

/** The https form opens the WhatsApp app when installed and a browser page when not (the whatsapp:// scheme just fails). */
export const SUPPORT_WHATSAPP = 'https://wa.me/2347049597498'

export const whatsappLink = (message: string) => `${SUPPORT_WHATSAPP}?text=${encodeURIComponent(message)}`

/** Opens a wa.me link from the server. Anything that is not wa.me is ignored: a response can never send the user elsewhere. */
export async function openWhatsApp(url?: string | null) {
  if (!url || !url.startsWith('https://wa.me/')) return
  try {
    await Linking.openURL(url)
  } catch {
    Toast.show({ type: 'error', text1: "Couldn't open WhatsApp", text2: 'Your request is saved. We will reply to it here too.' })
  }
}
