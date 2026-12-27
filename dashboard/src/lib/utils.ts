import { ApiError } from '../api';

/** 用户偏好减少动画时，滚动和过渡都不做平滑处理 */
export const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function formatDate(value: number): string {
  return value ? new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' }).format(value) : '-';
}

export function errorText(error: unknown): string {
  if (!(error instanceof ApiError)) return '连不上服务器，请检查网络后再试。';
  if (error.status === 404) return '内容不存在，可能已经被删除。';
  return `服务器出错了（${error.status}），请稍后再试。`;
}

export function validHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function positiveInteger(value: string): number | null {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}
