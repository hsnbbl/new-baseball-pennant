'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createSupabaseBrowser } from '@/lib/supabaseBrowser';
import AdminTickButton from '@/components/AdminTickButton';

type Team = {
  id: string;
  name: string;
  wins: number;
  losses: number;
  draws: number;
};

type Season = {
  id: string;
  name: string;
  current_tick: number;
  status: string;
};

export default function HomePage() {
  const supabase = createSupabaseBrowser();
  const [teams, setTeams] = useState<Team[]>([]);
  const [season, setSeason] = useState<Season | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMsg, setAuthMsg] = useState('');

  async function loadData() {
    const { data: { user } } = await supabase.auth.getUser();
    setUserEmail(user?.email ?? null);

    const { data: seasonData } = await supabase
      .from('seasons')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    setSeason(seasonData);

    const { data: teamData } = await supabase
      .from('teams')
      .select('*')
      .order('wins', { ascending: false });
    setTeams(teamData ?? []);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleSignUp() {
    const { error } = await supabase.auth.signUp({ email, password });
    setAuthMsg(error ? error.message : '登録しました！そのままログイン状態になります。');
    loadData();
  }

  async function handleSignIn() {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setAuthMsg(error ? error.message : 'ログインしました！');
    loadData();
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    setUserEmail(null);
    setAuthMsg('ログアウトしました。');
  }

  return (
    <main style={{ maxWidth: 800, margin: '40px auto', padding: 20, fontFamily: 'sans-serif' }}>
      <h1>⚾ オンライン野球ペナントシミュレーター</h1>

      {season && (
        <p style={{ fontSize: '1.1rem', fontWeight: 'bold' }}>
          現在のシーズン：{season.name}（進行度：{season.current_tick} / 140 試合）
        </p>
      )}

      <nav style={{ display: 'flex', gap: 16, margin: '20px 0' }}>
        <Link href="/player" style={{ padding: '10px 16px', background: '#0070f3', color: '#fff', borderRadius: 6, textDecoration: 'none' }}>
          ▶ 選手画面へ
        </Link>
        <Link href="/manager" style={{ padding: '10px 16px', background: '#10b981', color: '#fff', borderRadius: 6, textDecoration: 'none' }}>
          ▶ 監督画面へ
        </Link>
      </nav>

      <section style={{ margin: '24px 0', padding: 16, border: '1px solid #ddd', borderRadius: 8 }}>
        <h2>ユーザー認証</h2>
        {userEmail ? (
          <div>
            <p>ログイン中：<strong>{userEmail}</strong></p>
            <button onClick={handleSignOut}>ログアウト</button>
          </div>
        ) : (
          <div>
            <input
              type="email"
              placeholder="メールアドレス"
              value={email}
              onChange={e => setEmail(e.target.value)}
              style={{ marginRight: 8, padding: 6 }}
            />
            <input
              type="password"
              placeholder="パスワード（6文字以上）"
              value={password}
              onChange={e => setPassword(e.target.value)}
              style={{ marginRight: 8, padding: 6 }}
            />
            <button onClick={handleSignIn} style={{ marginRight: 8 }}>ログイン</button>
            <button onClick={handleSignUp}>新規登録</button>
          </div>
        )}
        {authMsg && <p style={{ color: '#d97706' }}>{authMsg}</p>}
      </section>

      <section style={{ margin: '24px 0' }}>
        <h2>🏆 順位表</h2>
        <table border={1} cellPadding={8} style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'center' }}>
          <thead>
            <tr style={{ background: '#f3f4f6' }}>
              <th>順位</th>
              <th>球団名</th>
              <th>勝利</th>
              <th>敗戦</th>
              <th>引分</th>
            </tr>
          </thead>
          <tbody>
            {teams.map((t, i) => (
              <tr key={t.id}>
                <td>{i + 1}</td>
                <td>{t.name}</td>
                <td>{t.wins}</td>
                <td>{t.losses}</td>
                <td>{t.draws}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <AdminTickButton />
    </main>
  );
}
