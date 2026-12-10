import { lazy, Suspense, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { isLocal, repo, sb } from '../data/repo';
import { go, parseRoute, useStore } from '../store';
import { Login, Pending } from './Login';
import { Home } from './Home';

// מסכים כבדים (תלת־ממד, מסמכים) נטענים רק כשנכנסים אליהם — דף הבית והקישור ללקוח נפתחים מהר יותר, גם בטלפון חלש
const Studio = lazy(() => import('./Studio').then((m) => ({ default: m.Studio })));
const Doc = lazy(() => import('./Doc').then((m) => ({ default: m.Doc })));
const Portal = lazy(() => import('./Portal').then((m) => ({ default: m.Portal })));
const Team = lazy(() => import('./Team').then((m) => ({ default: m.Team })));
const Catalog = lazy(() => import('./Catalog').then((m) => ({ default: m.Catalog })));
const Fireberry = lazy(() => import('./Fireberry').then((m) => ({ default: m.Fireberry })));
const Odoo = lazy(() => import('./Odoo').then((m) => ({ default: m.Odoo })));
const FeedbackButton = lazy(() => import('./Feedback').then((m) => ({ default: m.FeedbackButton })));
const FeedbackPage = lazy(() => import('./Feedback').then((m) => ({ default: m.FeedbackPage })));
const spinner = <div className="login"><div className="spin dark" /></div>;

export type Access = 'admin' | 'sales' | 'pending' | 'loading';

export function App() {
  const [session, setSession] = useState<Session | null | undefined>(isLocal ? null : undefined);
  const [access, setAccess] = useState<Access>(isLocal ? 'admin' : 'loading');
  const [route, setRoute] = useState(() => parseRoute(location.hash));
  const toast = useStore((s) => s.toast);

  useEffect(() => { const f = () => setRoute(parseRoute(location.hash)); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => {
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  const userId = session?.user.id;
  useEffect(() => {
    if (!sb) return;
    if (!userId) { setAccess('loading'); return; }
    repo.claimAccess().then(setAccess).catch(() => setAccess('pending'));
  }, [userId]);

  let body;
  // הקישור של הלקוח פתוח בלי התחברות
  if (route.name === 'portal') body = <Portal key={route.token} token={route.token} />;
  else if (!isLocal && session === undefined) body = <div className="login"><div className="spin dark" /></div>;
  else if (!isLocal && !session) body = <Login />;
  else if (access === 'loading') body = <div className="login"><div className="spin dark" /></div>;
  else if (access === 'pending') body = <Pending email={session?.user.email || ''} />;
  else if (route.name === 'studio') body = <Studio key={route.id} id={route.id} />;
  else if (route.name === 'doc') body = <Doc key={route.id} id={route.id} />;
  else if (route.name === 'team' && access === 'admin') body = <Team me={userId || ''} />;
  else if (route.name === 'catalog' && access === 'admin' && !isLocal) body = <Catalog />;
  else if (route.name === 'feedback') body = <FeedbackPage admin={access === 'admin'} />;
  else if (route.name === 'fireberry' && !isLocal) body = <Fireberry admin={access === 'admin'} />;
  else if (route.name === 'odoo' && !isLocal) body = <Odoo admin={access === 'admin'} />;
  else body = <Home customerId={route.name === 'home' ? route.customer : undefined} admin={access === 'admin'} email={session?.user.email} />;

  const inApp = route.name !== 'portal' && (isLocal || (!!session && (access === 'admin' || access === 'sales')));
  return <><Suspense fallback={spinner}>{body}</Suspense>{inApp && route.name !== 'feedback' && <Suspense fallback={null}><FeedbackButton route={route} email={session?.user.email} /></Suspense>}{toast && <div className="toast" role="status">{toast}</div>}</>;
}

export const signOut = async () => { await sb?.auth.signOut(); go('/'); };
