import { createFileRoute } from '@tanstack/react-router';
import { parseThreadsSearch } from '../lib/thread-search';
import { ThreadsPage } from '../pages/ThreadsPage';

export const Route = createFileRoute('/threads/')({
  staticData: { title: '讨论' },
  validateSearch: parseThreadsSearch,
  component: ThreadsPage,
});
