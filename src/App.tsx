import { useEffect, useState } from 'react';
import { APP_NAME } from './config.ts';
import { accentVars, DEFAULT_ACCENT, isAccent } from './data/accents.ts';
import { BOOK_BY_CODE } from './data/books.ts';
import { TEXT_PX, usePrefs } from './lib/prefs.ts';
import { applySeo } from './lib/seo.ts';
import { TRANSLATION_BY_ID } from './data/translations.ts';
import { useRoute } from './lib/router.ts';
import { AdminScreen } from './screens/AdminScreen.tsx';
import { ArticleScreen } from './screens/ArticleScreen.tsx';
import { GroupScreen, GroupsScreen, NewGroupScreen } from './screens/Groups.tsx';
import { Auth } from './screens/Auth.tsx';
import { ProfileScreen } from './screens/ProfileScreen.tsx';
import { AskBible } from './screens/AskBible.tsx';
import { MyBooks } from './screens/MyBooks.tsx';
import { ForgotPin } from './screens/ForgotPin.tsx';
import { Books } from './screens/Books.tsx';
import { Home } from './screens/Home.tsx';
import { NewPlan } from './screens/NewPlan.tsx';
import { PlanDay } from './screens/PlanDay.tsx';
import { PlanScreen } from './screens/PlanScreen.tsx';
import { PostScreen } from './screens/PostScreen.tsx';
import { Reader } from './screens/Reader.tsx';
import { SettingsScreen } from './screens/Settings.tsx';
import { AccountProvider } from './state/account.tsx';
import { applySiteIcon, defaultSiteIcon, useSiteIcon } from './lib/siteIcon.ts';
import { BottomNav } from './components/BottomNav.tsx';
import { LibraryBrowse, LibraryReader, LibraryScreen } from './screens/Library.tsx';
import { ToolsScreen } from './screens/Tools.tsx';
import { pageViewPath } from './lib/analytics.ts';
import { call } from './lib/http.ts';

