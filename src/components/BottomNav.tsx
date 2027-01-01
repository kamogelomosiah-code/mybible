import { BookOpen, Compass, LibraryBig, Sparkles, Users, Wrench } from 'lucide-react';
import { link, useRoute } from '../lib/router.ts';

export function BottomNav() {
  const route = useRoute();
  const active =
    route.name === 'home'
      ? route.tab === 'community'
        ? 'community'
        : route.tab === 'plans'
          ? 'explore'
          : 'read'
      : route.name === 'post' || route.name === 'groups' || route.name === 'newGroup' || route.name === 'group' || route.name === 'profile'
        ? 'community'
        : route.name === 'plan' || route.name === 'planDay' || route.name === 'newPlan' || route.name === 'article' || route.name === 'admin'
          ? 'explore'
            : route.name === 'tools'
              ? 'tools'
          : route.name === 'ask'
            ? 'research'
            : route.name === 'library'
              ? 'explore'
            : route.name === 'myBooks'
              ? 'library'
              : route.name === 'settings'
                ? ''
            : 'read';

  const items = [
    ['read', link('/'), 'Read', BookOpen],
    ['explore', link('/explore'), 'Explore', Compass],
    ['research', link('/ask'), 'Research', Sparkles],
    ['library', link('/my-books'), 'My Books', LibraryBig],
    ['community', link('/community'), 'Community', Users],
    ['tools', link('/tools'), 'Tools', Wrench],
  ] as const;

  return (
    <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-tonal/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg">
      <div className="mx-auto grid h-16 max-w-4xl grid-cols-6">
        {items.map(([id, href, label, Icon]) => {
          const selected = active === id;
          return (
            <a
              key={id}
              href={href}
              aria-current={selected ? 'page' : undefined}
              className={`flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-2 text-xs font-medium ${
                selected ? 'text-on-tonal' : 'text-subtle hover:text-ink'
              }`}
            >
              <span className={`flex h-8 w-12 items-center justify-center rounded-full ${selected ? 'bg-accent text-on-accent' : ''}`}>
                <Icon size={20} strokeWidth={selected ? 2.3 : 1.9} />
              </span>
              <span className="w-full truncate text-center">{label}</span>
            </a>
          );
        })}
      </div>
    </nav>
  );
}
