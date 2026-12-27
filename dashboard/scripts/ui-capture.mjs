/**
 * 管理面板的截图与录屏脚本。
 *
 *   node dashboard/scripts/ui-capture.mjs before|after|record <pomment-go 路径> [输出目录]
 *   node dashboard/scripts/ui-capture.mjs compare [输出目录]
 *
 * before / after / record 自己准备数据、启动程序、拍完关掉：复制 example/ 到临时目录，
 * 端口换成空闲端口，先启动一次让程序建出 pomment.db，再写入固定假数据，然后重新启动。
 * 同一场景改前改后文件名相同（<场景>.<视口>.<主题>.png），compare 把同名的左右拼成一张，
 * 只有改后的场景单独输出改后图。场景在 ui-capture-scenes.mjs 里，
 * UI_CAPTURE_ONLY=<前缀> 只拍名字以它开头的场景。
 */

import { strict as assert } from 'node:assert';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium, expect } from '@playwright/test';
import { RECORD_FLOWS, SCENES } from './ui-capture-scenes.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, '../..');
const EXAMPLE_DIR = join(REPO_ROOT, 'example');
const DEFAULT_OUTPUT = join(REPO_ROOT, 'dashboard', 'docs-screenshots');

const VIEWPORTS = [
  { id: 'desktop', width: 1440, height: 900 },
  { id: 'mobile', width: 390, height: 844 },
];
const THEMES = ['light', 'dark'];
const LOCALE = 'zh-CN';
const TIMEZONE = 'Asia/Shanghai';
/** 固定时钟：页面上的时间都来自假数据，这里再钉住 Date，避免别的定时逻辑漂移 */
const FIXED_TIME = new Date('2025-06-15T12:00:00+08:00');
/** 场景、视口、主题各自独立的 context 并行拍，固定并发数 */
const CONCURRENCY = 4;

const ADMIN_USER = 'admin';
const ADMIN_PASSWORD = 'pomment-qa';
/**
 * ADMIN_PASSWORD 的 bcrypt 哈希。example/config.toml 里示例账号的密码是明文，
 * bcrypt.CompareHashAndPassword 会直接报 hashedSecret too short，登录不了，
 * 所以脚本把示例账号的密码换成这个哈希，再用 ADMIN_PASSWORD 登录。
 */
const ADMIN_PASSWORD_HASH = '$2b$10$2w/JcA7mhuN7Y8itKyvXHO64XYLAwpTMZjA4XEg681Sp7Sq6917Ui';

/** 本机以外的请求一律不出去：gravatar 用固定的 identicon 顶替，其余直接回空响应 */
const EXTERNAL = /^https?:\/\/(?!127\.0\.0\.1(?:[:/]|$)|localhost(?:[:/]|$))/;

const ONLY = process.env.UI_CAPTURE_ONLY ?? '';

/** UI_CAPTURE_ONLY 前缀选出来的场景；before 阶段跳过只在改后存在的场景 */
function selected(entries, phase) {
  const matched = entries.filter((entry) => entry.id.startsWith(ONLY));
  assert(matched.length > 0, `UI_CAPTURE_ONLY matches nothing: ${ONLY}`);
  return matched.filter((entry) => !(phase === 'before' && entry.afterOnly === true));
}

const BASE_TIME = Date.UTC(2025, 0, 8, 2, 0, 0); // 2025-01-08 10:00 +08:00
const STEP_MS = 30 * 3600 * 1000;
const EXTRA_MS = 5 * 3600 * 1000;

const LONG_TITLE =
  '一个特别特别长的标题，用来看看列表里标题太长的时候会不会把评论数和状态挤到看不到：' +
  '这是一个很长的标题。'.repeat(10);