export default function App() {
  const route = useRoute();
  const prefs = usePrefs();
  const siteIcon = useSiteIcon();

  // Light/dark and text size apply to the whole page.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = prefs.theme;
    root.style.setProperty('--scripture-size', `${TEXT_PX[prefs.textSize]}px`);
    for (const name of ['--accent', '--on-accent', '--tonal', '--on-tonal']) root.style.removeProperty(name);
    const vars = accentVars(isAccent(prefs.accent) ? prefs.accent : DEFAULT_ACCENT, prefs.theme);
    if (vars) for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
    const page = getComputedStyle(root).getPropertyValue('--page').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', page);
  }, [prefs.theme, prefs.textSize, prefs.accent]);

  useEffect(() => applySiteIcon(siteIcon.dataUrl || defaultSiteIcon()), [siteIcon.dataUrl]);

  // Title, description and canonical address for search engines and link previews (pre-built pages start with the same).
  const seoKey = JSON.stringify([route, prefs.translation]);
  useEffect(() => {
    const abbr = TRANSLATION_BY_ID[prefs.translation]?.abbr ?? '';
    switch (route.name) {
      case 'read': {
        const name = BOOK_BY_CODE[route.book].name;
        applySeo({ title: `${name} ${route.chapter} (${abbr}) – ${APP_NAME}`, path: `read/${route.book}/${route.chapter}/` });
        break;
      }
      case 'books':
        if (route.book) {
          const name = BOOK_BY_CODE[route.book].name;
          applySeo({ title: `${name}: chapters – ${APP_NAME}`, description: `Read the book of ${name} online, free.`, path: `books/${route.book}/` });
        } else applySeo({ title: `The Bible: all 66 books – ${APP_NAME}`, description: 'Every book of the Old and New Testament.', path: 'books/' });
        break;
      case 'plan':
      case 'planDay':
      case 'post':
      case 'profile':
      case 'article':
      case 'groups':
      case 'newGroup':
      case 'group':
        break; // these screens set their own title once their content is loaded
      case 'admin':
        applySeo({ title: `Admin – ${APP_NAME}`, path: 'admin/', noindex: true });
        break;
      case 'library':
        applySeo({ title: `Library – ${APP_NAME}`, description: 'Browse and read books of every kind.', path: 'library/' });
        break;
      case 'tools':
        applySeo({ title: `Tools – ${APP_NAME}`, description: 'Handy tools for readers and creators.', path: 'tools/', noindex: true });
        break;
      case 'ask':
        applySeo({ title: `Research – ${APP_NAME}`, description: 'Research Bible questions with answers grounded in Scripture and linked source verses.', path: 'ask/', noindex: true });
        break;
      case 'myBooks':
        applySeo({ title: `My Books – ${APP_NAME}`, description: 'Your saved Bible passages, bookmarks, answers and reading guides.', path: 'my-books/', noindex: true });
        break;
      case 'newPlan':
        applySeo({ title: `New reading plan – ${APP_NAME}`, description: 'Make a Bible reading plan and share it.', path: 'plans/new/', noindex: true });
        break;
      case 'home':
        if (route.tab === 'plans')
          applySeo({
            title: `Explore: reading plans and short reads – ${APP_NAME}`,
            description: 'Free Bible reading plans: a Gospel in three weeks, Psalms for hard days, the New Testament in 90 days, the whole Bible in a year, and plans readers share.',
            path: 'explore/',
          });
        else if (route.tab === 'community')
          applySeo({ title: `Community – ${APP_NAME}`, description: 'Verses readers shared, and what they took from them.', path: 'community/' });
        else
          applySeo({
            title: `${APP_NAME}: read the Bible online`,
            description: 'Read the Bible online, free, with no account needed. Verse of the day, 66 books in many translations, highlights, and simple explanations of any passage.',
          });
        break;
      default:
        applySeo({
          title: `${{ settings: 'Settings', signin: 'Sign in', signup: 'Create an account', reset: 'Reset your password' }[route.name]} – ${APP_NAME}`,
          description: 'Keep your place, highlights and settings on every device. Reading never needs an account.',
          path: `${route.name}/`,
          noindex: true,
        });
    }
  }, [seoKey]);

  // A new page starts at the top (the reader places itself).
  useEffect(() => {
    if (route.name !== 'read') window.scrollTo({ top: 0, behavior: 'instant' });
  }, [route.name, route.name === 'books' ? route.book : route.name === 'plan' || route.name === 'post' || route.name === 'profile' || route.name === 'group' ? route.id : route.name === 'planDay' ? `${route.id}/${route.day}` : '']);

  useEffect(() => {
    void call('POST', '/api/analytics/pageview', { path: pageViewPath(route) }).catch(() => {
      // Analytics is best-effort and must never interrupt reading.
    });
  }, [seoKey]);

  let screen;
  switch (route.name) {
    case 'signin':
    case 'signup':
      screen = <Auth key={route.name} mode={route.name} returnTo={route.returnTo} />; // key: switching sign in / sign up starts a clean form
      break;
    case 'reset':
      screen = <ForgotPin login={route.email} token={route.token} returnTo={route.returnTo} />;
      break;
    case 'books':
      screen = <Books book={route.book} />;
      break;
    case 'read':
      screen = <Reader book={route.book} chapter={route.chapter} verse={route.verse} />;
      break;
    case 'settings':
      screen = <SettingsScreen />;
      break;
    case 'plan':
      screen = <PlanScreen key={route.id} id={route.id} />;
      break;
    case 'planDay':
      screen = <PlanDay key={`${route.id}/${route.day}`} id={route.id} day={route.day} />;
      break;
    case 'post':
      screen = <PostScreen key={route.id} id={route.id} />;
      break;
    case 'newPlan':
      screen = <NewPlan />;
      break;
    case 'profile':
      screen = <ProfileScreen key={route.id} id={route.id} />;
      break;
    case 'groups':
      screen = <GroupsScreen />;
      break;
    case 'newGroup':
      screen = <NewGroupScreen />;
      break;
    case 'group':
      screen = <GroupScreen key={route.id} id={route.id} />;
      break;
    case 'article':
      screen = <ArticleScreen key={route.slug} slug={route.slug} />;
      break;
    case 'admin':
      screen = <AdminScreen />;
      break;
    case 'library':
      screen = route.id && route.chapter
        ? <LibraryReader id={route.id} chapter={route.chapter} />
        : <LibraryScreen id={route.id} />;
      break;
    case 'tools':
      screen = <ToolsScreen />;
      break;
    case 'ask':
      screen = <AskBible question={route.question} />;
      break;
    case 'myBooks':
      screen = <MyBooks />;
      break;
    default:
      screen = <Home tab={(route.name === 'home' && route.tab) || 'read'} />;
  }
  const showBottomNav = route.name !== 'signin' && route.name !== 'signup' && route.name !== 'reset';
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine);
  useEffect(() => {
    const online = () => setOffline(false);
    const offlineNow = () => setOffline(true);
    addEventListener('online', online);
    addEventListener('offline', offlineNow);
    return () => {
      removeEventListener('online', online);
      removeEventListener('offline', offlineNow);
    };
  }, []);
  return (
    <AccountProvider>
      <div className={showBottomNav ? 'pb-[calc(68px+env(safe-area-inset-bottom))]' : ''}>
        {offline && <p role="status" className="sticky top-0 z-50 bg-tonal px-4 py-2 text-center text-sm text-on-tonal">You’re offline. Previously opened reading is still available; sync and new books need a connection.</p>}
        {screen}
      </div>
      {showBottomNav && <BottomNav />}
    </AccountProvider>
  );
}
