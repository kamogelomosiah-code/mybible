import { ApiError, call } from './http.ts';
import { API_URL } from '../config.ts';
import { TOKEN_KEY } from '../cloud/api.ts';

export interface LibraryBook {
  id: string;
  title: string;
  author: string;
  description: string;
  category: string;
  coverUrl: string;
  status: 'draft' | 'published';
  featured: boolean;
  chapterCount: number;
  chapters?: string[];
  createdAt: number;
  updatedAt: number;
}

export interface BookProgress {
  bookId: string;
  chapter: number;
  offset: number;
  bookmarks: number[];
  updatedAt: number;
}

const PROGRESS_KEY = 'app.library.progress';
const CHANGE_EVENT = 'app:library-progress-change';

function validProgress(value: unknown): value is BookProgress {
  if (!value || typeof value !== 'object') return false;
  const item = value as BookProgress;
  return /^b[a-f0-9]{24}$/.test(item.bookId) &&
    Number.isInteger(item.chapter) && item.chapter >= 1 &&
    Number.isInteger(item.offset) && item.offset >= 0 &&
    Array.isArray(item.bookmarks) && item.bookmarks.every((n) => Number.isInteger(n) && n >= 1) &&
    Number.isFinite(item.updatedAt);
}

export function listBookProgress(): BookProgress[] {
  try {
    const items: unknown = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '[]');
    return Array.isArray(items) ? items.filter(validProgress) : [];
  } catch {
    return [];
  }
}

export function saveBookProgress(progress: BookProgress): void {
  if (!validProgress(progress)) return;
  const items = listBookProgress().filter((item) => item.bookId !== progress.bookId);
  localStorage.setItem(PROGRESS_KEY, JSON.stringify([progress, ...items].slice(0, 200)));
  dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeBookProgress(listener: () => void): () => void {
  addEventListener(CHANGE_EVENT, listener);
  return () => removeEventListener(CHANGE_EVENT, listener);
}

export function getLibraryBooks(): Promise<LibraryBook[]> {
  return call<{ books: LibraryBook[] }>('GET', '/api/library').then((result) => result.books);
}

export function getLibraryBook(id: string): Promise<{ book: LibraryBook; chapters: string[] }> {
  return call<{ book: LibraryBook; chapters: string[] }>('GET', `/api/library/${encodeURIComponent(id)}`);
}

export function getAdminBooks(): Promise<LibraryBook[]> {
  return call<{ books: LibraryBook[] }>('GET', '/api/admin/books').then((result) => result.books);
}

export function getAdminBook(id: string): Promise<LibraryBook> {
  return call<{ book: LibraryBook }>('GET', `/api/admin/books/${encodeURIComponent(id)}`).then((result) => result.book);
}

export function saveAdminBook(
  book: Omit<LibraryBook, 'id' | 'createdAt' | 'updatedAt' | 'chapterCount'>,
  id?: string,
  onProgress?: (loaded: number, total: number) => void,
): Promise<LibraryBook> {
  const method = id ? 'PUT' : 'POST';
  const path = id ? `/api/admin/books/${encodeURIComponent(id)}` : '/api/admin/books';
  if (!onProgress) return call<{ book: LibraryBook }>(method, path, book).then((result) => result.book);
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open(method, `${API_URL}${path}`);
    request.setRequestHeader('Content-Type', 'application/json');
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) request.setRequestHeader('Authorization', `Bearer ${token}`);
    request.upload.onprogress = (event) => onProgress(event.loaded, event.lengthComputable ? event.total : 0);
    request.onerror = () => reject(new ApiError('No connection. Check your internet and try again', 0));
    request.onload = () => {
      let result: { book?: LibraryBook; error?: { message?: string; code?: string } } = {};
      try {
        result = JSON.parse(request.responseText);
      } catch {
        reject(new ApiError('The server returned an invalid response.', request.status));
        return;
      }
      if (request.status < 200 || request.status >= 300) {
        reject(new ApiError(result.error?.message || 'Could not save the book.', request.status, result.error?.code));
        return;
      }
      if (!result.book) {
        reject(new ApiError('The saved book was missing from the server response.', request.status));
        return;
      }
      resolve(result.book);
    };
    request.send(JSON.stringify(book));
  });
}

export function deleteAdminBook(id: string): Promise<void> {
  return call<{ ok: true }>('DELETE', `/api/admin/books/${encodeURIComponent(id)}`).then(() => undefined);
}

