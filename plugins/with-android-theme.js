const { withAndroidStyles, withAndroidColors, withAndroidColorsNight, AndroidConfig } = require('@expo/config-plugins')

/**
 * Native Android chrome (popup menus, dialogs, ripples, switches) reads the Android theme, not our JS tokens. Without this the
 * context menus used the system's white sheet with teal accents. Light/dark values mirror the app's tokens; the night variant
 * applies when the app (via Appearance.setColorScheme) or the device is dark.
 */
const LIGHT = { isub_accent: '#7c3aed', isub_floating: '#ffffff', isub_text: '#0f172a' }
const DARK = { isub_accent: '#a78bfa', isub_floating: '#1c1c26', isub_text: '#f8fafc' }

const setColors = (values) => (config) => {
  Object.entries(values).forEach(([name, value]) => {
    config.modResults = AndroidConfig.Colors.assignColorValue(config.modResults, { name, value })
  })
  return config
}

module.exports = (config) => {
  config = withAndroidColors(config, setColors(LIGHT))
  config = withAndroidColorsNight(config, setColors(DARK))
  return withAndroidStyles(config, (c) => {
    const theme = c.modResults.resources.style?.find((s) => s.$.name === 'AppTheme')
    if (!theme) return c
    const set = (name, value) => {
      theme.item = (theme.item || []).filter((i) => i.$.name !== name)
      theme.item.push({ $: { name }, _: value })
    }
    set('colorAccent', '@color/isub_accent')
    set('colorControlActivated', '@color/isub_accent')
    set('android:colorBackgroundFloating', '@color/isub_floating')
    set('android:textColorPrimary', '@color/isub_text')
    return c
  })
}
