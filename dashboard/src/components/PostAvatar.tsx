import { Avatar } from '@tuuject/koi-react/avatar';
import type { Post } from '../types';

export function PostAvatar({ post }: { post: Post }) {
  const src =
    post.avatar || (post.emailHashed ? `https://www.gravatar.com/avatar/${post.emailHashed}?d=identicon` : undefined);
  return <Avatar name={post.name || '匿名'} src={src} />;
}
