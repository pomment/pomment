import { useState } from 'react';
import { Button, Card, Form, Input, MessagePlugin, Tag } from 'tdesign-react';
import type { Credentials } from '../types';

export function LoginPage({ onLogin, loading }: { onLogin: (credentials: Credentials) => void; loading: boolean }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  function submit() {
    if (loading) return;
    if (!username || !password) return void MessagePlugin.warning('请输入用户名和密码');
    onLogin({ username, password });
  }

  return (
    <main className="login-page">
      <section className="login-intro">
        <div className="brand-mark">P</div>
        <div>
          <span className="eyebrow">POMMENT CONTROL ROOM</span>
          <h1>
            让每一条讨论
            <br />
            都保持清晰。
          </h1>
          <p>审阅评论、管理可见性，并以管理员身份继续对话。</p>
        </div>
        <div className="login-status is-ready">
          <span /> Secure session authentication
        </div>
      </section>
      <section className="login-panel">
        <Card className="login-card" bordered={false}>
          <Tag theme="primary" variant="light">
            ADMIN ACCESS
          </Tag>
          <h2>欢迎回来</h2>
          <p className="muted">请输入管理员用户名和密码。</p>
          <Form layout="vertical" labelAlign="top" onSubmit={submit}>
            <Form.FormItem label="用户名">
              <Input
                name="username"
                autocomplete="username"
                value={username}
                onChange={setUsername}
                placeholder="请输入用户名"
                size="large"
              />
            </Form.FormItem>
            <Form.FormItem label="密码">
              <Input
                type="password"
                name="password"
                autocomplete="current-password"
                value={password}
                onChange={setPassword}
                placeholder="请输入密码"
                size="large"
              />
            </Form.FormItem>
            <Form.FormItem>
              <Button type="submit" theme="primary" size="large" block loading={loading}>
                进入管理台
              </Button>
            </Form.FormItem>
          </Form>
        </Card>
      </section>
    </main>
  );
}
