import { Button } from '@tuuject/koi-react/button';
import { Card } from '@tuuject/koi-react/card';
import { css } from '@tuuject/koi-react/styled-system/css';
import { useState } from 'react';
import { useCreatePost } from '../../hooks/use-post-mutations';
import { isIdentitySet, useIdentityStore } from '../../stores/identity';
import { useUiStore } from '../../stores/ui';
import { ContentForm } from './ContentForm';

export function CommentComposer({ threadId }: { threadId: number }) {
  const identity = useIdentityStore((state) => state.identity);
  const openIdentity = useUiStore((state) => state.openIdentity);
  const createPost = useCreatePost(threadId, 0);
  const [formKey, setFormKey] = useState(0);

  return (
    <Card>
      <ContentForm
        key={formKey}
        label="新评论"
        onSubmit={(content) => {
          const publish = () => createPost.mutate(content, { onSuccess: () => setFormKey((key) => key + 1) });
          if (isIdentitySet(identity)) publish();
          else openIdentity(publish);
        }}
      >
        <div className={css({ display: 'flex', justifyContent: 'flex-end' })}>
          <Button type="submit" loading={createPost.isPending}>
            发布评论
          </Button>
        </div>
      </ContentForm>
    </Card>
  );
}