const THREAD_SPECS = [
  { slug: 'welcome', url: 'https://example.com/posts/welcome', title: '欢迎使用 Pomment：这是第一条讨论' },
  { slug: 'untitled', url: 'https://example.com/posts/untitled', title: '' },
  { slug: 'long-title', url: 'https://example.com/posts/long-title', title: LONG_TITLE },
  { slug: 'locked-thread', url: 'https://example.com/posts/locked-thread', title: '这个讨论已经锁定了，只能看不能回复', locked: true },
  { slug: 'long-words', url: 'https://example.com/posts/long-words', title: '超长单词和不会断行的链接' },
  { slug: 'multiline', url: 'https://example.com/posts/multiline', title: '多行内容、代码和引用' },
  { slug: 'interleaved', url: 'https://example.com/posts/interleaved', title: '时间交错：这条讨论的评论穿插在别的讨论之间' },
];

/**
 * 每个讨论的评论。parent 是同一讨论里更早那条评论的下标；parentThread 指向别的
 * 讨论时，就是一条「被回复的评论不在本讨论里」的数据。sameSecond 复用上一条的时间。
 */
const POST_SPECS = [
  [
    { name: '阿茶', email: 'atea@example.com', content: '第一条评论！先试试嵌套回复能不能正常显示。' },
    { name: '小满', email: 'xiaoman@example.com', content: '欢迎欢迎，这里的排版看起来很清爽。', parent: 0 },
    { name: '阿茶', email: 'atea@example.com', content: '谢谢！我打算把每个页面的反馈都放在这里。', parent: 1 },
    { name: '管理员', email: 'admin@example.com', content: '管理员来报到，有问题随时在这里说。', byAdmin: true, parent: 0 },
    { name: '', email: '', content: '匿名也可以评论，名字留空就会显示成匿名。' },
    { name: '老周', email: 'zhou@example.com', content: '这条评论会被隐藏，用来看看隐藏评论在列表里长什么样。', hidden: true },
    { name: '小满', email: 'xiaoman@example.com', content: '隐藏的评论在管理面板里应该还能看到吧？', parent: 5 },
    { name: '阿茶', email: 'atea@example.com', content: '是的，管理面板会显示「已隐藏」的标记。', parent: 6 },
    { name: '钉子', email: 'dingzi@example.com', content: '同一秒发出的两条评论，看看排序稳不稳定。' },
    { name: '钉子', email: 'dingzi@example.com', content: '这是第二条，和上一条同一秒。', sameSecond: true },
    { name: '小满', email: 'xiaoman@example.com', content: '多行内容测试：\n第一行\n第二行\n\n空行之后还有第三行。', parent: 8 },
    { name: '老周', email: 'zhou@example.com', content: '回复一下上面的多行内容。', parent: 10 },
    { name: '阿茶', email: 'atea@example.com', content: '嵌套到第五层了，再往下应该就不再缩进。', parent: 11 },
    { name: '小满', email: 'xiaoman@example.com', content: '第六层。', parent: 12 },
    { name: '管理员', email: 'admin@example.com', content: '第七层，管理员也来凑个热闹。', byAdmin: true, parent: 13 },
    { name: '钉子', email: 'dingzi@example.com', content: '回到顶层，说说手机端的效果。' },
    { name: '阿茶', email: 'atea@example.com', content: '手机上看长标题会不会换行？', parent: 15 },
    { name: '老周', email: 'zhou@example.com', content: '应该会的，标题那一列有省略。', parent: 16 },
    { name: '', email: '', content: '这条隐藏的评论是管理员发的。', hidden: true, byAdmin: true },
    { name: '小满', email: 'xiaoman@example.com', content: '公开评论计数不应该把隐藏的评论算进去。', parent: 18 },
    { name: '钉子', email: 'dingzi@example.com', content: '页头会显示第一条评论发表于什么时候。' },
    { name: '阿茶', email: 'atea@example.com', content: '时间跨度几个月，看看排序对不对。', parent: 20 },
    { name: '老周', email: 'zhou@example.com', content: '最后一条公开评论。' },
    { name: '小满', email: 'xiaoman@example.com', content: '还有一条隐藏的，用来凑数。', hidden: true },
  ],
  [
    { name: '小满', email: 'xiaoman@example.com', content: '这个讨论没有标题，列表里应该显示「未命名讨论」。' },
    { name: '阿茶', email: 'atea@example.com', content: '对，标题留空是允许的。', parent: 0 },
    { name: '老周', email: 'zhou@example.com', content: '页面地址是 https://example.com/posts/untitled' },
    { name: '钉子', email: 'dingzi@example.com', content: '第二条回复。', parent: 1 },
    { name: '', email: '', content: '匿名用户。' },
    { name: '管理员', email: 'admin@example.com', content: '管理员补充一句。', byAdmin: true },
  ],
  [
    { name: '阿茶', email: 'atea@example.com', content: '标题很长，看看列表里会不会把评论数列挤掉。' },
    { name: '小满', email: 'xiaoman@example.com', content: '应该不会，标题那一列有省略号。', parent: 0 },
    { name: '老周', email: 'zhou@example.com', content: '在手机上看更明显。' },
    { name: '钉子', email: 'dingzi@example.com', content: '长标题在讨论详情的页头也会换行。', parent: 2 },
    { name: '', email: '', content: '匿名。' },
    { name: '管理员', email: 'admin@example.com', content: '管理员。', byAdmin: true },
    { name: '小满', email: 'xiaoman@example.com', content: '回复管理员。', parent: 5 },
    { name: '阿茶', email: 'atea@example.com', content: '最后一条。' },
  ],
  [
    { name: '老周', email: 'zhou@example.com', content: '这个讨论已经锁定了。' },
    { name: '小满', email: 'xiaoman@example.com', content: '锁定之后还能在管理面板里看。', parent: 0 },
    { name: '钉子', email: 'dingzi@example.com', content: '但是不能在页面上回复。' },
    { name: '', email: '', content: '匿名的。' },
    { name: '管理员', email: 'admin@example.com', content: '管理员也不能回复了。', byAdmin: true },
  ],
  [
    { name: '钉子', email: 'dingzi@example.com', content: `超长单词：${'A'.repeat(200)}` },
    { name: '小满', email: 'xiaoman@example.com', content: `还有一条很长的链接：https://example.com/${'very-long-path/'.repeat(8)}` },
    { name: '阿茶', email: 'atea@example.com', content: '长单词会不会把气泡撑破？', parent: 0 },
    { name: '老周', email: 'zhou@example.com', content: '应该会自动换行。', parent: 2 },
    { name: '', email: '', content: `匿名的长单词：${'B'.repeat(120)}` },
    { name: '管理员', email: 'admin@example.com', content: '管理员也来发一个长单词。', byAdmin: true },
    { name: '小满', email: 'xiaoman@example.com', content: '回复管理员。', parent: 5 },
    { name: '钉子', email: 'dingzi@example.com', content: `多行加超长单词：\n${'C'.repeat(80)}\n第二行` },
    { name: '阿茶', email: 'atea@example.com', content: '最后一条。', parent: 7 },
    { name: '老周', email: 'zhou@example.com', content: '隐藏的长单词。', hidden: true },
  ],
  [
    { name: '小满', email: 'xiaoman@example.com', content: '多行内容：\n\n```js\nconst a = 1;\nconsole.log(a);\n```\n\n上面是代码块。' },
    { name: '阿茶', email: 'atea@example.com', content: '引用：\n> 第一行\n> 第二行\n\n结束。', parent: 0 },
    { name: '老周', email: 'zhou@example.com', content: '列表：\n- 一\n- 二\n- 三' },
    { name: '钉子', email: 'dingzi@example.com', content: '空行测试：\n\n\n\n四行空行之后。' },
    { name: '', email: '', content: '匿名多行：\n第一行\n第二行' },
    { name: '管理员', email: 'admin@example.com', content: '管理员多行。', byAdmin: true },
    { name: '小满', email: 'xiaoman@example.com', content: '回复管理员的多行。', parent: 5 },
    { name: '阿茶', email: 'atea@example.com', content: `很长的多行内容：\n${Array.from({ length: 12 }, (_, index) => `第 ${index + 1} 行，用来看看长内容在气泡里怎么换行。`).join('\n')}` },
    { name: '老周', email: 'zhou@example.com', content: '回复上面。', parent: 7 },
    { name: '钉子', email: 'dingzi@example.com', content: '隐藏的。', hidden: true },
    { name: '小满', email: 'xiaoman@example.com', content: '最后一条公开。' },
    { name: '阿茶', email: 'atea@example.com', content: '隐藏的。', hidden: true },
  ],
  [
    { name: '阿茶', email: 'atea@example.com', content: '这条讨论的评论会穿插在别的讨论之间。' },
    { name: '小满', email: 'xiaoman@example.com', content: '看看时间排序对不对。', parent: 0 },
    { name: '老周', email: 'zhou@example.com', content: '同一秒的两条。' },
    { name: '老周', email: 'zhou@example.com', content: '同一秒的第二条。', sameSecond: true },
    { name: '钉子', email: 'dingzi@example.com', content: '回复同一秒的那条。', parent: 2 },
    { name: '', email: '', content: '匿名的。' },
    { name: '管理员', email: 'admin@example.com', content: '管理员。', byAdmin: true },
    { name: '阿茶', email: 'atea@example.com', content: '结束。', parent: 6 },
    // 被回复的评论在别的讨论里：评论页不该显示「回复 某某」
    { name: '钉子', email: 'dingzi@example.com', content: '这条回复指向别的讨论里的评论，不该显示「回复 某某」。', parentThread: 0, parent: 0 },
  ],
];

