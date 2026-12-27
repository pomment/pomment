import { Button } from '@tuuject/koi-react/button';
import { ChatBubble } from '@tuuject/koi-react/chat-bubble';
import { Dialog } from '@tuuject/koi-react/dialog';
import { css } from '@tuuject/koi-react/styled-system/css';
import { useId } from 'react';
import { useCreatePost } from '../../hooks/use-post-mutations';
import type { Post } from '../../types';
import { ContentForm } from './ContentForm';

/** 关闭后仍然保留 post，退场动画中的内容才不会消失 */
export function ReplyDialog({
  threadId,
  post,
  open,
  formKey,
  onOpenChange,
}: {
  threadId: number;
  post: Post | null;
  open: boolean;
  /** 每次打开时改变，用来清空上一次的输入 */
  formKey: number;
  onOpenChange: (open: boolean) => void;
}) {
  const formId = useId();
  const createPost = useCreatePost(threadId, post?.id ?? 0);

  return (
    <Dialog
      open={open}
      // 误点遮罩时不丢失已经写好的内容
      dismissible={false}
      onOpenChange={(next) => {
        if (!createPost.isPending) onOpenChange(next);
      }}
      title={`回复 ${post?.name || '匿名'}`}
      footer={
        <>
          <Button variant="ghost" color="secondary" disabled={createPost.isPending} onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button type="submit" form={formId} loading={createPost.isPending}>
            发布回复
          </Button>
        </>
      }
    >
      <div className={css({ display: 'flex', flexDirection: 'column', gap: '6' })}>
        <ChatBubble
          className={css({
            alignSelf: 'flex-start',
            maxWidth: '100%',
            maxHeight: '8lh',
            overflowY: 'auto',
            whiteSpace: 'pre-wrap',
          })}
        >
          {post?.content}
        </ChatBubble>
        <ContentForm
          key={formKey}
          id={formId}
          label="回复内容"
          onSubmit={(content) => createPost.mutate(content, { onSuccess: () => onOpenChange(false) })}
        />
      </div>
    </Dialog>
  );
}
