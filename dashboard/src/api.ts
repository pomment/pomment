import type {
  AdminIdentity,
  Credentials,
  EmailSettings,
  EmailTestResult,
  Post,
  PostList,
  PostListParams,
  Thread,
} from './types';

// 相对于页面地址，反向代理添加路径前缀后仍然有效
const API_BASE = '../admin/';

interface ApiEnvelope<T> {
  code: number;
  data: T;
}

export class ApiError extends Error {
  constructor(public readonly status: number) {
    super(`Request failed (${status})`);
  }
}

// 管理接口在未登录、登录失败或请求来源不同时返回 403，没有其他含义
export function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403;
}

let unauthorizedHandler: (() => void) | undefined;

export function setUnauthorizedHandler(handler: (() => void) | undefined): void {
  unauthorizedHandler = handler;
}

async function request<T>(path: string, init?: RequestInit, notifyUnauthorized = true): Promise<T> {
  const response = await fetch(API_BASE + path, {
    ...init,
    credentials: 'same-origin',
    headers: init?.body ? { 'Content-Type': 'application/json', ...init.headers } : init?.headers,
  });
  const payload = (await response.json()) as ApiEnvelope<T>;
  if (!response.ok || payload.code !== 200) {
    const error = new ApiError(response.status);
    if (notifyUnauthorized && isUnauthorized(error)) {
      unauthorizedHandler?.();
    }
    throw error;
  }
  return payload.data;
}

export const api = {
  health: () => request<null>('health', undefined, false),
  login: (credentials: Credentials) =>
    request<null>('login', { method: 'POST', body: JSON.stringify(credentials) }, false),
  logout: () => request<null>('logout', { method: 'POST' }),
  listThreads: () => request<Thread[]>('thread/list'),
  refreshThreads: () => request<null>('thread/refresh', { method: 'POST' }),
  getThread: async (id: number) => {
    const thread = await request<Thread>(`thread/meta/${id}`);
    // 讨论不存在时，服务器返回 200 和一条空数据。存在的讨论一定有 slug。
    if (!thread.slug) throw new ApiError(404);
    return thread;
  },
  updateThread: (thread: Thread) =>
    request<Thread>('thread/meta', {
      method: 'PUT',
      body: JSON.stringify({
        id: thread.id,
        title: thread.title,
        slug: thread.slug,
        url: thread.url,
        locked: thread.locked,
      }),
    }),
  listPosts: (threadId: number) => request<Post[]>(`thread/${threadId}`),
  listAllPosts: ({ limit, offset, order, from, to }: PostListParams) => {
    const search = new URLSearchParams({ limit: String(limit), offset: String(offset), order });
    if (from !== undefined) search.set('from', String(from));
    if (to !== undefined) search.set('to', String(to));
    return request<PostList>(`posts/list?${search}`);
  },
  getPost: (threadId: number, postId: number) => request<Post>(`posts/${threadId}/${postId}`),
  updatePost: (threadId: number, post: Post) =>
    request<Post>(`posts/${threadId}`, {
      method: 'PUT',
      body: JSON.stringify({
        id: post.id,
        name: post.name,
        email: post.email,
        website: post.website,
        content: post.content,
        hidden: post.hidden,
        receiveEmail: post.receiveEmail,
        byAdmin: post.byAdmin,
      }),
    }),
  createPost: (threadId: number, parent: number, content: string, identity: AdminIdentity) =>
    request<Post>(`posts/${threadId}`, {
      method: 'POST',
      body: JSON.stringify({ ...identity, parent, content }),
    }),
  getEmailSettings: () => request<EmailSettings>('email'),
  sendTestEmail: (email: string) =>
    request<EmailTestResult>('email/test', { method: 'POST', body: JSON.stringify({ email }) }),
};
