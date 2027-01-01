// The community feed: verses and chapters readers shared, with what they meant to them. Reading and liking are open to
// everyone; posting needs an account with a real name.
import { useEffect, useState } from 'react';
import { serverInfo } from '../cloud/api.ts';
import { API_URL } from '../config.ts';
import type { VerseStyle } from './verseImage.ts';
import { call } from './http.ts';

export interface Post {
  id: string;
  /** The sharer's public profile id ('' for very old posts). */
  author: string;
  name: string;
  /** The community it was posted in, if any. Community posts may be words alone, with no book. */
  group?: string;
  /** In a community: whether this reader may remove it (their own, or they lead the community). */
  canRemove?: boolean;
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
  comments: number;
  /** Whether this reader saved it. */
  saved: boolean;
  /** Whether this reader follows the sharer. */
  followed: boolean;
}

export interface Comment {
  id: string;
  author: string;
  name: string;
  text: string;
  createdAt: number;
  mine: boolean;
  canRemove: boolean;
}

export interface PostReport {
  id: string;
  reason: 'spam' | 'harassment' | 'inappropriate' | 'other';
  details: string;
  createdAt: number;
  post: Post;
}

export interface Profile {
  id: string;
  name: string;
  bio: string;
  since: number | null;
  posts: number;
  followers: number;
  following: number;
  followed: boolean;
  me: boolean;
}

export type Feed = 'all' | 'following' | 'saved';

export interface Group {
  id: string;
  title: string;
  description: string;
  style: VerseStyle;
  owner: string;
  ownerName: string;
  members: number;
  posts: number;
  joined: boolean;
  mine: boolean;
  /** New communities wait for the admin; only the founder (and admins) see them until then. */
  status?: 'approved' | 'pending' | 'rejected';
  createdAt: number;
}

export const listGroups = (page = 1, mine = false) => call<{ groups: Group[]; more: boolean }>('GET', `/api/groups?page=${page}${mine ? '&mine=1' : ''}`, undefined, true);
export const getGroup = (id: string, page = 1) => call<{ group: Group; posts: Post[]; more: boolean }>('GET', `/api/groups/${encodeURIComponent(id)}?page=${page}`, undefined, true);
export const createGroup = (g: { title: string; description: string; style: VerseStyle; name: string }) => call<{ group: Group }>('POST', '/api/groups', g, true).then((r) => r.group);
export const pendingGroups = () => call<{ groups: Group[] }>('GET', '/api/admin/groups', undefined, true).then((r) => r.groups);
export const joinGroup = (id: string, join: boolean) => call<{ joined: boolean; members: number }>('POST', `/api/groups/${encodeURIComponent(id)}/join`, { join }, true);
export const postInGroup = (id: string, post: Partial<NewPost> & { note: string; name: string }) =>
  call<{ post: Post }>('POST', `/api/groups/${encodeURIComponent(id)}/posts`, post, true).then((r) => r.post);
export const closeGroup = (id: string) => call<{ ok: true }>('DELETE', `/api/groups/${encodeURIComponent(id)}`, undefined, true);

export interface NewPost {
  book?: string;
  chapter?: number;
  verses?: number[];
  translation?: string;
  text?: string;
  note: string;
  /** The sharer's name, as typed when they share (sharing needs one). */
  name: string;
  style?: VerseStyle;
}

export const listPosts = (page = 1, feed: Feed = 'all') =>
  call<{ posts: Post[]; more: boolean }>('GET', `/api/posts?page=${page}${feed === 'all' ? '' : `&feed=${feed}`}`, undefined, true);
export const getPost = (id: string) => call<{ post: Post }>('GET', `/api/posts/${encodeURIComponent(id)}`, undefined, true).then((r) => r.post);
export const createPost = (post: NewPost) => call<{ post: Post }>('POST', '/api/posts', post, true).then((r) => r.post);
export const likePost = (id: string, liked: boolean) => call<{ likes: number; liked: boolean }>('POST', `/api/posts/${encodeURIComponent(id)}/like`, { liked }, true);
export const deletePost = (id: string) => call<{ ok: true }>('DELETE', `/api/posts/${encodeURIComponent(id)}`);
export const reportPost = (id: string, reason: PostReport['reason'], details = '') =>
  call<{ reported: true }>('POST', `/api/posts/${encodeURIComponent(id)}/report`, { reason, details }, true);
export const listPostReports = () => call<{ reports: PostReport[] }>('GET', '/api/admin/reports', undefined, true).then((r) => r.reports);
export const resolvePostReport = (id: string, action: 'dismiss' | 'delete') =>
  call<{ ok: true }>('POST', `/api/admin/reports/${encodeURIComponent(id)}`, { action }, true);
export const savePost = (id: string, saved: boolean) => call<{ saved: boolean }>('POST', `/api/posts/${encodeURIComponent(id)}/save`, { saved }, true);
export const listComments = (id: string) => call<{ comments: Comment[] }>('GET', `/api/posts/${encodeURIComponent(id)}/comments`, undefined, true).then((r) => r.comments);
export const addComment = (id: string, text: string, name: string) =>
  call<{ comment: Comment; count: number }>('POST', `/api/posts/${encodeURIComponent(id)}/comments`, { text, name }, true);
export const removeComment = (id: string, cid: string) =>
  call<{ ok: true; count: number }>('DELETE', `/api/posts/${encodeURIComponent(id)}/comments/${encodeURIComponent(cid)}`, undefined, true);
export const getProfile = (aid: string) =>
  call<{ profile: Profile; posts: Post[]; plans: import('./plan.ts').PlanSummary[] }>('GET', `/api/users/${encodeURIComponent(aid)}`, undefined, true);
export const followReader = (aid: string, follow: boolean) =>
  call<{ followed: boolean; followers: number }>('POST', `/api/users/${encodeURIComponent(aid)}/follow`, { follow }, true);

/** Initials for a round avatar: "Thandi M." -> "TM". */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}]/gu, '').charAt(0))
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'A';

/** A calm colour for a reader's avatar, the same every time for the same id. */
const AVATAR_TONES = ['#d9c3a5', '#c9d8bd', '#c7d9e6', '#e3c8d6', '#d6cdea', '#f0cfae', '#bfdcd6'];
export function avatarTone(id: string): string {
  let h = 0;
  for (const ch of id || 'x') h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_TONES[h % AVATAR_TONES.length];
}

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

// Following someone from one card updates every card and profile showing them.
const followState = new Map<string, boolean>();
const followListeners = new Set<() => void>();
export function setFollowed(aid: string, followed: boolean) {
  followState.set(aid, followed);
  followListeners.forEach((l) => l());
}
export function useFollowed(aid: string, initial: boolean): boolean {
  const [, bump] = useState(0);
  useEffect(() => {
    const l = () => bump((n) => n + 1);
    followListeners.add(l);
    return () => void followListeners.delete(l);
  }, []);
  return followState.get(aid) ?? initial;
}
