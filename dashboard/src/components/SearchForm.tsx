import { Collapsible } from '@base-ui/react/collapsible';
import { Button } from '@tuuject/koi-react/button';
import { Card } from '@tuuject/koi-react/card';
import { ChevronDownIcon, SearchIcon } from '@tuuject/koi-react/icons';
import { css } from '@tuuject/koi-react/styled-system/css';
import { sizes } from '@tuuject/koi-tokens/dimensions';
import { type ReactNode, useState } from 'react';
import { useMediaQuery } from '../hooks/use-media-query';
import { focusRing } from './app-shell/shared';
import { RefreshIcon } from './icons';

interface SearchFormProps {
  /** 已经生效的条件数，手机上收起时显示在标题旁边 */
  appliedCount: number;
  onSubmit: (form: HTMLFormElement) => void;
  onReset: () => void;
  /** 一个条件一个 Field，自动排成一到四列 */
  children: ReactNode;
}

/**
 * 列表页的查询表单，布局和 Koi Admin 的订单页一致：条件按表单自己的宽度分列，按钮在末尾。
 * 手机上收在标题下面，默认收起。
 */
export function SearchForm({ appliedCount, onSubmit, onReset, children }: SearchFormProps) {
  const desktop = useMediaQuery('(min-width: 768px)');
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <Collapsible.Root
      open={desktop || mobileOpen}
      onOpenChange={(open) => {
        // 桌面上没有开关，一直是展开的
        if (!desktop) setMobileOpen(open);
      }}
    >
      <Card
        // 手机上标题行占满整张卡片，留白由标题行和表单自己提供
        padding="none"
        title={
          desktop ? (
            '筛选条件'
          ) : (
            <Collapsible.Trigger
              className={css({
                display: 'flex',
                alignItems: 'center',
                gap: '2',
                width: '100%',
                paddingBlock: '4',
                paddingInline: '5',
                border: 'none',
                bg: 'transparent',
                color: 'text',
                textStyle: 'heading-3',
                textAlign: 'start',
                cursor: 'pointer',
                transitionProperty: 'background-color',
                transitionDuration: 'fast',
                _hover: { bg: 'surface-muted' },
                // 标题行贴着卡片边缘，焦点框画在外面会被圆角裁掉
                _focusVisible: { ...focusRing, outlineOffset: '-2px' },
              })}
            >
              <span>筛选条件</span>
              {appliedCount > 0 && (
                <span className={css({ textStyle: 'small', color: 'text-muted' })}>已筛选 {appliedCount} 项</span>
              )}
              <ChevronDownIcon
                size={sizes['icon-sm']}
                className={css({
                  flexShrink: '0',
                  marginInlineStart: 'auto',
                  color: 'text-muted',
                  transition: 'transform token(durations.check) token(easings.spring)',
                  '[data-panel-open] > &': { transform: 'rotate(180deg)' },
                })}
              />
            </Collapsible.Trigger>
          )
        }
        className={css({ gap: { base: '0', md: '4' }, md: { padding: '5' } })}
      >
        <Collapsible.Panel
          className={css({
            overflow: 'hidden',
            height: 'var(--collapsible-panel-height)',
            transition: 'height token(durations.fast) token(easings.out)',
            '&[data-starting-style], &[data-ending-style]': { height: '0' },
          })}
        >
          <form
            // 校验和提示由各个表单自己处理，不用浏览器的气泡
            noValidate
            className={css({
              display: 'flex',
              flexWrap: 'wrap',
              gap: '6',
              paddingBlockStart: { base: '3', md: '0' },
              paddingInline: { base: '5', md: '0' },
              paddingBlockEnd: { base: '5', md: '0' },
            })}
            onSubmit={(event) => {
              event.preventDefault();
              onSubmit(event.currentTarget);
            }}
          >
            {/* 放不下两列时，按钮换到下一行 */}
            <div className={css({ containerType: 'inline-size', flex: '1 1 480px', minWidth: '0' })}>
              <div
                className={css({
                  display: 'grid',
                  gap: '4',
                  gridTemplateColumns: '1fr',
                  '@container (min-width: 480px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
                  '@container (min-width: 720px)': { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' },
                  '@container (min-width: 1200px)': { gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' },
                })}
              >
                {children}
              </div>
            </div>
            <div
              className={css({
                display: 'flex',
                flex: 'none',
                gap: '2',
                marginInlineStart: 'auto',
                // 标签的高度加间距，按钮和第一行输入框对齐
                paddingBlockStart: '26px',
              })}
            >
              <Button type="submit" iconStart={<SearchIcon />}>
                搜索
              </Button>
              <Button
                variant="ghost"
                color="secondary"
                iconStart={<RefreshIcon />}
                onClick={(event) => {
                  // 没填完整的日期读出来是空值，React 不知道里面有内容，要用原生的重置清掉
                  event.currentTarget.form?.reset();
                  onReset();
                }}
              >
                重置
              </Button>
            </div>
          </form>
        </Collapsible.Panel>
      </Card>
    </Collapsible.Root>
  );
}
