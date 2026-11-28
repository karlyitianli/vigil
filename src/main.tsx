import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// shadcn dark mode is class-based. A manual choice (header toggle, stored in
// localStorage) wins; otherwise follow the OS setting, live.
const scheme = window.matchMedia('(prefers-color-scheme: dark)')
const storedTheme = () => localStorage.getItem('vigil:theme')
const applyScheme = () => {
  const stored = storedTheme()
  const dark = stored ? stored === 'dark' : scheme.matches
  document.documentElement.classList.toggle('dark', dark)
}
applyScheme()
scheme.addEventListener('change', applyScheme)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
