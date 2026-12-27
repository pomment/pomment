import { createFileRoute } from '@tanstack/react-router';
import { MailTestPage } from '../pages/MailTestPage';

export const Route = createFileRoute('/mail-test')({ staticData: { title: '发信测试' }, component: MailTestPage });
