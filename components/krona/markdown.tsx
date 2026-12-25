import { Linking, Text, View } from 'react-native'
import React from 'react'

type Colors = { text: string; muted: string; link: string }

/** Inline: **bold**, *italic*, `code`, [label](url). Nothing else, on purpose. */
const renderInline = (line: string, c: Colors, keyBase: string): React.ReactNode[] => {
  const out: React.ReactNode[] = []
  const re = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`|\[[^\]]+\]\((?:https?:\/\/|mailto:)[^)\s]+\))/g
  let last = 0
  let i = 0
  for (const m of line.matchAll(re)) {
    if (m.index! > last) out.push(line.slice(last, m.index))
    const t = m[0]
    const key = `${keyBase}-${i++}`
    if (t.startsWith('**')) out.push(<Text key={key} style={{ fontWeight: '700' }}>{t.slice(2, -2)}</Text>)
    else if (t.startsWith('`')) out.push(<Text key={key} style={{ fontFamily: 'Menlo', fontSize: 14 }}>{t.slice(1, -1)}</Text>)
    else if (t.startsWith('[')) {
      const mm = /\[([^\]]+)\]\(([^)]+)\)/.exec(t)!
      out.push(<Text key={key} style={{ color: c.link, fontWeight: '600' }} onPress={() => Linking.openURL(mm[2]).catch(() => {})}>{mm[1]}</Text>)
    } else out.push(<Text key={key} style={{ fontStyle: 'italic' }}>{t.slice(1, -1)}</Text>)
    last = m.index! + t.length
  }
  if (last < line.length) out.push(line.slice(last))
  return out
}

export function Markdown({ text, color, muted, link }: { text: string; color: string; muted: string; link: string }) {
  const c = { text: color, muted, link }
  const blocks = text.replace(/\r/g, '').split(/\n{2,}/)
  return (
    <View style={{ gap: 10 }}>
      {blocks.map((block, bi) => {
        const lines = block.split('\n').filter((l) => l.trim().length)
        const isList = lines.length > 0 && lines.every((l) => /^\s*([-*•]|\d+[.)])\s+/.test(l))
        if (isList) {
          return (
            <View key={bi} style={{ gap: 6 }}>
              {lines.map((l, li) => {
                const m = /^\s*([-*•]|\d+[.)])\s+(.*)$/.exec(l)!
                const bullet = /\d/.test(m[1]) ? m[1] : '•'
                return (
                  <View key={li} style={{ flexDirection: 'row', gap: 8 }}>
                    <Text style={{ color: c.muted, fontSize: 16, lineHeight: 23, minWidth: 16 }}>{bullet}</Text>
                    <Text selectable style={{ color: c.text, fontSize: 16, lineHeight: 23, flex: 1 }}>{renderInline(m[2], c, `${bi}-${li}`)}</Text>
                  </View>
                )
              })}
            </View>
          )
        }
        const heading = /^#{1,3}\s+(.*)$/.exec(lines[0] ?? '')
        if (heading && lines.length === 1) {
          return <Text key={bi} selectable style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>{renderInline(heading[1], c, `${bi}`)}</Text>
        }
        return (
          <Text key={bi} selectable style={{ color: c.text, fontSize: 16, lineHeight: 23 }}>
            {lines.map((l, li) => <React.Fragment key={li}>{li > 0 ? '\n' : ''}{renderInline(l, c, `${bi}-${li}`)}</React.Fragment>)}
          </Text>
        )
      })}
    </View>
  )
}
