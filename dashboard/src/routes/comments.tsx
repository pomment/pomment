import { createFileRoute } from '@tanstack/react-router';
import { parseCommentsSearch } from '../lib/comments-search';
import { CommentsPage } from '../pages/CommentsPage';

export const Route = createFileRoute('/comments')({
  staticData: { title: '评论' },
  validateSearch: parseCommentsSearch,
  component: CommentsPage,
});
