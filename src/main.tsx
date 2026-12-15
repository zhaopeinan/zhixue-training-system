import "@/lib/logger";
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import { ErrorBoundary } from "@/components/ErrorBoundary"
import { TRPCProvider } from "@/providers/trpc"
import App from './App.tsx'
import { registerSW } from "virtual:pwa-register"

registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <TRPCProvider>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </TRPCProvider>
    </BrowserRouter>
  </StrictMode>,
)
