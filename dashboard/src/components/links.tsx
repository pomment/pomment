import { createLink } from '@tanstack/react-router';
import { Button, IconButton } from '@tuuject/koi-react/button';
import { Link } from '@tuuject/koi-react/link';

// 外观是 Koi 组件，跳转由路由处理
export const AppLink = createLink(Link);
export const ButtonLink = createLink(Button);
export const IconButtonLink = createLink(IconButton);
