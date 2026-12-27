import { IconButton } from '@tuuject/koi-react/button';
import { useTheme } from '../../hooks/use-theme';
import { MoonIcon, SunIcon } from '../icons';

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <IconButton
      icon={theme === 'dark' ? <SunIcon /> : <MoonIcon />}
      label={theme === 'dark' ? '切换到浅色' : '切换到深色'}
      onClick={toggle}
    />
  );
}
