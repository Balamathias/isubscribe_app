import AsyncStorage from '@react-native-async-storage/async-storage'
import { requireOptionalNativeModule } from 'expo'

/**
 * Wheel sounds. The files are synthesised by scripts/make-sounds.py. A build without the native audio module (an older
 * install) simply stays silent: sound is never allowed to break the game. The phone's silent switch is respected.
 */
const FILES = {
  tick: require('@/assets/sounds/tick.wav'),
  click: require('@/assets/sounds/click.wav'),
  whoosh: require('@/assets/sounds/whoosh.wav'),
  win: require('@/assets/sounds/win.wav'),
  bigwin: require('@/assets/sounds/bigwin.wav'),
  lose: require('@/assets/sounds/lose.wav'),
  chime: require('@/assets/sounds/chime.wav'),
}
export type SoundName = keyof typeof FILES

const KEY = 'isub:promo:sound'
const TICK_VOICES = 4      // ticks arrive faster than one player can rewind
let players: Partial<Record<string, any>> = {}
let audio: any = null
let muted = false
let tickVoice = 0

export async function loadSounds() {
  try {
    muted = (await AsyncStorage.getItem(KEY)) === 'off'
  } catch {}
  // Ask first: merely importing expo-audio on a build without its native module raises a fatal-looking error.
  if (audio || !requireOptionalNativeModule('ExpoAudio')) return muted
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    audio = require('expo-audio')
    await audio.setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' })
  } catch {
    audio = null
  }
  return muted
}

export function releaseSounds() {
  Object.values(players).forEach((p) => { try { p.remove() } catch {} })
  players = {}
}

export function setMuted(value: boolean) {
  muted = value
  AsyncStorage.setItem(KEY, value ? 'off' : 'on').catch(() => {})
}

export function play(name: SoundName) {
  if (muted || !audio) return
  try {
    const key = name === 'tick' ? `tick${(tickVoice = (tickVoice + 1) % TICK_VOICES)}` : name
    const player = players[key] ?? (players[key] = audio.createAudioPlayer(FILES[name]))
    player.seekTo(0)
    player.play()
  } catch {}
}
