export interface Thread {
  id: number;
  slug: string;
  url: string;
  title: string;
  firstPostAt: number;
  latestPostAt: number;
  amount: number;
  locked: boolean;
}

export interface Post {
  id: number;
  name: string;
  email: string;
  emailHashed: string;
  website: string;
  parent: number;
  content: string;
  hidden: boolean;
  byAdmin: boolean;
  receiveEmail: boolean;
  editKey: string;
  createdAt: number;
  updatedAt: number;
  origContent: string;
  avatar: string;
  rating: number;
}

export interface Credentials {
  username: string;
  password: string;
}

/** 评论列表的排序方向。asc 是最早的在前。 */
export type CommentOrder = 'asc' | 'desc';

/** 全部评论列表的查询条件。from 含、to 不含，都是毫秒时间戳。 */
export interface PostListParams {
  limit: number;
  offset: number;
  order: CommentOrder;
  from?: number;
  to?: number;
}

export interface PostList {
  total: number;
  posts: PostListItem[];
}

/** 跨讨论的评论，带上它所在的讨论和被回复评论的名字。 */
export interface PostListItem extends Post {
  threadId: number;
  threadTitle: string;
  /** 被回复评论的名字。不是回复，或被回复的评论已经不在时为 null */
  parentName: string | null;
}

/** 发信设置，不包含密码和密钥 */
export interface EmailSettings {
  enabled: boolean;
  mode: string;
  sender: string;
  /** SMTP 的 host:port，或 Mailgun 的域名 */
  server: string;
}

export interface EmailTestResult {
  sent: boolean;
  /** 没有发出去的原因，来自邮件服务器或网络 */
  error: string;
}

export interface AdminIdentity {
  name: string;
  email: string;
}
