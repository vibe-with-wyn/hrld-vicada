import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

declare const __APP_BUILD_ID__: string | undefined;

const isProd = Boolean((import.meta as ImportMeta & { env?: { PROD?: boolean } }).env?.PROD);
const currentBuildId = typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : 'dev';

function isPortalRoute(): boolean {
  const { pathname, hash } = window.location;
  return (
    pathname === '/portal' ||
    pathname === '/admin' ||
    hash === '#/portal' ||
    hash === '#/admin'
  );
}

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && isProd) {
  let reloading = false;

  // Reload only when an open tab on an older build receives a newer build's SW activation
  navigator.serviceWorker.addEventListener('message', (event) => {
    const data = event.data as { type?: string; buildId?: string } | undefined;
    if (
      data?.type === 'HRLD_SW_UPDATED' &&
      data.buildId &&
      data.buildId !== currentBuildId &&
      !reloading &&
      !isPortalRoute()
    ) {
      reloading = true;
      window.location.reload();
    }
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        reg.update().catch(() => {});
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            reg.update().catch(() => {});
          }
        });
      })
      .catch(() => {});
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
