import { IconButton } from '@tuuject/koi-react/button';
import { ExternalIcon } from '@tuuject/koi-react/icons';
import { Skeleton } from '@tuuject/koi-react/skeleton';
import { css, cx } from '@tuuject/koi-react/styled-system/css';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from '@tuuject/koi-react/table';
import { formatDate, validHttpUrl } from '../../lib/utils';
import type { Thread } from '../../types';
import { CommentsIcon, EditIcon } from '../icons';
import { AppLink, IconButtonLink } from '../links';
import { ThreadStatusBadge } from './ThreadStatusBadge';

const SKELETON_ROWS = 8;
const skeleton = css({ display: 'inline-block', maxWidth: '100%', verticalAlign: 'middle', borderRadius: 'sm' });
/** 放不下时先收起页面地址，把宽度留给标题。操作里的按钮仍然能打开页面。 */
const addressCell = css({ display: 'none', '@container (min-width: 1080px)': { display: 'table-cell' } });

export function ThreadTable({
  threads,
  latestFirst,
  onToggleSort,
}: {
  /** 还没有加载完成时为 undefined */
  threads: Thread[] | undefined;
  latestFirst: boolean;
  onToggleSort: () => void;
}) {
  return (
    <div className={css({ containerType: 'inline-size' })}>
      <Table layout="fixed" aria-busy={!threads || undefined} className={css({ minWidth: '720px' })}>
        <TableCaption>讨论列表</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHeaderCell>标题</TableHeaderCell>
            <TableHeaderCell align="end" style={{ width: 96 }}>
              评论
            </TableHeaderCell>
            <TableHeaderCell align="center" style={{ width: 112 }}>
              状态
            </TableHeaderCell>
            <TableHeaderCell style={{ width: 200 }} sort={latestFirst ? 'desc' : 'asc'} onSort={onToggleSort}>
              最近评论
            </TableHeaderCell>
            <TableHeaderCell className={addressCell}>页面地址</TableHeaderCell>
            <TableHeaderCell align="end" style={{ width: 132 }}>
              操作
            </TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableBody>
          {threads
            ? threads.map((thread) => <ThreadRow key={thread.id} thread={thread} />)
            : Array.from({ length: SKELETON_ROWS }, (_, index) => <SkeletonRow key={index} />)}
        </TableBody>
      </Table>
    </div>
  );
}

function ThreadRow({ thread }: { thread: Thread }) {
  const id = String(thread.id);
  const title = thread.title || '未命名讨论';
  const address = thread.url || thread.slug;
  return (
    <TableRow>
      <TableCell>
        <AppLink
          variant="plain"
          to="/threads/$id"
          params={{ id }}
          title={title}
          className={css({ color: 'text', _hover: { color: 'text-brand' } })}
        >
          {title}
        </AppLink>
      </TableCell>
      <TableCell align="end">{thread.amount}</TableCell>
      <TableCell align="center">
        <ThreadStatusBadge locked={thread.locked} />
      </TableCell>
      <TableCell>{formatDate(thread.latestPostAt)}</TableCell>
      <TableCell title={address} className={cx(addressCell, css({ color: 'text-muted' }))}>
        <bdi dir="ltr">{address}</bdi>
      </TableCell>
      {/* 去掉上下留白，36px 的按钮才不会撑高行 */}
      <TableCell align="end" paddingBlock="none">
        <span className={css({ display: 'flex', justifyContent: 'flex-end', marginInlineEnd: '-2' })}>
          {validHttpUrl(thread.url) && (
            <IconButton
              href={thread.url}
              target="_blank"
              rel="noopener noreferrer"
              icon={<ExternalIcon />}
              label="在新标签页打开页面"
            />
          )}
          <IconButtonLink to="/threads/$id/edit" params={{ id }} icon={<EditIcon />} label="编辑讨论" />
          <IconButtonLink to="/threads/$id" params={{ id }} icon={<CommentsIcon />} label="查看评论" />
        </span>
      </TableCell>
    </TableRow>
  );
}

function SkeletonRow() {
  return (
    <TableRow>
      <TableCell>
        <Skeleton as="span" className={skeleton}>
          一篇文章的标题大概这么长
        </Skeleton>
      </TableCell>
      <TableCell align="end">
        <Skeleton as="span" className={skeleton}>
          12
        </Skeleton>
      </TableCell>
      <TableCell align="center">
        <Skeleton as="span" className={skeleton}>
          <ThreadStatusBadge locked={false} />
        </Skeleton>
      </TableCell>
      <TableCell>
        <Skeleton as="span" className={skeleton}>
          {formatDate(1_700_000_000_000)}
        </Skeleton>
      </TableCell>
      <TableCell className={addressCell}>
        <Skeleton as="span" className={skeleton}>
          https://example.com/posts/hello-world
        </Skeleton>
      </TableCell>
      <TableCell />
    </TableRow>
  );
}
