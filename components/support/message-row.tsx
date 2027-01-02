import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import React, { useMemo, useRef } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'

export const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏']
const TRIGGER = 48, MAX = 72

/** One message with its gestures: swipe it to the right to reply, tap or hold it to react. */
export function MessageRow({ mine, open, onToggle, mineReaction, theirReaction, onReply, onReact, muted, fill, text, children }: {
  mine: boolean; open: boolean; onToggle: () => void; mineReaction?: string; theirReaction?: string
  onReply?: () => void; onReact: (emoji: string) => void; muted: string; fill: string; text: string; children: React.ReactNode
}) {
  const x = useSharedValue(0)
  const armed = useRef(false)
  const reply = useRef(onReply)
  reply.current = onReply
  const pan = useMemo(() => Gesture.Pan().runOnJS(true).enabled(!!onReply).activeOffsetX(14).failOffsetY([-10, 10])
    .onUpdate((e) => {
      x.value = Math.max(0, Math.min(MAX, e.translationX))
      const past = x.value >= TRIGGER
      if (past && !armed.current) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
      armed.current = past
    })
    .onEnd(() => { if (armed.current) reply.current?.() })
    .onFinalize(() => { armed.current = false; x.value = withSpring(0, { damping: 20, stiffness: 220 }) }),
  [!!onReply]) // eslint-disable-line react-hooks/exhaustive-deps
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }))
  const hint = useAnimatedStyle(() => ({ opacity: Math.min(1, x.value / TRIGGER) }))

  return (
    <GestureDetector gesture={pan}>
      <View style={{ gap: 4, alignItems: mine ? 'flex-end' : 'flex-start' }}>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 4, top: 10 }, hint]}><Ionicons name="arrow-undo" size={18} color={muted} /></Animated.View>
        <Animated.View style={[{ maxWidth: '84%' }, slide]}>
          <Pressable onPress={onToggle} onLongPress={onToggle} accessibilityHint="Opens reactions and reply"
            accessibilityActions={onReply ? [{ name: 'reply', label: 'Reply' }] : undefined} onAccessibilityAction={() => onReply?.()}>
            {children}
          </Pressable>
        </Animated.View>
        {open && (
          <View accessibilityRole="toolbar" style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: fill, borderRadius: 999, padding: 4 }}>
            {REACTIONS.map((r) => (
              <Pressable key={r} onPress={() => onReact(r === mineReaction ? '' : r)} accessibilityRole="button" accessibilityLabel={`React ${r}`}
                style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: r === mineReaction ? muted + '33' : 'transparent' }}>
                <Text style={{ fontSize: 20 }}>{r}</Text>
              </Pressable>
            ))}
            {onReply && <Pressable onPress={() => { onToggle(); onReply() }} accessibilityRole="button" accessibilityLabel="Reply" style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="arrow-undo" size={18} color={text} /></Pressable>}
          </View>
        )}
        {(!!mineReaction || !!theirReaction) && (
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {!!mineReaction && <Pressable onPress={() => onReact('')} accessibilityRole="button" accessibilityLabel={`Remove your reaction ${mineReaction}`} style={{ backgroundColor: fill, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}><Text style={{ fontSize: 14 }}>{mineReaction}</Text></Pressable>}
            {!!theirReaction && <View style={{ backgroundColor: fill, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}><Text style={{ fontSize: 14 }}>{theirReaction}</Text></View>}
          </View>
        )}
      </View>
    </GestureDetector>
  )
}
