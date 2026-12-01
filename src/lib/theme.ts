// Licht / donker / automatisch (volgt de iPhone-instelling).
export type ThemePref = 'licht' | 'donker' | 'auto'

const KEY = 'gymlog.theme'

export function resolveTheme(pref: ThemePref): 'light' | 'dark' {
  if (pref === 'auto') return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  return pref === 'donker' ? 'dark' : 'light'
}

export function applyTheme(pref: ThemePref) {
  const t = resolveTheme(pref)
  document.documentElement.dataset.theme = t
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#161a2e' : '#f2f3f8')
  try {
    localStorage.setItem(KEY, pref)
  } catch {
    /* negeren */
  }
}

/** Kleuren uit de CSS-variabelen (voor grafieken). */
export function cssColor(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim()
}
