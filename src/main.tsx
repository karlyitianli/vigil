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

// Dark mode is not designed yet: the layout pins light backgrounds, so the
// shadcn dark tokens (light foreground text) render unreadably on them. Until
// a dark theme is specced, Vigil stays light regardless of the OS setting.
// (Previously the document followed prefers-color-scheme, which washed out
// the active tab on dark-mode systems, extension new-tab pages included.)
document.documentElement.classList.remove('dark')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
