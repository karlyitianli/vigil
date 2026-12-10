import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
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
