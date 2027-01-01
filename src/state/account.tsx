import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { loadCloud } from '../cloud/index.ts';
import type { Cloud, CloudUser } from '../cloud/types.ts';
import { adoptPlace, getPlace, subscribePlace } from '../lib/place.ts';
import { adoptHighlights, getHighlights, subscribeHighlights } from '../lib/highlights.ts';
import { adoptPlans, getPlans, subscribePlans } from '../lib/planProgress.ts';
import { adoptPrefs, getPrefs, subscribePrefs } from '../lib/prefs.ts';
import { startSync } from '../lib/syncRunner.ts';
import { adoptSavedAnswers, listSavedAnswers } from '../lib/myBooks.ts';
import { call } from '../lib/http.ts';

interface Account {
  /** False when this site has no accounts: the app still works, just without sign-in. */
  available: boolean;
  /** We know whether accounts exist here and whether someone is signed in. */
  ready: boolean;
  cloud: Cloud | null;
  user: CloudUser | null;
}

const AccountContext = createContext<Account>({ available: false, ready: false, cloud: null, user: null });
export const useAccount = () => useContext(AccountContext);

export function AccountProvider({ children }: { children: ReactNode }) {
  const [cloud, setCloud] = useState<Cloud | null>(null);
  const [user, setUser] = useState<CloudUser | null>(null);
  const [ready, setReady] = useState(false);

  // Ask the server about accounts after the first screen is up, so the app opens at once.
  useEffect(() => {
    let cancelled = false;
    loadCloud().then(
      (c) => {
        if (cancelled) return;
        setCloud(c);
        if (!c) setReady(true); // no accounts on this site
      },
      () => !cancelled && setReady(true),
    );
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!cloud) return;
    return cloud.onUser((u) => {
      setUser(u);
      setReady(true);
    });
  }, [cloud]);

  // While signed in, keep this device and the account in step.
  const uid = user?.uid;
  useEffect(() => {
    if (!cloud || !uid) return;
    return startSync(cloud, uid, {
      getPlace,
      adoptPlace,
      subscribePlace,
      getPrefs,
      adoptPrefs,
      subscribePrefs,
      getHighlights,
      adoptHighlights,
      subscribeHighlights,
      getPlans,
      adoptPlans,
      subscribePlans,
    });
  }, [cloud, uid]);

  useEffect(() => {
    if (!uid) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let syncing = false;
    const fail = () => dispatchEvent(new CustomEvent('app:my-books-sync-error'));
    const sync = async () => {
      if (syncing) return;
      syncing = true;
      try {
        const remote = await call<{ items: ReturnType<typeof listSavedAnswers> }>('GET', '/api/me/saved');
        if (!live) return;
        const merged = new Map(remote.items.map((item) => [item.id, item]));
        for (const item of listSavedAnswers()) {
          const saved = merged.get(item.id);
          if (!saved || item.savedAt > saved.savedAt) merged.set(item.id, item);
        }
        const items = [...merged.values()].sort((a, b) => b.savedAt - a.savedAt).slice(0, 100);
        adoptSavedAnswers(items);
        await call('PUT', '/api/me/saved', { items });
      } catch {
        if (live) fail();
      } finally {
        syncing = false;
      }
    };
    const changed = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        try {
          await call('PUT', '/api/me/saved', { items: listSavedAnswers() });
        } catch {
          if (live) fail();
        }
      }, 250);
    };
    addEventListener('app:my-books-change', changed);
    addEventListener('online', sync);
    void sync();
    return () => {
      live = false;
      clearTimeout(timer);
      removeEventListener('app:my-books-change', changed);
      removeEventListener('online', sync);
    };
  }, [uid]);

  const value = useMemo(() => ({ available: cloud !== null, ready, cloud, user }), [ready, cloud, user]);
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}
