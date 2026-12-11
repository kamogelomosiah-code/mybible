/** The address of a page in this app (with its #/… path), for sending to someone. */
export function linkTo(path: string): string {
  return `${location.origin}${location.pathname}#${path}`;
}

export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed';

/** Opens the phone's share sheet where there is one, otherwise copies the message and link. */
export async function shareLink(title: string, text: string, path: string): Promise<ShareResult> {
  const url = linkTo(path);
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    return 'copied';
  } catch {
    return 'failed';
  }
}
