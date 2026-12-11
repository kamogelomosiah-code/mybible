import { useEffect } from 'react';
import { APP_NAME } from './config.ts';
import { BOOK_BY_CODE } from './data/books.ts';
import { TEXT_PX, usePrefs } from './lib/prefs.ts';
import { useRoute } from './lib/router.ts';
import { Auth } from './screens/Auth.tsx';
import { ResetPassword } from './screens/ResetPassword.tsx';
import { Books } from './screens/Books.tsx';
import { Community } from './screens/Community.tsx';
import { Home } from './screens/Home.tsx';
import { PlanScreen } from './screens/Plan.tsx';
import { Reader } from './screens/Reader.tsx';
import { SettingsScreen } from './screens/Settings.tsx';
import { AccountProvider } from './state/account.tsx';

export default function App() {
  const route = useRoute();
  const prefs = usePrefs();

  // Light/dark and text size apply to the whole page.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = prefs.theme;
    root.style.setProperty('--scripture-size', `${TEXT_PX[prefs.textSize]}px`);
    const page = getComputedStyle(root).getPropertyValue('--page').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', page);
  }, [prefs.theme, prefs.textSize]);

  const title =
    route.name === 'read'
      ? `${BOOK_BY_CODE[route.book].name} ${route.chapter} · ${APP_NAME}`
      : route.name === 'plan'
        ? `${BOOK_BY_CODE[route.book].name} ${route.chapter} plan · ${APP_NAME}`
        : route.name === 'community'
          ? `Community · ${APP_NAME}`
          : APP_NAME;
  useEffect(() => {
    document.title = title;
  }, [title]);

  // A new page starts at the top (the reader places itself).
  const pageKey = route.name === 'books' ? route.book : route.name === 'plan' ? `${route.book}${route.chapter}/${route.lesson ?? ''}` : '';
  useEffect(() => {
    if (route.name !== 'read') window.scrollTo({ top: 0, behavior: 'instant' });
  }, [route.name, pageKey]);

  let screen;
  switch (route.name) {
    case 'signin':
    case 'signup':
      screen = <Auth key={route.name} mode={route.name} />; // key: switching sign in / sign up starts a clean form
      break;
    case 'reset':
      screen = <ResetPassword email={route.email} />;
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
    case 'community':
      screen = <Community />;
      break;
    case 'plan':
      screen = <PlanScreen book={route.book} chapter={route.chapter} lesson={route.lesson} />;
      break;
    default:
      screen = <Home />;
  }
  return <AccountProvider>{screen}</AccountProvider>;
}
