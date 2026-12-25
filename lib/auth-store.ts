import AsyncStorage from '@react-native-async-storage/async-storage'

const INTRO_SEEN_KEY = '@isubscribe_intro_seen'

export const readIntroSeen = async (): Promise<boolean> => {
  try {
    return (await AsyncStorage.getItem(INTRO_SEEN_KEY)) !== null
  } catch {
    return false
  }
}

export const writeIntroSeen = async () => {
  try {
    await AsyncStorage.setItem(INTRO_SEEN_KEY, 'true')
  } catch {
    /* non-fatal: worst case the intro shows once more */
  }
}
