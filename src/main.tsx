import React from 'react';
import { createRoot } from 'react-dom/client';
import LandingPage from './LandingPage';
const App = React.lazy(() => import('./App'));
const MetricsDashboard = React.lazy(() => import('./MetricsDashboard'));
import './styles.css';
import './experienceRefresh.css';

const isAppRoute = window.location.pathname === '/app' || window.location.pathname.startsWith('/app/');
const isMetricsRoute = window.location.pathname === '/metrics' || window.location.pathname.startsWith('/metrics/');

// The planner is a utility screen, not a search landing page. Keep the public
// landing page indexable while marking the private-in-feel app shell noindex.
if (isAppRoute || isMetricsRoute) {
  document.title = isMetricsRoute ? 'Life Pulse Private Metrics' : 'Life Pulse Planner';
  const robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
  if (robots) robots.content = 'noindex,nofollow';
  else {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex,nofollow';
    document.head.appendChild(meta);
  }
  const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  if (description) description.content = 'Your Life Pulse planner. Choose a realistic next move and use real outcomes to guide what comes next.';
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <React.Suspense fallback={<div role="status" style={{ padding: '2rem', textAlign: 'center' }}>Opening Life Pulse…</div>}>
      {isMetricsRoute ? <MetricsDashboard /> : isAppRoute ? <App /> : <LandingPage />}
    </React.Suspense>
  </React.StrictMode>,
);
