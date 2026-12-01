import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App'
import { requestPersistence } from './db'

// Service worker: zorgt dat de app offline werkt en zichzelf bijwerkt.
registerSW({ immediate: true })
void requestPersistence()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
