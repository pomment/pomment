import arrowsRotate from '@iconify-icons/fa7-solid/arrows-rotate';
import bars from '@iconify-icons/fa7-solid/bars';
import calculator from '@iconify-icons/fa7-solid/calculator';
import comment from '@iconify-icons/fa7-solid/comment';
import commentSlash from '@iconify-icons/fa7-solid/comment-slash';
import comments from '@iconify-icons/fa7-solid/comments';
import copy from '@iconify-icons/fa7-solid/copy';
import eye from '@iconify-icons/fa7-solid/eye';
import envelope from '@iconify-icons/fa7-solid/envelope';
import eyeSlash from '@iconify-icons/fa7-solid/eye-slash';
import gripLines from '@iconify-icons/fa7-solid/grip-lines';
import addressCard from '@iconify-icons/fa7-solid/address-card';
import linkSlash from '@iconify-icons/fa7-solid/link-slash';
import moon from '@iconify-icons/fa7-solid/moon';
import paperPlane from '@iconify-icons/fa7-solid/paper-plane';
import pen from '@iconify-icons/fa7-solid/pen';
import plugCircleXmark from '@iconify-icons/fa7-solid/plug-circle-xmark';
import reply from '@iconify-icons/fa7-solid/reply';
import rightFromBracket from '@iconify-icons/fa7-solid/right-from-bracket';
import sun from '@iconify-icons/fa7-solid/sun';
import tableColumns from '@iconify-icons/fa7-solid/table-columns';
import { type BuiltinIconProps, Icon, type IconData } from '@tuuject/koi-react/icons';

function icon(data: IconData) {
  return (props: BuiltinIconProps) => <Icon icon={data} {...props} />;
}

export const CommentIcon = icon(comment);
export const CommentsIcon = icon(comments);
export const CopyIcon = icon(copy);
export const DisconnectedIcon = icon(plugCircleXmark);
export const EditIcon = icon(pen);
export const HideIcon = icon(eyeSlash);
export const IdentityIcon = icon(addressCard);
export const InvalidLinkIcon = icon(linkSlash);
export const LogoutIcon = icon(rightFromBracket);
export const MailIcon = icon(envelope);
export const MenuIcon = icon(bars);
export const MoonIcon = icon(moon);
export const NoCommentsIcon = icon(commentSlash);
export const RecountIcon = icon(calculator);
export const RefreshIcon = icon(arrowsRotate);
export const ReplyIcon = icon(reply);
export const RowsIcon = icon(gripLines);
export const SendIcon = icon(paperPlane);
export const ShowIcon = icon(eye);
export const SidebarIcon = icon(tableColumns);
export const SunIcon = icon(sun);
