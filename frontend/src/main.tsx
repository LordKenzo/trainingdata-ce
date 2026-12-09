import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
// Archivo variabile con asse di larghezza: testo a 100%, titoli e numeri a 125% (.font-display)
import '@fontsource-variable/archivo/wdth.css';
import './i18n';
import './index.css';
import App from './App';
import { Toaster } from './components/Toast';

// Recharts v3 emette un warning benigno al primo render prima che ResizeObserver
// misuri il container. Non impatta runtime né produzione.
if (import.meta.env.DEV) {
  const _warn = console.warn.bind(console);
  console.warn = (...args: unknown[]) => {
    if (typeof args[0] === 'string' && args[0].includes('width(-1) and height(-1)')) return;
    _warn(...args);
  };
}

const queryClient = new QueryClient();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
        <Toaster />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
