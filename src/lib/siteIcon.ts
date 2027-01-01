import { useEffect, useSyncExternalStore } from 'react';
import { call } from './http.ts';

export interface SiteIconSettings {
  dataUrl: string;
  updatedAt: number;
}

let current: SiteIconSettings = { dataUrl: '', updatedAt: 0 };
let loading = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function setSiteIcon(settings: SiteIconSettings): void {
  current = settings;
  emit();
}

export function useSiteIcon(): SiteIconSettings {
  const settings = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
  useEffect(() => {
    if (loading) return;
    loading = true;
    void call<{ icon?: SiteIconSettings }>('GET', '/api/site/icon').then(
      (result) => {
        const icon = result?.icon;
        if (icon && typeof icon.dataUrl === 'string' && Number.isFinite(icon.updatedAt)) setSiteIcon(icon);
      },
      () => undefined,
    );
  }, []);
  return settings;
}

export function defaultSiteIcon(): string {
  return `${import.meta.env.BASE_URL}icons/icon.svg`;
}

/** Allows the browser tab and installed-site shortcut to reflect the icon selected by an admin. */
export function applySiteIcon(href: string): void {
  const mime = /^data:(image\/(?:png|jpeg|webp));/.exec(href)?.[1] || (href.endsWith('.svg') ? 'image/svg+xml' : '');
  for (const rel of ['icon', 'apple-touch-icon']) {
    const nodes = [...document.querySelectorAll<HTMLLinkElement>(`link[rel="${rel}"]`)];
    if (!nodes.length) {
      const node = document.createElement('link');
      node.rel = rel;
      nodes.push(node);
      document.head.append(node);
    }
    for (const node of nodes) {
      node.href = href;
      if (mime) node.type = mime;
      else node.removeAttribute('type');
    }
  }
}

export async function uploadSiteIcon(file: File): Promise<SiteIconSettings> {
  const allowed = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowed.includes(file.type)) throw new Error('Choose a PNG, JPEG or WebP image.');
  if (file.size > 96 * 1024) throw new Error('The icon must be 96 KB or smaller.');
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read that image.')));
    reader.onerror = () => reject(new Error('Could not read that image.'));
    reader.readAsDataURL(file);
  });
  const result = await call<{ icon: SiteIconSettings }>('POST', '/api/admin/site/icon', { dataUrl });
  setSiteIcon(result.icon);
  return result.icon;
}

export async function resetSiteIcon(): Promise<SiteIconSettings> {
  const result = await call<{ icon: SiteIconSettings }>('POST', '/api/admin/site/icon', { dataUrl: '' });
  setSiteIcon(result.icon);
  return result.icon;
}

