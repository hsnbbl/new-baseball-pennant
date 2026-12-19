
'use client';

import { useState } from 'react';

export default function AdminTickButton() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  async function runTick() {
    if (!confirm('1ティック進めて試合を実行しますか？')) {
      return;
    }

    setLoading(true);
    setMessage('');

    try {
      const response = await fetch('/api/admin/tick', {
        method: 'POST'
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.error ?? '実行に失敗しました。');
      } else {
        setMessage(
          `ティック${data.result.tick ?? '-'}の試合を実行しました。`
        );
      }
    } catch {
      setMessage('通信エラーが発生しました。');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section style={{ margin: '20px 0', padding: 20, border: '1px solid #ccc' }}>
      <h2>管理者機能</h2>

      <button onClick={runTick} disabled={loading}>
        {loading
          ? '試合進行中...'
          : '手動で1試合進める（テスト実行）'}
      </button>

      {message && <p>{message}</p>}
    </section>
  );
}
