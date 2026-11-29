import { useEffect, useState } from 'react';

export function getHashRoute() {
  if (typeof window === 'undefined') return '';
  const raw = window.location.hash.replace(/^#\/?/, '');
  return raw.split('?')[0] || '';
}

export function navigate(route) {
  if (typeof window === 'undefined') return;
  const clean = String(route || '').replace(/^#?\/?/, '');
  const target = clean ? `#/${clean}` : '#/';
  if (window.location.hash !== target) {
    window.location.hash = target;
  }
}

export function useHashRoute() {
  const [route, setRoute] = useState(getHashRoute);

  useEffect(() => {
    const onChange = () => setRoute(getHashRoute());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  return route;
}
