import { useEffect, useState } from 'react';
import { serverInfo } from '../cloud/api.ts';
import { API_URL } from '../config.ts';

export interface PageLanguage {
  id: string;
  name: string;
  code: string;
}

interface LanguagesResponse {
  languages: PageLanguage[];
  unsupported: string[];
}

export function usePageTranslationAvailable(): boolean {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    let live = true;
    serverInfo(API_URL).then((info) => live && setAvailable(Boolean(info?.deeplTranslation)));
    return () => {
      live = false;
    };
  }, []);
  return available;
}

async function request<T>(path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('No connection. Check your internet and try again');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error?.message || 'Translation is not available right now');
  return data as T;
}

export function pageTranslationLanguages(): Promise<LanguagesResponse> {
  return request('/api/translation/languages');
}

export async function translatePage(text: string, language: string): Promise<string> {
  const result = await request<{ translation: string }>('/api/translation/page', { text, language });
  return result.translation;
}
