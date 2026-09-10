import React from 'react'
import ReactDOM from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './context/AuthContext'
import { UIProvider } from './context/UIContext'
import { ConsentProvider } from './context/ConsentContext'
import { ConsentBanner } from './components/consent'
import FloatingCookieButton from './components/consent/FloatingCookieButton'
import LegalAcceptanceGate from './components/legal/LegalAcceptanceGate'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
})

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ConsentProvider>
          <AuthProvider>
            <UIProvider>
              <App />
              <LegalAcceptanceGate />
              <ConsentBanner />
              <FloatingCookieButton />
            </UIProvider>
          </AuthProvider>
        </ConsentProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
)
