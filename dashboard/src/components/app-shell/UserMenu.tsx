import { useMutation } from '@tanstack/react-query';
import { Avatar } from '@tuuject/koi-react/avatar';
import { ChevronDownIcon } from '@tuuject/koi-react/icons';
import { Menu } from '@tuuject/koi-react/menu';
import { css } from '@tuuject/koi-react/styled-system/css';
import { useToast } from '@tuuject/koi-react/toast';
import { sizes } from '@tuuject/koi-tokens/dimensions';
import { api } from '../../api';
import { clearAdminData, queryClient, queryKeys } from '../../lib/query';
import { errorText } from '../../lib/utils';
import { useIdentityStore } from '../../stores/identity';
import { useUiStore } from '../../stores/ui';
import { IdentityIcon, LogoutIcon } from '../icons';
import { focusRing } from './shared';

export function UserMenu() {
  const { toast } = useToast();
  const identity = useIdentityStore((state) => state.identity);
  const openIdentity = useUiStore((state) => state.openIdentity);
  const name = identity.name || '管理员';
  const logout = useMutation({
    mutationFn: api.logout,
    onSuccess: () => {
      clearAdminData();
      void queryClient.resetQueries({ queryKey: queryKeys.session });
    },
    onError: (error) => toast({ tone: 'error', title: '退出登录失败', description: errorText(error) }),
  });

  return (
    <Menu
      placement="bottom-end"
      trigger={
        <button
          type="button"
          aria-label="用户菜单"
          className={css({
            display: 'flex',
            alignItems: 'center',
            flexShrink: '0',
            gap: '2',
            height: 'control-md',
            // 头像四周都是 4px，和外框的圆角同心
            paddingInlineStart: '1',
            paddingInlineEnd: { base: '1', md: '3' },
            borderRadius: 'full',
            cursor: 'pointer',
            transitionProperty: 'background-color',
            transitionDuration: 'fast',
            _hover: { bg: 'surface-muted' },
            _focusVisible: focusRing,
            '&[data-popup-open]': { bg: 'surface-muted' },
          })}
        >
          <Avatar name={name} size="sm" />
          <span
            className={css({
              display: { base: 'none', md: 'inline' },
              maxWidth: '160px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              textStyle: 'body',
              color: 'text',
            })}
          >
            {name}
          </span>
          <ChevronDownIcon
            size={sizes['icon-sm']}
            className={css({
              display: { base: 'none', md: 'flex' },
              color: 'text-muted',
              transition: 'transform token(durations.check) token(easings.spring)',
              '[data-popup-open] > &': { transform: 'rotate(180deg)' },
            })}
          />
        </button>
      }
      items={[
        { value: 'identity', label: '回复身份', icon: <IdentityIcon /> },
        { value: 'logout', label: '退出登录', icon: <LogoutIcon />, disabled: logout.isPending },
      ]}
      onSelect={(value) => {
        if (value === 'identity') openIdentity();
        else logout.mutate();
      }}
    />
  );
}
