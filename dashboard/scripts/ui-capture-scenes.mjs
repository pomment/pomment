/**
 * 管理面板截图与录屏的场景。一个场景 = 名字 + 到达这个状态的步骤（打开哪页、点哪里）。
 *
 * 场景只描述「怎么到达」，不描述「怎么拍」：视口、主题、文件名、截图方式都在
 * ui-capture.mjs 里。之后的需求往 SCENES 里加场景即可，不用改脚本。
 *
 * 每个场景可以声明：
 *   id        文件名里的场景名，必填
 *   afterOnly 只在改后存在，before 阶段跳过
 *   viewports 只拍这些视口，默认桌面和手机都拍
 *   fullPage  默认整页截图；为 false 时只截视口，用来验证「有没有滚到」
 *   ignoreProblems  这些 URL（正则）的失败请求和控制台错误是场景故意制造的，不上报
 *   run(page, ctx)  到达场景的步骤
 *
 * ctx 由 ui-capture.mjs 提供：origin、panelUrl，以及 fixture（固定假数据里几个
 * 场景要用的 id 和数量）。
 */

import { expect } from '@playwright/test';

const PANEL = (ctx, hash) => `${ctx.panelUrl}${hash}`;

/** 等字体就绪，避免截图时还在用回退字体 */
async function waitForFonts(page) {
  await page.evaluate(() => document.fonts.ready);
}

/** 讨论列表：表格出现，且行数和假数据对得上 */
async function waitForThreads(page, ctx) {
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.locator('table tbody tr')).toHaveCount(ctx.fixture.threadCount);
}

/** 讨论详情：页头标题和评论条数都对得上 */
async function waitForComments(page, ctx) {
  await expect(page.getByRole('heading', { name: ctx.fixture.threadTitle })).toBeVisible();
  await expect(page.locator('section[aria-label="评论"] > ol > li')).toHaveCount(ctx.fixture.threadPostCount);
}

/** 全部评论页：列表出现。用「在讨论中查看」定位，讨论页没有这个链接 */
async function waitForCommentList(page) {
  await expect(page.getByRole('link', { name: '在讨论中查看' }).first()).toBeVisible();
}

/** 等滚动停下来，返回最后的 scrollY。哈希定位是平滑滚动时也能等到它结束 */
async function waitForScrollSettled(page, timeout = 5000) {
  let last = await page.evaluate(() => window.scrollY);
  let stable = 0;
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    await page.waitForTimeout(100);
    const now = await page.evaluate(() => window.scrollY);
    stable = now === last ? stable + 1 : 0;
    last = now;
    if (stable >= 3) break;
  }
  return last;
}

/** 目标评论在视口里的位置，用来判断有没有被顶栏挡住 */
async function anchorReport(page, postId) {
  const target = page.locator(`#post-${postId}`);
  const box = await target.boundingBox();
  const viewport = page.viewportSize();
  const header = await page.locator('header').first().boundingBox();
  const top = header ? header.y + header.height : 0;
  const inView = Boolean(box && viewport && box.y < viewport.height && box.y + box.height > 0);
  const covered = Boolean(box && box.y < top);
  return { scrollY: await page.evaluate(() => window.scrollY), inView, covered };
}

