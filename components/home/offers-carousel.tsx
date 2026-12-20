import { SectionHeader } from '@/components/home/section-header'
import { GlassButton } from '@/components/ui/glass-button'
import { useCountdown } from '@/hooks/useCountdown'
import { useTokens } from '@/hooks/useTokens'
import { nativeRouteFor, openOfferLink } from '@/lib/promo/link'
import { Floater, LiveDot } from '@/components/promo/floater'
import { promoColors } from '@/lib/promo/palette'
import type { ActivePromo, PromoBanner } from '@/services/api'
import { useActivePromo, useGenerateWebAuthLink, useListPromoBanners } from '@/services/api-hooks'
import { router } from 'expo-router'
import React, { useEffect, useMemo, useState } from 'react'
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import Carousel from 'react-native-reanimated-carousel'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'

const HEIGHT = 156
const RADIUS = 26

type Slide =
  | { kind: 'promo'; key: string; promo: ActivePromo; live: boolean }
  | { kind: 'banner'; key: string; banner: PromoBanner }

function Pill({ children }: { children: React.ReactNode }) {
  return <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>{children}</View>
}

function PromoSlide({ promo, live, width }: { promo: ActivePromo; live: boolean; width: number }) {
  const c = promoColors(promo.theme, promo.kind)
  const left = useCountdown(live ? null : promo.starts_at)
  const open = () => { if (live) router.push('/promo' as any) }
  return (
    <Pressable onPress={open} disabled={!live} accessibilityRole={live ? 'button' : 'text'} accessibilityLabel={`${promo.name}. ${promo.headline ?? ''}`}
      style={{ width, height: HEIGHT, borderRadius: RADIUS, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: c.bg, padding: 18, justifyContent: 'space-between' }}>
      {promo.banner_image_url ? <Image source={{ uri: promo.banner_image_url }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
      {promo.banner_image_url ? <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.38)' }} /> : null}
      <Floater emoji={c.emoji} right={20} top={14} size={44} delay={0} />
      <Floater emoji={c.emoji} right={74} top={70} size={24} delay={600} />
      <Floater emoji={c.emoji} right={26} top={92} size={20} delay={1200} />

      <View style={{ gap: 6 }}>
        <Pill>
          {live ? <LiveDot color={c.accent} /> : null}
          <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700', letterSpacing: 0.6 }}>{live ? 'LIVE NOW' : left ? `STARTS IN ${left.toUpperCase()}` : 'COMING SOON'}</Text>
        </Pill>
        <Text numberOfLines={2} style={{ color: c.fg, fontSize: 21, fontWeight: '700', letterSpacing: -0.4, maxWidth: '70%' }}>{promo.headline || promo.name}</Text>
        {!!promo.subtitle && <Text numberOfLines={2} style={{ color: 'rgba(255,255,255,0.86)', fontSize: 13.5, maxWidth: '66%' }}>{promo.subtitle}</Text>}
      </View>
      {live && <GlassButton label={promo.cta_label || 'Claim now'} iconRight="arrow-forward" height={38} onPress={open} tint="rgba(0,0,0,0.30)" />}
    </Pressable>
  )
}

function BannerSlide({ banner, width, onOpen }: { banner: PromoBanner; width: number; onOpen: (b: PromoBanner) => void }) {
  const can = !!banner.cta_link
  return (
    <Pressable onPress={() => onOpen(banner)} disabled={!can} accessibilityRole={can ? 'button' : 'text'} accessibilityLabel={`${banner.title}. ${banner.description ?? ''}`}
      style={{ width, height: HEIGHT, borderRadius: RADIUS, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: '#1f2937', padding: 18, justifyContent: 'flex-end' }}>
      <Image source={{ uri: banner.image_url }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.42)' }} />
      <View style={{ gap: 4 }}>
        <Text numberOfLines={1} style={{ color: '#fff', fontSize: 20, fontWeight: '700', letterSpacing: -0.3 }}>{banner.title}</Text>
        {!!banner.description && <Text numberOfLines={2} style={{ color: 'rgba(255,255,255,0.88)', fontSize: 13.5 }}>{banner.description}</Text>}
      </View>
      {can && <View style={{ marginTop: 10, alignSelf: 'flex-start' }}><GlassButton label="Learn more" iconRight="arrow-forward" height={34} onPress={() => onOpen(banner)} /></View>}
    </Pressable>
  )
}

function Dots({ count, active }: { count: number; active: number }) {
  const t = useTokens()
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 12 }}>
      {Array.from({ length: count }).map((_, i) => <Dot key={i} on={i === active} color={t.primary} idle={t.fillStrong} />)}
    </View>
  )
}
function Dot({ on, color, idle }: { on: boolean; color: string; idle: string }) {
  const w = useSharedValue(on ? 18 : 6)
  useEffect(() => { w.value = withTiming(on ? 18 : 6, { duration: 220 }) }, [on, w])
  const style = useAnimatedStyle(() => ({ width: w.value }))
  return <Animated.View style={[{ height: 6, borderRadius: 3, backgroundColor: on ? color : idle }, style]} />
}

/**
 * Offers on Home, entirely from the backend: the live (or next) promo from the admin's promo manager, plus the admin's
 * banners. Nothing here names a campaign: colours and copy come from the promo, and links resolve natively when the app
 * has that screen. Renders nothing when there is nothing to show.
 */
export default function OffersCarousel() {
  const { width: screen } = useWindowDimensions()
  const width = screen - 40
  const { data: promos } = useActivePromo()
  const { data: bannersRes } = useListPromoBanners()
  const { mutateAsync: generateWebAuthLink } = useGenerateWebAuthLink()
  const [active, setActive] = useState(0)

  const slides = useMemo<Slide[]>(() => {
    const out: Slide[] = []
    if (promos?.active) out.push({ kind: 'promo', key: `p-${promos.active.slug}`, promo: promos.active, live: true })
    else if (promos?.upcoming) out.push({ kind: 'promo', key: `u-${promos.upcoming.slug}`, promo: promos.upcoming, live: false })
    const hasPromo = out.length > 0
    const banners = ([...(bannersRes?.data || [])] as PromoBanner[])
      .filter((b) => b.is_active !== false)
      // a banner that only points at the promo page duplicates the promo slide
      .filter((b) => !(hasPromo && nativeRouteFor(b.cta_link) === '/promo'))
      .sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0))
    for (const b of banners) out.push({ kind: 'banner', key: `b-${b.id}`, banner: b })
    return out
  }, [promos, bannersRes])

  if (!slides.length) return null

  const open = (b: PromoBanner) => openOfferLink(b.cta_link, async (url) => (await generateWebAuthLink(url))?.data?.url)

  return (
    <View>
      <SectionHeader title="Offers" icon="gift-outline" />
      <Carousel
        loop={slides.length > 1}
        width={width}
        height={HEIGHT}
        autoPlay={slides.length > 1}
        autoPlayInterval={6000}
        scrollAnimationDuration={700}
        data={slides}
        onSnapToItem={setActive}
        style={{ alignSelf: 'center', borderRadius: RADIUS }}
        // keep vertical page scrolling smooth while swiping the banner
        // @ts-ignore
        panGestureHandlerProps={{ activeOffsetX: [-10, 10], failOffsetY: [-8, 8] }}
        renderItem={({ item }: { item: Slide }) => item.kind === 'promo'
          ? <PromoSlide promo={item.promo} live={item.live} width={width} />
          : <BannerSlide banner={item.banner} width={width} onOpen={open} />}
      />
      {slides.length > 1 && <Dots count={slides.length} active={active % slides.length} />}
    </View>
  )
}