/** 锚点场景用的评论：最长那个讨论的中间一条 */
const ANCHOR_THREAD_INDEX = 0;
const ANCHOR_LOCAL_INDEX = 12;
/** 标题最长的那个讨论，评论页的场景用它看标题会不会收在一行 */
const LONG_TITLE_THREAD_INDEX = 2;

/**
 * 生成固定假数据。评论按讨论轮转排进同一条时间线，所以讨论之间的时间是交错的。
 * 首末评论时间包含隐藏评论，评论计数不包含，和 model.refreshThreadSQL 一致。
 */
function buildFixture() {
  const threads = THREAD_SPECS.map((spec, index) => ({ ...spec, id: index + 1 }));
  const order = [];
  const cursors = threads.map(() => 0);
  for (let more = true; more; ) {
    more = false;
    for (const [threadIndex] of threads.entries()) {
      const spec = POST_SPECS[threadIndex][cursors[threadIndex]];
      if (!spec) continue;
      order.push({ threadIndex, localIndex: cursors[threadIndex], spec });
      cursors[threadIndex] += 1;
      more = true;
    }
  }

  const times = [];
  order.forEach((entry, index) => {
    const previous = times[index - 1];
    times.push(
      entry.spec.sameSecond && previous !== undefined
        ? previous
        : BASE_TIME + index * STEP_MS + (index % 6) * EXTRA_MS,
    );
  });

  const idByLocal = threads.map(() => new Map());
  order.forEach((entry, index) => idByLocal[entry.threadIndex].set(entry.localIndex, index + 1));

  const posts = order.map((entry, index) => {
    const { spec } = entry;
    const email = spec.email ?? '';
    return {
      id: index + 1,
      threadId: entry.threadIndex + 1,
      name: spec.name ?? '',
      email,
      emailHashed: createHash('sha256').update(email || 'anonymous').digest('hex').slice(0, 32),
      website: spec.website ?? '',
      parent:
        spec.parent === undefined
          ? 0
          : idByLocal[spec.parentThread ?? entry.threadIndex].get(spec.parent),
      content: spec.content,
      hidden: spec.hidden ? 1 : 0,
      byAdmin: spec.byAdmin ? 1 : 0,
      receiveEmail: 0,
      editKey: `edit-${index + 1}`,
      createdAt: times[index],
      updatedAt: times[index],
      origContent: spec.content,
      avatar: '',
      rating: 0,
    };
  });

  for (const thread of threads) {
    const own = posts.filter((post) => post.threadId === thread.id);
    thread.amount = own.filter((post) => post.hidden === 0).length;
    thread.firstPostAt = own.length ? Math.min(...own.map((post) => post.createdAt)) : 0;
    thread.latestPostAt = own.length ? Math.max(...own.map((post) => post.createdAt)) : 0;
  }

  return {
    threads,
    posts,
    anchorThreadId: ANCHOR_THREAD_INDEX + 1,
    anchorPostId: idByLocal[ANCHOR_THREAD_INDEX].get(ANCHOR_LOCAL_INDEX),
  };
}

