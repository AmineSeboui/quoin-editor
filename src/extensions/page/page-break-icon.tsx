import { Icon, type IconProps } from '../../icons/Icon';

export const PageBreakIcon = (props: IconProps) => (
  <Icon name="separator-horizontal" {...props}>
    <path d="m16 16-4 4-4-4" />
    <path d="M3 12h18" />
    <path d="m8 8 4-4 4 4" />
  </Icon>
);
