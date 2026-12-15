import "@/lib/logger";
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import { ErrorBoundary } from "@/components/ErrorBoundary"
import { TRPCProvider } from "@/providers/trpc"
import App from './App.tsx'
import { toast } from "sonner"
import { registerSW } from "virtual:pwa-register"

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    toast("新版本已准备好", {
      description: "刷新后即可使用最新功能。",
      duration: Infinity,
      action: { label: "刷新", onClick: () => { void updateSW(true); } },
    });
  },
  onOfflineReady() {
    toast.success("离线页面已准备好", { description: "断网时会显示离线提示页。" });
  },
});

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