/** 把假数据写进程序建好的 pomment.db */
function writeFixture(dbPath) {
  const fixture = buildFixture();
  const db = new DatabaseSync(dbPath);
  const insert = (table, columns, rows) => {
    const statement = db.prepare(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    );
    for (const row of rows) statement.run(...row);
  };
  try {
    db.exec('BEGIN');
    insert(
      'threads',
      ['id', 'slug', 'url', 'title', 'first_post_at', 'latest_post_at', 'amount', 'locked'],
      fixture.threads.map((thread) => [
        thread.id,
        thread.slug,
        thread.url,
        thread.title,
        thread.firstPostAt,
        thread.latestPostAt,
        thread.amount,
        thread.locked ? 1 : 0,
      ]),
    );
    insert(
      'posts',
      [
        'id', 'thread_id', 'name', 'email', 'email_hashed', 'website', 'parent', 'content', 'hidden',
        'by_admin', 'receive_email', 'edit_key', 'created_at', 'updated_at', 'orig_content', 'avatar', 'rating',
      ],
      fixture.posts.map((post) => [
        post.id,
        post.threadId,
        post.name,
        post.email,
        post.emailHashed,
        post.website,
        post.parent,
        post.content,
        post.hidden,
        post.byAdmin,
        post.receiveEmail,
        post.editKey,
        post.createdAt,
        post.updatedAt,
        post.origContent,
        post.avatar,
        post.rating,
      ]),
    );
    db.exec('COMMIT');
  } finally {
    db.close();
  }

  const anchorThread = fixture.threads[ANCHOR_THREAD_INDEX];
  return {
    threadCount: fixture.threads.length,
    postCount: fixture.posts.length,
    threadId: anchorThread.id,
    threadTitle: anchorThread.title,
    threadPostCount: fixture.posts.filter((post) => post.threadId === anchorThread.id).length,
    anchorPostId: fixture.anchorPostId,
    longTitle: fixture.threads[LONG_TITLE_THREAD_INDEX].title,
  };
}

