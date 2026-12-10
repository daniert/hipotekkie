import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** Registers the service worker (offline use), offers installing the app and announces new versions. */
export const PwaPrompts = () => {
  const { needRefresh: [needRefresh, setNeedRefresh], offlineReady: [offlineReady, setOfflineReady], updateServiceWorker } = useRegisterSW();
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault(); // show our own button instead of the browser's mini-bar
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstallEvent(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (!needRefresh && !offlineReady && !installEvent) return null;

  return (
    <div role="status" className="fixed inset-x-3 bottom-20 z-40 mx-auto max-w-md rounded-xl bg-surface p-4 text-sm shadow-lg ring-1 ring-line xl:bottom-6" data-testid="pwa-prompt">
      {needRefresh ? (
        <>
          <p className="font-medium">Hay una versión nueva de Hipotekkie.</p>
          <div className="mt-2 flex gap-2">
            <button type="button" className="btn btn-primary" onClick={() => void updateServiceWorker(true)}>Actualizar</button>
            <button type="button" className="btn btn-ghost" onClick={() => setNeedRefresh(false)}>Más tarde</button>
          </div>
        </>
      ) : installEvent ? (
        <>
          <p className="font-medium">Instala Hipotekkie: se abre como una app y funciona sin conexión.</p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                void installEvent.prompt();
                void installEvent.userChoice.finally(() => setInstallEvent(null));
              }}
            >
              Instalar
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setInstallEvent(null)}>Ahora no</button>
          </div>
        </>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <p>Lista para usarse sin conexión.</p>
          <button type="button" className="btn btn-ghost" onClick={() => setOfflineReady(false)}>Cerrar</button>
        </div>
      )}
    </div>
  );
};