export const SCENES = [
  {
    id: 'threads-list',
    run: async (page, ctx) => {
      await page.goto(PANEL(ctx, '#/threads'));
      await waitForThreads(page, ctx);
      await waitForFonts(page);
    },
  },
  {
    id: 'mobile-nav',
    viewports: ['mobile'],
    run: async (page, ctx) => {
      await page.goto(PANEL(ctx, '#/threads'));
      await waitForThreads(page, ctx);
      await page.getByRole('button', { name: '打开导航' }).click();
      const drawer = page.getByRole('dialog');
      await expect(drawer).toBeVisible();
      await expect(drawer.getByRole('link', { name: '讨论' })).toBeVisible();
      await waitForFonts(page);
    },
  },
  {
    id: 'thread-detail',
    run: async (page, ctx) => {
      await page.goto(PANEL(ctx, `#/threads/${ctx.fixture.threadId}`));
      await waitForComments(page, ctx);
      await waitForFonts(page);
    },
  },
  {
    id: 'thread-anchor',
    // 只截视口：整页截图看不出有没有滚到目标评论
    fullPage: false,
    run: async (page, ctx) => {
      const anchor = `#/threads/${ctx.fixture.threadId}#post-${ctx.fixture.anchorPostId}`;
      await page.goto(PANEL(ctx, anchor));
      await waitForComments(page, ctx);
      await expect(page.locator(`#post-${ctx.fixture.anchorPostId}`)).toBeAttached();
      const scrollY = await waitForScrollSettled(page);
      const report = await anchorReport(page, ctx.fixture.anchorPostId);
      console.log(`  anchor: scrollY=${scrollY} ${JSON.stringify(report)}`);
      await waitForFonts(page);
    },
  },
  {
    id: 'comments-list',
    afterOnly: true,
    run: async (page, ctx) => {
      await page.goto(PANEL(ctx, '#/comments'));
      await waitForCommentList(page);
      await waitForFonts(page);
    },
  },
  {
    id: 'comments-oldest',
    afterOnly: true,
    // 只截视口：最早的评论里有长标题的讨论，看省略号有没有生效
    fullPage: false,
    run: async (page, ctx) => {
      await page.goto(PANEL(ctx, '#/comments?order=asc'));
      await waitForCommentList(page);
      // 长标题的讨论在最早那批评论里。桌面上本来就在视口里，手机上滚到它再拍
      const title = page.getByRole('link', { name: ctx.fixture.longTitle }).first();
      await expect(title).toBeVisible();
      await title.scrollIntoViewIfNeeded();
      await waitForFonts(page);
    },
  },
  {
    id: 'comments-filtered',
    afterOnly: true,
    // 只截视口：筛选条件和第一屏评论
    fullPage: false,
    run: async (page, ctx) => {
      await page.goto(PANEL(ctx, '#/comments?from=2025-03-01&to=2025-03-31'));
      await waitForCommentList(page);
      await waitForFonts(page);
    },
  },
  {
    id: 'comments-empty',
    afterOnly: true,
    run: async (page, ctx) => {
      await page.goto(PANEL(ctx, '#/comments?from=2024-01-01&to=2024-01-31'));
      await expect(page.getByText('没有符合条件的评论')).toBeVisible();
      await waitForFonts(page);
    },
  },
  {
    id: 'comments-reversed',
    afterOnly: true,
    // 只截视口：两个日期框的标签和输入框在同一行
    fullPage: false,
    run: async (page, ctx) => {
      await page.goto(PANEL(ctx, '#/comments'));
      await waitForCommentList(page);
      const dates = page.locator('input[type="date"]');
      await dates.nth(0).fill('2025-03-01');
      await dates.nth(1).fill('2025-01-01');
      await page.getByRole('button', { name: '搜索' }).click();
      await expect(page.getByText('结束日期不能早于开始日期。')).toBeVisible();
      await waitForFonts(page);
    },
  },
  {
    id: 'comments-error',
    afterOnly: true,
    // 这个场景故意让接口失败，失败请求不算问题
    ignoreProblems: [/posts\/list/],
    run: async (page, ctx) => {
      await page.route('**/admin/posts/list*', (route) =>
        route.fulfill({ status: 500, contentType: 'application/json', body: '{"code":500,"data":null}' }),
      );
      await page.goto(PANEL(ctx, '#/comments'));
      await expect(page.getByText('加载失败')).toBeVisible();
      await waitForFonts(page);
    },
  },
];

export const RECORD_FLOWS = [
  {
    id: 'comments-jump',
    run: async (page, ctx) => {
      await page.goto(PANEL(ctx, '#/threads'));
      await waitForThreads(page, ctx);
      await page.waitForTimeout(900);
      await page.locator('aside').getByRole('link', { name: '评论' }).click();
      await waitForCommentList(page);
      await page.waitForTimeout(900);
      await page.getByRole('button', { name: '下一页' }).click();
      await page.waitForURL(/page=2/);
      await page.waitForTimeout(900);
      await page.getByRole('link', { name: '在讨论中查看' }).first().click();
      await page.waitForURL(/#post-/);
      await page.waitForTimeout(1500);
      await page.goBack();
      await page.waitForURL(/page=2/);
      await page.waitForTimeout(1200);
    },
  },
  {
    id: 'thread-anchor-cold',
    run: async (page, ctx) => {
      const anchor = `#/threads/${ctx.fixture.threadId}#post-${ctx.fixture.anchorPostId}`;
      await page.goto(PANEL(ctx, anchor));
      await waitForComments(page, ctx);
      await page.waitForTimeout(1800);
      await page.reload();
      await waitForComments(page, ctx);
      await page.waitForTimeout(1800);
    },
  },
  {
    id: 'comments-filter',
    run: async (page, ctx) => {
      await page.goto(PANEL(ctx, '#/comments'));
      await waitForCommentList(page);
      await page.waitForTimeout(700);
      const dates = page.locator('input[type="date"]');
      await dates.nth(0).fill('2025-03-01');
      await dates.nth(1).fill('2025-03-31');
      await page.getByRole('button', { name: '搜索' }).click();
      await page.waitForURL(/from=2025-03-01/);
      await page.waitForTimeout(1000);
      await dates.nth(0).fill('2025-04-01');
      await dates.nth(1).fill('2025-03-01');
      await page.getByRole('button', { name: '搜索' }).click();
      await expect(page.getByText('结束日期不能早于开始日期。')).toBeVisible();
      await page.waitForTimeout(1200);
      await page.getByRole('button', { name: '重置' }).click();
      await page.waitForTimeout(1000);
      await page.getByRole('switch', { name: '最早的在前' }).click();
      await page.waitForTimeout(1200);
    },
  },
  {
    id: 'comments-mobile',
    viewport: 'mobile',
    run: async (page, ctx) => {
      await page.goto(PANEL(ctx, '#/threads'));
      await waitForThreads(page, ctx);
      await page.waitForTimeout(800);
      await page.getByRole('button', { name: '打开导航' }).click();
      const drawer = page.getByRole('dialog');
      await expect(drawer).toBeVisible();
      await page.waitForTimeout(800);
      await drawer.getByRole('link', { name: '评论' }).click();
      await waitForCommentList(page);
      await page.waitForTimeout(900);
      await page.getByRole('link', { name: '在讨论中查看' }).first().click();
      await page.waitForURL(/#post-/);
      await page.waitForTimeout(1500);
    },
  },
];
