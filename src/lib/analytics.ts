import type { Route } from './router.ts';

export function pageViewPath(route: Route): string {
  switch (route.name) {
    case 'home':
      return route.tab === 'plans' ? '/explore' : route.tab === 'community' ? '/community' : '/';
    case 'library':
      return route.id ? `/library/${route.id}${route.chapter ? `/read/${route.chapter}` : ''}` : '/library';
    case 'read':
      return `/read/${route.book}/${route.chapter}`;
    case 'books':
      return route.book ? `/books/${route.book}` : '/books';
    case 'plan':
    case 'planDay':
      return `/plans/${route.id}`;
    case 'post':
      return '/community';
    case 'article':
      return `/explore/${route.slug}`;
    case 'group':
      return '/groups';
    case 'profile':
      return '/u';
    case 'signin':
    case 'signup':
    case 'reset':
    case 'settings':
    case 'admin':
    case 'tools':
    case 'ask':
    case 'myBooks':
    case 'newPlan':
    case 'groups':
    case 'newGroup':
      return `/${route.name === 'myBooks' ? 'my-books' : route.name === 'newPlan' ? 'plans/new' : route.name === 'newGroup' ? 'groups/new' : route.name}`;
  }
}

/** Sends only a page category/path, never query strings, account details, or a visitor identifier. */