/** 把 example/config.toml 改成：本机地址、空闲端口、能登录的密码、连不上的本机邮件服务器 */
function renderConfig(text, port) {
  let section = '';
  let inAdminUser = false;
  return text
    .split('\n')
    .map((line) => {
      const header = line.match(/^\[\[?([^\]]+)\]\]?$/);
      if (header) {
        section = header[1];
        inAdminUser = section === 'admin.user';
        return line;
      }
      if (inAdminUser && /^\s*password\s*=/.test(line)) return `password = "${ADMIN_PASSWORD_HASH}"`;
      if (section === 'system') {
        if (/^\s*host\s*=/.test(line)) return 'host = "127.0.0.1"';
        if (/^\s*port\s*=/.test(line)) return `port = ${port}`;
        if (/^\s*url\s*=/.test(line)) return `url = "http://127.0.0.1:${port}"`;
      }
      // 示例里是 Mailgun，发信测试会真的请求外网。端口 1 没有人监听，发信会立刻失败
      if (section === 'email') {
        if (/^\s*mode\s*=/.test(line)) return 'mode = "smtp"';
        if (/^\s*smtpHost\s*=/.test(line)) return 'smtpHost = "127.0.0.1"';
        if (/^\s*smtpPort\s*=/.test(line)) return 'smtpPort = 1';
      }
      return line;
    })
    .join('\n');
}

function freePort() {
  return new Promise((resolvePromise, reject) => {
    const server = createServer();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolvePromise(port));
    });
  });
}

