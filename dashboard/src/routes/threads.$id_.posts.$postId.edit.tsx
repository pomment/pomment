import { createFileRoute } from '@tanstack/react-router';
import { PostEditPage } from '../pages/PostEditPage';

export const Route = createFileRoute('/threads/$id_/posts/$postId/edit')({
  staticData: { title: '编辑评论' },
  component: PostEditPage,
});
