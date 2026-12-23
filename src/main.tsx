import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// IBM Plex Sans is bundled locally (fontsource) instead of the Google Fonts CDN:
// MV3 extension pages can't fetch remote stylesheets, so a CDN font silently
// fell back to system-ui on the new-tab page. Bundled files render in both the
// web app and the extension, offline included.
// Latin subsets only: the full files also emit cyrillic, greek, and
// vietnamese subsets (36 font files) that unicode-range keeps browsers
// from downloading anyway. Latin-only cuts deploy size; glyphs outside
// the latin subset, CJK included, already fell back to system fonts.
import '@fontsource/ibm-plex-sans/latin-400.css'
import '@fontsource/ibm-plex-sans/latin-500.css'
import '@fontsource/ibm-plex-sans/latin-600.css'
import './index.css'
import App from './App.tsx'

// Dark is the default for new visitors; clicking the nav candle flips
// to the warm light theme and the choice persists in localStorage
// under vigil.theme.v1. No OS preference detection, so the rendered
// theme never depends on the system setting, extension new-tab pages
// included. The inline script in index.html sets the class before
// first paint; this is the same read as a fallback.
try {
  if (window.localStorage.getItem('vigil.theme.v1') !== 'light') {
    document.documentElement.classList.add('dark')
  }
} catch {
  document.documentElement.classList.add('dark')
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
