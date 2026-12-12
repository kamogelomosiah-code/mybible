// What the server knows about the signed-in reader beyond their account: their public profile id, and whether they
// review the plans readers share. Asked once per sign-in.
import { useEffect, useState } from 'react';
import { useAccount } from '../state/account.tsx';
import { meStatus, type VerifyState } from './planApi.ts';

export interface Me {
  author: string;
  admin: boolean;
  pending: number;
  /** Whether they may post to the community board. */
  verify?: VerifyState;
}

let cache: { uid: string; me: Promise<Me | null> } | null = null;

export function useMe(): Me | null {
  const uid = useAccount().user?.uid ?? '';
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    if (!uid) return void setMe(null);
    if (cache?.uid !== uid) cache = { uid, me: meStatus().catch(() => null) };
    let live = true;
    cache.me.then((m) => live && setMe(m));
    return () => {
      live = false;
    };
  }, [uid]);
  return uid ? me : null;
}

/** Forget the cached answer (after a review changes how many plans wait). */
export const refreshMe = () => void (cache = null);
