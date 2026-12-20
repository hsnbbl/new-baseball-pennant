'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createSupabaseBrowser } from '@/lib/supabaseBrowser';
import AdminTickButton from '@/components/AdminTickButton';

type Team = { id: string; name: string; wins: number; losses: number; draws: number; manager_user_id: string | null };
type Season = { id: string; current_tick: number; status: string };
type Game = { id: string; tick_number: number; home_team_id: string; away_team_id: string; home_score: number; away_score: number; summary_log: string[] };
type Player = { id: string; name: string; is_ai: boolean; career_at_bats: number; career_hits: number; career_home_runs: number; career_wins: number };

export default function HomePage() {
  const supabase = createSupabaseBrowser();
  const [teams, setTeams] = useState<Team[]>([]);
  const [season, setSeason] = useState<Season | null>(null);
  const [games, setGames] = useState<Game[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMsg, setAuthMsg] = useState('');

  async function loadData() {
    const { data: { user } } = await supabase.auth.getUser();
    setUserEmail(user?.email ?? null);
    setCheckingAuth(false);

    if (!user) return;

    const { data: s } = await supabase.from('seasons').select('*').order('created_at', { ascending: false }).limit(1).maybeSingle();
    setSeason(s);

    const { data: t } = await supabase.from('teams').select('*').order('wins', { ascending: false });
    setTeams(t ?? []);

    const { data: g } = await supabase.from('games').select('*').order('tick_number', { ascending: false }).limit(3);
    setGames(g ?? []);

    const { data: p } = await supabase.from('players').select('*').eq('status', 'active');
    setPlayers(p ?? []);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function signUp() {
    setAuthMsg('');
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) {
      setAuthMsg(error.message);
    } else if (data.session) {
      loadData();
    } else {
      setAuthMsg('登録が完了しました。ログインボタンを押してください。');
    }
  }

  async function signIn() {
    setAuthMsg('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setAuthMsg(error.message);
    } else {
      loadData();
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    setUserEmail(null);
    setAuthMsg('ログアウトしました。');
  }

  if (checkingAuth) {
    return <div style={{ minHeight: '100vh', background: '#f7f7f5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#666', fontFamily: 'sans-serif' }}>読み込み中...</div>;
  }

  if (!userEmail) {
    return (
      <div style={{ minHeight: '100vh', background: '#f7f7f5', color: '#222', fontFamily: 'sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
        <div style={{ width: '100%', maxWidth: 400, background: '#fff', border: '1px solid #dcdcd8', borderRadius: 8, padding: 28 }}>
          <h1 style={{ margin: '0 0 6px 0', fontSize: '1.35rem', color: '#1a252f', textAlign: 'center' }}>オンライン野球ペナント</h1>
          <p style={{ margin: '0 0 24px 0', fontSize: '0.84rem', color: '#666', textAlign: 'center' }}>選手または監督としてリーグに参加しよう</p>

          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 4 }}>メールアドレス</label>
            <input type="email" placeholder="example@email.com" value={email} onChange={e => setEmail(e.target.value)} style={{ width: '100%', padding: '9px 10px', border: '1px solid #ccc', borderRadius: 4, boxSizing: 'border-box' }} />
          </div>

          <div style={{ marginBottom: 18 }}>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 4 }}>パスワード（6文字以上）</label>
            <input type="password" placeholder="••••••" value={password} onChange={e => setPassword(e.target.value)} style={{ width: '100%', padding: '9px 10px', border: '1px solid #ccc', borderRadius: 4, boxSizing: 'border-box' }} />
          </div>

          <button onClick={signIn} style={{ width: '100%', padding: 11, background: '#2c3e50', color: '#fff', border: 'none', borderRadius: 4, fontWeight: 700, cursor: 'pointer', marginBottom: 10 }}>
            ログインしてリーグへ入る
          </button>

          <button onClick={signUp} style={{ width: '100%', padding: 10, background: '#fff', color: '#2c3e50', border: '1px solid #2c3e50', borderRadius: 4, fontWeight: 600, cursor: 'pointer' }}>
            はじめての方（新規登録）
          </button>

          {authMsg && <p style={{ margin: '14px 0 0 0', color: '#b45309', fontSize: '0.84rem', textAlign: 'center' }}>{authMsg}</p>}
        </div>
      </div>
    );
  }
  const teamName = (id: string) => teams.find(t => t.id === id)?.name ?? '不明';
  const avgTop = [...players].filter(p => p.career_at_bats >= 3).sort((a, b) => b.career_hits / b.career_at_bats - a.career_hits / a.career_at_bats).slice(0, 5);
  const hrTop = [...players].filter(p => p.career_home_runs > 0).sort((a, b) => b.career_home_runs - a.career_home_runs).slice(0, 5);
  const winTop = [...players].filter(p => p.career_wins > 0).sort((a, b) => b.career_wins - a.career_wins).slice(0, 5);

  const card = { background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, marginBottom: 18, overflow: 'hidden' };
  const head = { padding: '9px 14px', background: '#efefec', borderBottom: '1px solid #dcdcd8', fontSize: '0.88rem', fontWeight: 700 };

  return (
    <div style={{ minHeight: '100vh', background: '#f7f7f5', color: '#222', fontFamily: 'sans-serif', padding: '24px 16px 64px' }}>
      <main style={{ maxWidth: 800, margin: '0 auto' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 10, borderBottom: '2px solid #2c3e50', paddingBottom: 10, marginBottom: 18 }}>
          <h1 style={{ margin: 0, fontSize: '1.3rem', color: '#1a252f' }}>オンライン野球ペナント</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: '0.84rem', color: '#555' }}>
            {season && <span>第1シーズン ｜ <strong>{season.current_tick}</strong> / 140 試合</span>}
            <button onClick={signOut} style={{ padding: '4px 10px', background: '#efefec', border: '1px solid #ccc', borderRadius: 4, cursor: 'pointer', fontSize: '0.78rem' }}>ログアウト</button>
          </div>
        </header>

        <nav style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 18 }}>
          <Link href="/player" style={{ padding: '12px 14px', background: '#fff', border: '1px solid #d4d4d0', borderRadius: 6, textDecoration: 'none', color: '#1a252f' }}>
            <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>選手ルーム →</div>
            <div style={{ fontSize: '0.78rem', color: '#666', marginTop: 2 }}>マイ選手の作成・能力・自主練習</div>
          </Link>
          <Link href="/manager" style={{ padding: '12px 14px', background: '#fff', border: '1px solid #d4d4d0', borderRadius: 6, textDecoration: 'none', color: '#1a252f' }}>
            <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>監督室 →</div>
            <div style={{ fontSize: '0.78rem', color: '#666', marginTop: 2 }}>球団の指揮・打順と先発編成</div>
          </Link>
        </nav>

        <section style={card}>
          <div style={head}>リーグ順位表</div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #e6e6e2', color: '#666', fontSize: '0.78rem', whiteSpace: 'nowrap' }}>
                <th style={{ padding: 8, width: 44 }}>順位</th>
                <th style={{ padding: 8, textAlign: 'left' }}>球団</th>
                <th style={{ padding: 8, width: 64 }}>監督</th>
                <th style={{ padding: 8, width: 40, textAlign: 'right' }}>勝</th>
                <th style={{ padding: 8, width: 40, textAlign: 'right' }}>敗</th>
                <th style={{ padding: 8, width: 40, textAlign: 'right' }}>分</th>
                <th style={{ padding: '8px 14px', width: 58, textAlign: 'right' }}>勝率</th>
              </tr>
            </thead>
            <tbody>
              {teams.map((t, i) => {
                const total = t.wins + t.losses;
                const pct = total > 0 ? (t.wins / total).toFixed(3).replace(/^0/, '') : '.000';
                return (
                  <tr key={t.id} style={{ borderTop: '1px solid #f0f0ec', whiteSpace: 'nowrap' }}>
                    <td style={{ padding: '9px 8px', textAlign: 'center', fontWeight: i === 0 ? 700 : 400 }}>{i + 1}</td>
                    <td style={{ padding: '9px 8px', fontWeight: 600 }}>{t.name}</td>
                    <td style={{ padding: '9px 8px', textAlign: 'center', fontSize: '0.76rem', color: t.manager_user_id ? '#2e6f40' : '#999' }}>{t.manager_user_id ? '就任中' : 'AI'}</td>
                    <td style={{ padding: '9px 8px', textAlign: 'right', fontWeight: 600 }}>{t.wins}</td>
                    <td style={{ padding: '9px 8px', textAlign: 'right' }}>{t.losses}</td>
                    <td style={{ padding: '9px 8px', textAlign: 'right' }}>{t.draws}</td>
                    <td style={{ padding: '9px 14px', textAlign: 'right', fontFamily: 'monospace' }}>{pct}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        {games.length > 0 && (
          <section style={card}>
            <div style={head}>最新の試合結果（クリックで打席経過）</div>
            <div style={{ padding: '4px 14px' }}>
              {games.map((g, idx) => (
                <details key={g.id} style={{ borderTop: idx > 0 ? '1px solid #f0f0ec' : 'none', padding: '9px 0' }}>
                  <summary style={{ cursor: 'pointer', listStyle: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.88rem', gap: 6 }}>
                    <span style={{ color: '#777', fontSize: '0.76rem', whiteSpace: 'nowrap' }}>第{g.tick_number}節</span>
                    <span style={{ flex: 1, textAlign: 'right', fontWeight: 600 }}>{teamName(g.home_team_id)}</span>
                    <span style={{ padding: '0 8px', fontFamily: 'monospace', fontWeight: 700, whiteSpace: 'nowrap' }}>{g.home_score} - {g.away_score}</span>
                    <span style={{ flex: 1, textAlign: 'left', fontWeight: 600 }}>{teamName(g.away_team_id)}</span>
                  </summary>
                  <div style={{ marginTop: 8, padding: 10, background: '#fafaf8', borderRadius: 4, maxHeight: 160, overflowY: 'auto', fontSize: '0.78rem', lineHeight: 1.6, color: '#444' }}>
                    {Array.isArray(g.summary_log) && g.summary_log.map((line, i) => <div key={i}>{line}</div>)}
                  </div>
                </details>
              ))}
            </div>
          </section>
        )}

        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12, marginBottom: 18 }}>
          {[
            { title: '打率ランキング', list: avgTop, fmt: (p: Player) => (p.career_hits / p.career_at_bats).toFixed(3).replace(/^0/, '') },
            { title: '本塁打ランキング', list: hrTop, fmt: (p: Player) => `${p.career_home_runs} 本` },
            { title: '投手勝利ランキング', list: winTop, fmt: (p: Player) => `${p.career_wins} 勝` }
          ].map(box => (
            <div key={box.title} style={{ background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, overflow: 'hidden' }}>
              <div style={head}>{box.title}</div>
              <div style={{ padding: '8px 14px', fontSize: '0.84rem' }}>
                {box.list.length === 0 ? <div style={{ color: '#999', padding: '4px 0' }}>記録なし</div> : box.list.map((p, i) => (
                  <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '4px 0', borderTop: i > 0 ? '1px solid #f4f4f0' : 'none', fontWeight: p.is_ai ? 400 : 700, color: p.is_ai ? '#333' : '#1b4f72' }}>
                    <span>{i + 1}. {p.name}</span>
                    <span style={{ fontFamily: 'monospace', whiteSpace: 'nowrap' }}>{box.fmt(p)}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>

        <AdminTickButton onTickComplete={loadData} />
      </main>
    </div>
  );
}
