import { useSyncExternalStore } from 'react';

const lists = new Map<string, MediaQueryList>();

function mediaQueryList(query: string): MediaQueryList {
  const existing = lists.get(query);
  if (existing) return existing;
  const created = window.matchMedia(query);
  lists.set(query, created);
  return created;
}

export function useMediaQuery(query: string): boolean {
  const list = mediaQueryList(query);
  return useSyncExternalStore(
    (onChange) => {
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => list.matches,
  );
}
