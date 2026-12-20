/** The one large-title header used by every inner screen (services, Reset PIN, ...). iOS: collapses into the bar on scroll. */
export const largeTitle = (title: string, c: { background: string; foreground: string }) => ({
  headerShown: true,
  title,
  headerShadowVisible: false,
  headerBackButtonDisplayMode: 'minimal' as const,
  headerStyle: { backgroundColor: c.background },
  headerTintColor: c.foreground,
  headerTitleStyle: { color: c.foreground, fontWeight: '700' as const },
  headerLargeTitle: true,
  headerLargeTitleShadowVisible: false,
  headerLargeStyle: { backgroundColor: c.background },
  headerLargeTitleStyle: { color: c.foreground, fontSize: 38, fontWeight: '800' as const },
  animation: 'default' as const,
})
