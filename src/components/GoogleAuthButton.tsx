import { useEffect, useRef } from 'react';

const GOOGLE_SCRIPT = 'https://accounts.google.com/gsi/client';

interface GoogleCredential {
  credential?: string;
}

interface GoogleIdentity {
  accounts: {
    id: {
      initialize(options: { client_id: string; callback: (response: GoogleCredential) => void }): void;
      renderButton(element: HTMLElement, options: { theme: 'outline'; size: 'large'; text: 'continue_with'; shape: 'rectangular'; width: number }): void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentity;
  }
}

export function GoogleAuthButton({
  onCredential,
  onError,
  disabled,
}: {
  onCredential: (credential: string) => void | Promise<void>;
  onError: (message: string) => void;
  disabled: boolean;
}) {
  const button = useRef<HTMLDivElement>(null);
  const credentialHandler = useRef(onCredential);
  const errorHandler = useRef(onError);

  useEffect(() => {
    credentialHandler.current = onCredential;
    errorHandler.current = onError;
  }, [onCredential, onError]);

  useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
    if (!clientId) {
      errorHandler.current('Google sign-in is not configured for this site.');
      return;
    }

    let active = true;
    const render = () => {
      if (!active || !window.google || !button.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => {
          if (response.credential) void credentialHandler.current(response.credential);
          else errorHandler.current('Google did not return a sign-in credential. Please try again.');
        },
      });
      window.google.accounts.id.renderButton(button.current, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        width: Math.min(320, Math.max(180, Math.floor(button.current.clientWidth))),
      });
    };
    const fail = () => errorHandler.current('Google sign-in could not load. Check your connection and try again.');
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GOOGLE_SCRIPT}"]`);
    if (window.google) {
      render();
    } else if (existing) {
      existing.addEventListener('load', render);
      existing.addEventListener('error', fail);
    } else {
      const script = document.createElement('script');
      script.src = GOOGLE_SCRIPT;
      script.async = true;
      script.defer = true;
      script.addEventListener('load', render);
      script.addEventListener('error', fail);
      document.head.append(script);
    }
    return () => {
      active = false;
      existing?.removeEventListener('load', render);
      existing?.removeEventListener('error', fail);
    };
  }, []);

  return <div ref={button} aria-disabled={disabled} className={disabled ? 'pointer-events-none opacity-60' : ''} />;
}