function startServer(binary, dir) {
  const child = spawn(binary, ['--path', dir, 'start'], { stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  child.stdout.on('data', (chunk) => {
    log += chunk;
  });
  child.stderr.on('data', (chunk) => {
    log += chunk;
  });
  return { child, log: () => log };
}

async function waitForReady(server, origin, timeout = 20000) {
  const deadline = Date.now() + timeout;
  for (;;) {
    if (server.child.exitCode !== null) {
      throw new Error(`server exited with ${server.child.exitCode} before becoming ready:\n${server.log()}`);
    }
    try {
      const response = await fetch(`${origin}/dashboard/`);
      if (response.ok) return;
    } catch {
      // 还没监听
    }
    if (Date.now() > deadline) throw new Error(`server did not become ready at ${origin}:\n${server.log()}`);
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 200));
  }
}

async function stopServer(server) {
  const { child } = server;
  if (child.exitCode !== null) return;
  child.kill('SIGTERM');
  await new Promise((resolvePromise) => {
    const timer = setTimeout(() => child.kill('SIGKILL'), 5000);
    timer.unref();
    child.once('exit', () => {
      clearTimeout(timer);
      resolvePromise();
    });
  });
}

/** 准备数据、启动程序、把 origin 和假数据摘要交给 fn，最后关掉并清理 */
async function withServer(binary, fn) {
  const dir = await mkdtemp(join(tmpdir(), 'pomment-ui-capture-'));
  let server;
  try {
    await cp(EXAMPLE_DIR, dir, { recursive: true });
    const port = await freePort();
    const origin = `http://127.0.0.1:${port}`;
    await writeFile(
      join(dir, 'config.toml'),
      renderConfig(await readFile(join(dir, 'config.toml'), 'utf8'), port),
    );

    // 先启动一次，让程序建出 pomment.db
    server = startServer(binary, dir);
    await waitForReady(server, origin);
    await stopServer(server);

    const fixture = writeFixture(join(dir, 'pomment.db'));
    console.log(
      `fixture: ${fixture.threadCount} threads, ${fixture.postCount} posts, anchor post ${fixture.anchorPostId}`,
    );

    server = startServer(binary, dir);
    await waitForReady(server, origin);
    return await fn({ origin, panelUrl: `${origin}/dashboard/`, fixture });
  } finally {
    if (server) await stopServer(server);
    await rm(dir, { recursive: true, force: true });
  }
}

/**
 * 关掉局部光栅化。开着的时候，整页截图里圆角边框的抗锯齿会随每次启动差 1/255
 * （实测约四分之一概率），改前改后对比会凭空多出一块差异。
 */
const CHROMIUM_ARGS = ['--disable-partial-raster'];

function launchBrowser(options = {}) {
  return chromium.launch({ ...options, args: [...CHROMIUM_ARGS, ...(options.args ?? [])] });
}

/** 固定的 identicon，头像不依赖外网，也不会每次不一样 */
function identiconSvg(hash) {
  const size = 5;
  const color = `hsl(${parseInt(hash.slice(0, 6), 16) % 360} 55% 45%)`;
  const cells = [];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < Math.ceil(size / 2); x += 1) {
      if (parseInt(hash[(y * size + x) % hash.length], 16) % 2 !== 0) continue;
      cells.push(`<rect x="${x}" y="${y}" width="1" height="1"/>`);
      if (x !== size - 1 - x) cells.push(`<rect x="${size - 1 - x}" y="${y}" width="1" height="1"/>`);
    }
  }
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 7 7" shape-rendering="crispEdges">' +
    `<rect x="-1" y="-1" width="7" height="7" fill="#f4f4f5"/><g fill="${color}">${cells.join('')}</g></svg>`
  );
}

/** 登录一次，把 cookie 存成 storageState 给每个场景复用 */
async function signIn(browser, ctx) {
  const context = await browser.newContext({ baseURL: ctx.origin, locale: LOCALE, timezoneId: TIMEZONE });
  try {
    const page = await context.newPage();
    await page.goto(ctx.panelUrl);
    await page.locator('input[autocomplete="username"]').fill(ADMIN_USER);
    await page.locator('input[autocomplete="current-password"]').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: '登录' }).click();
    await expect(page.getByRole('table')).toBeVisible();
    return await context.storageState();
  } finally {
    await context.close();
  }
}

