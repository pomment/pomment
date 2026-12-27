import { Field } from '@tuuject/koi-react/field';
import { Input } from '@tuuject/koi-react/input';
import { Select } from '@tuuject/koi-react/select';
import { useState } from 'react';
import type { ThreadStatus, ThreadsSearch } from '../../lib/thread-search';
import { SearchForm } from '../SearchForm';

type Filters = Pick<ThreadsSearch, 'q' | 'status'>;

export function ThreadFilterForm({ value, onSearch }: { value: Filters; onSearch: (filters: Filters) => void }) {
  const [draft, setDraft] = useState({ q: value.q ?? '', status: value.status ?? '' });
  // 地址中的条件改变时（例如后退），表单跟着更新
  const applied = JSON.stringify([value.q, value.status]);
  const [seen, setSeen] = useState(applied);
  if (applied !== seen) {
    setSeen(applied);
    setDraft({ q: value.q ?? '', status: value.status ?? '' });
  }

  return (
    <SearchForm
      appliedCount={[value.q, value.status].filter(Boolean).length}
      onSubmit={() => {
        const q = draft.q.trim();
        setDraft({ ...draft, q });
        onSearch({ q: q || undefined, status: (draft.status as ThreadStatus) || undefined });
      }}
      onReset={() => {
        setDraft({ q: '', status: '' });
        onSearch({});
      }}
    >
      <Field label="关键词">
        <Input
          type="search"
          placeholder="标题、页面地址或 Slug"
          value={draft.q}
          onChange={(event) => setDraft({ ...draft, q: event.target.value })}
        />
      </Field>
      <Field label="状态">
        <Select
          value={draft.status}
          onChange={(event) => setDraft({ ...draft, status: event.target.value as ThreadStatus | '' })}
          options={[
            { value: '', label: '全部状态' },
            { value: 'open', label: '开放中' },
            { value: 'locked', label: '已锁定' },
          ]}
        />
      </Field>
    </SearchForm>
  );
}
