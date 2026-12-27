import type { CommentOrder } from '../types';

/** 全部评论地址中的筛选条件、排序和页码。页码的含义取决于排序，所以排序也在地址里。 */
export interface CommentsSearch {
  /** 开始日期，浏览器本地时区的 YYYY-MM-DD */
  from?: string;
  /** 结束日期，包含当天 */
  to?: string;
  /** 只有「最早的在前」会写进地址，缺省是最新的在前 */
  order?: CommentOrder;
  page?: number;
}

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

/** 把 YYYY-MM-DD 解析成本地时区当天的零点。年份用 setFullYear 按字面设置，
 *  0025-01-01 就是 25 年而不是 1925 年。2024-02-31 这样不存在的日期返回 null。 */
function calendarDate(value: string): Date | null {
  if (!datePattern.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(0, 0, 0, 0);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

export function parseCommentsSearch(search: Record<string, unknown>): CommentsSearch {
  const from = search.from === undefined ? '' : String(search.from);
  const to = search.to === undefined ? '' : String(search.to);
  const page = Number(search.page);
  return {
    // 非法日期当作没填
    from: calendarDate(from) ? from : undefined,
    to: calendarDate(to) ? to : undefined,
    order: search.order === 'asc' ? 'asc' : undefined,
    page: Number.isSafeInteger(page) && page > 1 ? page : undefined,
  };
}

/** 开始日期当天的零点。日期不合法时返回 undefined。 */
export function startOfDay(value: string | undefined): number | undefined {
  const date = value === undefined ? null : calendarDate(value);
  return date ? date.getTime() : undefined;
}

/** 结束日期次日的零点，当天包含在内。用日历加一天，不加 24 小时，夏令时那天不是 24 小时。 */
export function endOfDay(value: string | undefined): number | undefined {
  const date = value === undefined ? null : calendarDate(value);
  if (!date) return undefined;
  date.setDate(date.getDate() + 1);
  return date.getTime();
}