/** 每个场景一个 context：固定视口、主题、语言、时区，拦掉外网请求 */
async function openContext(browser, viewport, colorScheme, storageState, recordVideo) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    colorScheme,
    locale: LOCALE,
    timezoneId: TIMEZONE,
    reducedMotion: 'reduce',
    storageState,
    ...(recordVideo === undefined ? {} : { recordVideo }),
  });
  await context.addInitScript((theme) => {
    try {
      localStorage.setItem('koi-theme', theme);
    } catch {
      // 没有同源存储时主题跟着系统走
    }
  }, colorScheme);
  const blocked = [];
  await context.route(EXTERNAL, async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname.endsWith('gravatar.com')) {
      await route.fulfill({
        status: 200,
        contentType: 'image/svg+xml',
        body: identiconSvg(url.pathname.split('/').pop() || '0'),
      });
      return;
    }
    blocked.push(route.request().url());
    await route.fulfill({ status: 204 });
  });
  return { context, blocked };
}

/** 收集控制台错误、页面异常和失败的请求。ignore 里的 URL 是场景故意制造的 */
function watchProblems(page, blocked, ignore = []) {
  const problems = [];
  const ignored = (url) =>
    url.includes('/favicon.ico') || blocked.includes(url) || ignore.some((pattern) => pattern.test(url));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    if (!ignored(message.location()?.url ?? '')) problems.push(`console error: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
  page.on('requestfailed', (request) => {
    if (!ignored(request.url())) problems.push(`request failed: ${request.url()} ${request.failure()?.errorText}`);
  });
  page.on('response', (response) => {
    if (response.status() >= 400 && !ignored(response.url())) {
      problems.push(`http ${response.status()}: ${response.url()}`);
    }
  });
  return problems;
}

/** 固定并发数的任务池 */
async function runPool(items, size, run) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const item = items[next];
        next += 1;
        await run(item);
      }
    }),
  );
}

/** 开一个固定时钟、带问题收集的页面 */
async function openPage(browser, viewport, colorScheme, storageState, ignoreProblems, recordVideo) {
  const { context, blocked } = await openContext(browser, viewport, colorScheme, storageState, recordVideo);
  const page = await context.newPage();
  await page.clock.setFixedTime(FIXED_TIME);
  return { page, context, problems: watchProblems(page, blocked, ignoreProblems) };
}

async function captureOne(browser, ctx, root, storageState, { scene, viewport, colorScheme }, problems) {
  const name = `${scene.id}.${viewport.id}.${colorScheme}.png`;
  const { page, context, problems: sceneProblems } = await openPage(
    browser,
    viewport,
    colorScheme,
    storageState,
    scene.ignoreProblems,
  );
  try {
    await scene.run(page, ctx);
    const path = join(root, name);
    await page.screenshot({ path, animations: 'disabled', caret: 'hide', fullPage: scene.fullPage !== false });
    console.log(path);
  } catch (error) {
    problems.push(`${name}: scene failed: ${error.message}`);
  } finally {
    await context.close();
  }
  problems.push(...sceneProblems.map((problem) => `${name}: ${problem}`));
}

async function capture(phase, ctx, output) {
  const root = join(output, phase);
  await mkdir(root, { recursive: true });
  const browser = await launchBrowser();
  const problems = [];
  try {
    const storageState = await signIn(browser, ctx);
    const tasks = [];
    for (const scene of selected(SCENES, phase)) {
      for (const viewport of VIEWPORTS) {
        if (scene.viewports && !scene.viewports.includes(viewport.id)) continue;
        for (const colorScheme of THEMES) tasks.push({ scene, viewport, colorScheme });
      }
    }
    await runPool(tasks, CONCURRENCY, (task) => captureOne(browser, ctx, root, storageState, task, problems));
  } finally {
    await browser.close();
  }
  reportProblems(problems);
}

async function record(ctx, output) {
  const root = join(output, 'record');
  await mkdir(root, { recursive: true });
  const browser = await launchBrowser({ slowMo: 250 });
  try {
    const storageState = await signIn(browser, ctx);
    for (const flow of selected(RECORD_FLOWS, 'record')) {
      const viewport = VIEWPORTS.find((item) => item.id === (flow.viewport ?? 'desktop'));
      const videoDir = await mkdtemp(join(tmpdir(), 'pomment-video-'));
      const { page, context, problems } = await openPage(browser, viewport, 'light', storageState, flow.ignoreProblems, {
        dir: videoDir,
        size: { width: viewport.width, height: viewport.height },
      });
      try {
        await flow.run(page, ctx);
      } catch (error) {
        problems.push(`flow failed: ${error.message}`);
      } finally {
        const video = page.video();
        await context.close();
        if (video) await video.saveAs(join(root, `${flow.id}.webm`));
        await rm(videoDir, { recursive: true, force: true });
      }
      reportProblems(problems.map((problem) => `${flow.id}: ${problem}`));
      console.log(join(root, `${flow.id}.webm`));
    }
  } finally {
    await browser.close();
  }
}

function reportProblems(problems) {
  if (problems.length === 0) return;
  console.error(`\n${problems.length} problem(s):`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exitCode = 1;
}

async function compare(output) {
  const beforeDir = join(output, 'before');
  const afterDir = join(output, 'after');
  const compareDir = join(output, 'compare');
  await mkdir(compareDir, { recursive: true });
  const before = new Set(await readdir(beforeDir).catch(() => []));
  const after = await readdir(afterDir).catch(() => null);
  assert(after, `no after screenshots in ${afterDir}; run the after phase first`);
  const names = after.filter((name) => name.endsWith('.png') && name.startsWith(ONLY)).sort();
  assert(names.length > 0, `no after screenshots in ${afterDir}`);

  const browser = await launchBrowser();
  try {
    for (const name of names) {
      const path = join(compareDir, name);
      if (!before.has(name)) {
        await cp(join(afterDir, name), path);
        console.log(`${path} (after only)`);
        continue;
      }
      const cell = (label, dir) =>
        `<figure><figcaption>${label}</figcaption><img src="${pathToFileURL(join(dir, name)).href}"></figure>`;
      const htmlPath = join(compareDir, `${name}.html`);
      await writeFile(
        htmlPath,
        `<!doctype html><meta charset="utf-8"><style>
          body{margin:0;padding:16px;background:#888;font:600 14px system-ui,sans-serif;color:#fff}
          h1{margin:0 0 12px;font-size:14px}
          .row{display:flex;gap:16px;align-items:flex-start}
          figure{margin:0}figcaption{margin-bottom:6px}
          img{display:block;border:1px solid #000}
        </style><h1>${name}</h1><div class="row">${cell('before', beforeDir)}${cell('after', afterDir)}</div>`,
      );
      const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
      await page.goto(pathToFileURL(htmlPath).href);
      await page.waitForLoadState('load');
      const width = await page.evaluate(() => {
        const figures = [...document.querySelectorAll('figure')];
        const total = figures.reduce((sum, figure) => sum + figure.getBoundingClientRect().width, 0);
        return Math.ceil(total + 16 * (figures.length + 1));
      });
      await page.setViewportSize({ width, height: 800 });
      await page.screenshot({ path, fullPage: true });
      await page.close();
      console.log(path);
    }
  } finally {
    await browser.close();
  }
}

const [phase, ...rest] = process.argv.slice(2);
if (phase === 'compare') {
  await compare(resolve(rest[0] ?? DEFAULT_OUTPUT));
} else if (phase === 'record') {
  assert(rest[0], 'record needs the path to a built pomment-go');
  await withServer(resolve(rest[0]), (ctx) => record(ctx, resolve(rest[1] ?? DEFAULT_OUTPUT)));
} else {
  assert(phase === 'before' || phase === 'after', 'Choose before, after, compare or record');
  assert(rest[0], `${phase} needs the path to a built pomment-go`);
  await withServer(resolve(rest[0]), (ctx) => capture(phase, ctx, resolve(rest[1] ?? DEFAULT_OUTPUT)));
}
