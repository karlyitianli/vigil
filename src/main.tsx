import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// IBM Plex Sans is bundled locally (fontsource) instead of the Google Fonts CDN:
// MV3 extension pages can't fetch remote stylesheets, so a CDN font silently
// fell back to system-ui on the new-tab page. Bundled files render in both the
// web app and the extension, offline included.
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import './index.css'
import App from './App.tsx'

// Dark is the app's default aesthetic (the Dec 10 Figma frame); a light
// theme and toggle come later. Pin the class rather than following
// prefers-color-scheme so the rendered theme never depends on the OS
// setting, extension new-tab pages included.
document.documentElement.classList.add('dark')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
