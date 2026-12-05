// The community feed: verses and chapters readers shared, with what they meant to them. Reading and liking are open to
// everyone; posting needs an account with a real name.
import { useEffect, useState } from 'react';
import { serverInfo } from '../cloud/api.ts';
import { API_URL } from '../config.ts';
import type { VerseStyle } from './verseImage.ts';
import { call } from './http.ts';

export interface Post {
  id: string;
  name: string;
  book: string;
  chapter: number;
  /** The verses shared; empty when the post is about the whole chapter. */
  verses: number[];
  translation: string;
  /** The words of the verses (empty for a chapter). */
  text: string;
  note: string;
  /** The look the sharer picked (same as the verse image themes). */
  style?: VerseStyle;
  createdAt: number;
  mine: boolean;
  likes: number;
  /** Whether this reader liked it. */
  liked: boolean;
}

export interface NewPost {
  book: string;
  chapter: number;
  verses: number[];
  translation: string;
  text: string;
  note: string;
  /** The sharer's name, as typed when they share (sharing needs one). */
  name: string;
  style?: VerseStyle;
}

export const listPosts = (page = 1) => call<{ posts: Post[]; more: boolean }>('GET', `/api/posts?page=${page}`, undefined, true);
export const getPost = (id: string) => call<{ post: Post }>('GET', `/api/posts/${encodeURIComponent(id)}`, undefined, true).then((r) => r.post);
export const createPost = (post: NewPost) => call<{ post: Post }>('POST', '/api/posts', post, true).then((r) => r.post);
export const likePost = (id: string, liked: boolean) => call<{ likes: number; liked: boolean }>('POST', `/api/posts/${encodeURIComponent(id)}/like`, { liked }, true);
export const deletePost = (id: string) => call<{ ok: true }>('DELETE', `/api/posts/${encodeURIComponent(id)}`);

/** Lets the feed know a post was added or removed elsewhere in the app. */
const listeners = new Set<() => void>();
export const onFeedChange = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
export const feedChanged = () => listeners.forEach((l) => l());

/** null while we ask the server, then whether the community is switched on here. */
export function useCommunityAvailable(): boolean | null {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    serverInfo(API_URL).then((i) => live && setOn(Boolean(i?.community)));
    return () => {
      live = false;
    };
  }, []);
  return on;
}
