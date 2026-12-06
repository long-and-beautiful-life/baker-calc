import '@fontsource-variable/nunito'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import { router } from './app/router'
import { requestPersistentStorage } from './db/persistence'
import './styles/tokens.css'
import './styles/base.css'

// Просим браузер не очищать IndexedDB. Chrome решает молча (установленным PWA — да),
// Firefox покажет запрос. Повторный вызов безопасен.
void requestPersistentStorage()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
