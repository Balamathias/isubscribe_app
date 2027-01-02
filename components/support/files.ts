import * as DocumentPicker from 'expo-document-picker'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'

/** A file waiting to be sent. The server takes three per message and 4 MB in all, so pictures are shrunk here. */
export interface LocalFile { uri: string; name: string; type: string; size?: number }
export const MAX_FILES = 3
export const FILE_ONLY_TEXT = '📎 Attachment'
const SIDE = 1600

export async function pickPictures(room: number): Promise<LocalFile[]> {
  // The system photo picker hands over only what was chosen, so no photo-library permission is asked for.
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: room > 1, selectionLimit: room, quality: 1 })
  if (picked.canceled) return []
  return Promise.all(picked.assets.slice(0, room).map(async (a, i) => {
    const context = ImageManipulator.manipulate(a.uri)
    if (Math.max(a.width, a.height) > SIDE) context.resize(a.width >= a.height ? { width: SIDE } : { height: SIDE })
    const saved = await (await context.renderAsync()).saveAsync({ compress: 0.7, format: SaveFormat.JPEG })
    const stem = (a.fileName || `screenshot-${i + 1}`).replace(/\.\w+$/, '')
    return { uri: saved.uri, name: `${stem}.jpg`, type: 'image/jpeg' }
  }))
}

export async function pickPdf(): Promise<LocalFile[]> {
  const picked = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true })
  if (picked.canceled) return []
  const a = picked.assets[0]
  if ((a.size || 0) > 4 * 1024 * 1024) throw new Error('That file is too big. Keep it under 4 MB.')
  return [{ uri: a.uri, name: a.name, type: 'application/pdf', size: a.size }]
}
