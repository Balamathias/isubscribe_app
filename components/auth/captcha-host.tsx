import { useCallback, useEffect, useRef, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { WebView } from 'react-native-webview'

import { useThemedColors } from '@/hooks/useThemedColors'
import { CAPTCHA_SITE_KEY, registerCaptchaHost } from '@/lib/captcha'

// Must be one of the hostnames allowed on the Turnstile widget.
const BASE_URL = 'https://www.isubscribe.ng'

const page = (siteKey: string) => `<!doctype html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1">
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=go" async defer></script>
</head><body style="margin:0;background:transparent;display:flex;justify-content:center">
<div id="c"></div><script>
function send(m){window.ReactNativeWebView.postMessage(JSON.stringify(m))}
function go(){turnstile.render('#c',{sitekey:${JSON.stringify(siteKey)},appearance:'interaction-only',
callback:function(t){send({token:t})},'error-callback':function(){send({failed:true})},
'before-interactive-callback':function(){send({interactive:true})}})}
</script></body></html>`

export function CaptchaHost() {
  const { colors } = useThemedColors()
  const [run, setRun] = useState(0)
  const [interactive, setInteractive] = useState(false)
  const pending = useRef<{ resolve: (token?: string) => void, timer: ReturnType<typeof setTimeout> } | null>(null)
  const count = useRef(0)

  const finish = useCallback((token?: string) => {
    const p = pending.current
    pending.current = null
    setRun(0)
    setInteractive(false)
    if (p) { clearTimeout(p.timer); p.resolve(token) }
  }, [])

  useEffect(() => registerCaptchaHost(() => new Promise<string | undefined>((resolve) => {
    finish()
    pending.current = { resolve, timer: setTimeout(() => finish(), 30000) }
    setRun(++count.current)
  })), [finish])

  if (!CAPTCHA_SITE_KEY || !run) return null

  // Kept off screen unless Cloudflare asks the person to tick the box.
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: interactive ? 48 : -1000 }}>
      <View style={{ backgroundColor: colors.card, borderRadius: 20, padding: 16 }}>
        <Text style={{ color: colors.foreground, fontWeight: '600', marginBottom: 10 }}>Confirm you are human</Text>
        <View style={{ height: 80 }}>
          <WebView
            key={run}
            source={{ html: page(CAPTCHA_SITE_KEY), baseUrl: BASE_URL }}
            originWhitelist={['*']}
            domStorageEnabled
            javaScriptEnabled
            style={{ backgroundColor: 'transparent' }}
            onError={() => finish()}
            onMessage={(e) => {
              try {
                const m = JSON.parse(e.nativeEvent.data)
                if (m.token) finish(m.token)
                else if (m.failed) finish()
                else if (m.interactive) setInteractive(true)
              } catch { finish() }
            }}
          />
        </View>
        <Pressable accessibilityRole="button" onPress={() => finish()} style={{ alignSelf: 'center', paddingTop: 10 }}>
          <Text style={{ color: colors.foreground, opacity: 0.6 }}>Cancel</Text>
        </Pressable>
      </View>
    </View>
  )
}
