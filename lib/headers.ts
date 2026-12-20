/** Base options for inner screens: native bar with a minimal back chevron, solid page colour, no shadow. The big title and the
 *  small title that fades in live in <CollapsingScroll>. */
export const innerScreen = (title: string, c: { background: string; foreground: string }) => ({
  headerShown: true,
  title,
  headerShadowVisible: false,
  headerBackButtonDisplayMode: 'minimal' as const,
  headerStyle: { backgroundColor: c.background },
  headerTintColor: c.foreground,
  contentStyle: { backgroundColor: c.background },
  animation: 'default' as const,
})
