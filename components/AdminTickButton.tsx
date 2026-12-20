'use client';

import { useState } from 'react';

export default function AdminTickButton({ onTickComplete }: { onTickComplete?: () => void }) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  async function runTick() {
    if (!confirm('1ティック進めて試合を実行しますか？')) return;
    setLoading(true);
    setMessage('');

    try {
      const response = await fetch('/api/admin/tick', { method: 'POST' });
      const data = await response.json();

      if (!response.ok) {
        setMessage(data.error ?? '実行に失敗しました。');
      } else if (data.result?.message) {
        setMessage(data.result.message);
      } else {
        setMessage(`第${data.result.tick ?? '-'}節の試合を実行しました。`);
        if (onTickComplete) onTickComplete();
      }
    } catch {
      setMessage('通信エラーが発生しました。');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section style={{ padding: '12px 16px', background: '#efefec', border: '1px solid #dcdcd8', borderRadius: 6, fontSize: '0.85rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <span style={{ color: '#555', fontWeight: 600 }}>管理者メニュー</span>
        <button
          onClick={runTick}
          disabled={loading}
          style={{ padding: '6px 14px', background: '#4a5568', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer', fontSize: '0.82rem' }}
        >
          {loading ? '進行中...' : '手動で1試合進める'}
        </button>
      </div>
      {message && <p style={{ margin: '8px 0 0 0', color: '#222', fontWeight: 600 }}>{message}</p>}
    </section>
  );
}
