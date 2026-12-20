'use client';

import { useEffect, useState } from 'react';
import { createSupabaseBrowser } from '@/lib/supabaseBrowser';
import AdminTickButton from '@/components/AdminTickButton';
import PlayerView from '@/components/PlayerView';
import ManagerView from '@/components/ManagerView';
import CommunityView from '@/components/CommunityView';
type TabKey = 'standings' | 'games' | 'leaders' | 'player' | 'manager' | 'tweets' | 'rooms' | 'dm' | 'admin';


type TabKey = 'standings' | 'games' | 'leaders' | 'player' | 'manager' | 'admin';

export default function HomePage() {
  const supabase = createSupabaseBrowser();
  const [activeTab, setActiveTab] = useState<TabKey>('standings');
  const [teams, setTeams] = useState<any[]>([]);
  const [season, setSeason] = useState<any | null>(null);
  const [games, setGames] = useState<any[]>([]);
  const [players, setPlayers] = useState<any[]>([]);
  const [user, setUser] = useState<any | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMsg, setAuthMsg] = useState('');

  async function loadData() {
    const { data: { user: authUser } } = await supabase.auth.getUser();
    setUser(authUser ?? null);
    setCheckingAuth(false);
    if (!authUser) return;

    const { data: s } = await supabase.from('seasons').select('*').order('created_at', { ascending: false }).limit(1).maybeSingle();
    setSeason(s);

    const { data: t } = await supabase.from('teams').select('*').order('wins', { ascending: false });
    setTeams(t ?? []);

    const { data: g } = await supabase.from('games').select('*').order('tick_number', { ascending: false }).limit(9);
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
    if (error) setAuthMsg(error.message);
    else if (data.session) loadData();
    else setAuthMsg('登録が完了しました。ログインボタンを押してください。');
  }

  async function signIn() {
    setAuthMsg('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setAuthMsg(error.message);
    else loadData();
  }

  async function signOut() {
    await supabase.auth.signOut();
    setUser(null);
  }

  if (checkingAuth) {
    return <div style={{ minHeight: '100vh', background: '#f7f7f5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#666', fontFamily: 'sans-serif' }}>読み込み中...</div>;
  }

  if (!user) {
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
          <button onClick={signIn} style={{ width: '100%', padding: 11, background: '#2c3e50', color: '#fff', border: 'none', borderRadius: 4, fontWeight: 700, cursor: 'pointer', marginBottom: 10 }}>ログインしてリーグへ入る</button>
          <button onClick={signUp} style={{ width: '100%', padding: 10, background: '#fff', color: '#2c3e50', border: '1px solid #2c3e50', borderRadius: 4, fontWeight: 600, cursor: 'pointer' }}>はじめての方（新規登録）</button>
          {authMsg && <p style={{ margin: '14px 0 0 0', color: '#b45309', fontSize: '0.84rem', textAlign: 'center' }}>{authMsg}</p>}
        </div>
      </div>
    );
  }
  const myPlayer = players.find(p => p.user_id === user.id) ?? null;
  const teamName = (id: string) => teams.find(t => t.id === id)?.name ?? '不明';
  const avgTop = [...players].filter(p => p.career_at_bats >= 3).sort((a, b) => b.career_hits / b.career_at_bats - a.career_hits / a.career_at_bats).slice(0, 10);
  const hrTop = [...players].filter(p => p.career_home_runs > 0).sort((a, b) => b.career_home_runs - a.career_home_runs).slice(0, 10);
  const winTop = [...players].filter(p => p.career_wins > 0).sort((a, b) => b.career_wins - a.career_wins).slice(0, 10);
  const soTop = [...players].filter(p => p.career_strikeouts > 0).sort((a, b) => b.career_strikeouts - a.career_strikeouts).slice(0, 10);

  const menuItems: { key: TabKey; label: string }[] = [
    { key: 'standings', label: 'リーグ順位表' },
    { key: 'games', label: '試合結果速報' },
    { key: 'leaders', label: '個人タイトル' },
    { key: 'player', label: '選手ルーム' },
    { key: 'manager', label: '監督室' },
    { key: 'tweets', label: '選手つぶやき' },
{ key: 'rooms', label: 'パブリックルーム' },
{ key: 'dm', label: 'プライベートチャット' },
    { key: 'admin', label: '管理メニュー' }
  ];

  return (
    <div style={{ minHeight: '100vh', background: '#f7f7f5', color: '#222', fontFamily: 'sans-serif' }}>
      <header style={{ background: '#fff', borderBottom: '1px solid #dcdcd8', padding: '12px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 14, flexWrap: 'wrap' }}>
          <h1 style={{ margin: 0, fontSize: '1.15rem', color: '#1a252f' }}>オンライン野球ペナント</h1>
          {season && <span style={{ fontSize: '0.82rem', color: '#555' }}>第1シーズン ｜ <strong>{season.current_tick}</strong> / 140 試合</span>}
        </div>
        <div style={{ fontSize: '0.8rem', color: '#666' }}>{user.email}</div>
      </header>

      <div style={{ maxWidth: 1040, margin: '20px auto', padding: '0 16px', display: 'flex', gap: 20, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        {/* 左側サイドバーメニュー */}
        <aside style={{ flex: '0 0 200px', width: '100%', background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, overflow: 'hidden' }}>
          {menuItems.map(item => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setActiveTab(item.key)}
                style={{
                  display: 'block',
                  width: '100%',
                  textAlign: 'left',
                  padding: '12px 16px',
                  background: active ? '#2c3e50' : '#fff',
                  color: active ? '#fff' : '#222',
                  border: 'none',
                  borderBottom: '1px solid #f0f0ec',
                  fontWeight: active ? 700 : 500,
                  fontSize: '0.9rem',
                  cursor: 'pointer'
                }}
              >
                {item.label}
              </button>
            );
          })}
          <button
            onClick={signOut}
            style={{ display: 'block', width: '100%', textAlign: 'left', padding: '12px 16px', background: '#fafaf8', color: '#b91c1c', border: 'none', fontSize: '0.86rem', cursor: 'pointer' }}
          >
            ログアウト
          </button>
        </aside>

        {/* 右側メインコンテンツ */}
        <main style={{ flex: 1, minWidth: 280 }}>
          {activeTab === 'standings' && (
            <section style={{ background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, overflow: 'hidden' }}>
              <div style={{ padding: '10px 16px', background: '#efefec', borderBottom: '1px solid #dcdcd8', fontSize: '0.9rem', fontWeight: 700 }}>リーグ順位表</div>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #e6e6e2', color: '#666', fontSize: '0.78rem', whiteSpace: 'nowrap' }}>
                    <th style={{ padding: 10, width: 44 }}>順位</th>
                    <th style={{ padding: 10, textAlign: 'left' }}>球団</th>
                    <th style={{ padding: 10, width: 64 }}>監督</th>
                    <th style={{ padding: 10, width: 40, textAlign: 'right' }}>勝</th>
                    <th style={{ padding: 10, width: 40, textAlign: 'right' }}>敗</th>
                    <th style={{ padding: 10, width: 40, textAlign: 'right' }}>分</th>
                    <th style={{ padding: '10px 14px', width: 58, textAlign: 'right' }}>勝率</th>
                  </tr>
                </thead>
                <tbody>
                  {teams.map((t, i) => {
                    const total = t.wins + t.losses;
                    const pct = total > 0 ? (t.wins / total).toFixed(3).replace(/^0/, '') : '.000';
                    return (
                      <tr key={t.id} style={{ borderTop: '1px solid #f0f0ec', whiteSpace: 'nowrap' }}>
                        <td style={{ padding: '11px 10px', textAlign: 'center', fontWeight: i === 0 ? 700 : 400 }}>{i + 1}</td>
                        <td style={{ padding: '11px 10px', fontWeight: 600 }}>{t.name}</td>
                        <td style={{ padding: '11px 10px', textAlign: 'center', fontSize: '0.76rem', color: t.manager_user_id ? '#2e6f40' : '#999' }}>{t.manager_user_id ? '就任中' : 'AI'}</td>
                        <td style={{ padding: '11px 10px', textAlign: 'right', fontWeight: 600 }}>{t.wins}</td>
                        <td style={{ padding: '11px 10px', textAlign: 'right' }}>{t.losses}</td>
                        <td style={{ padding: '11px 10px', textAlign: 'right' }}>{t.draws}</td>
                        <td style={{ padding: '11px 14px', textAlign: 'right', fontFamily: 'monospace' }}>{pct}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          )}

          {activeTab === 'games' && (
            <section style={{ background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, overflow: 'hidden' }}>
              <div style={{ padding: '10px 16px', background: '#efefec', borderBottom: '1px solid #dcdcd8', fontSize: '0.9rem', fontWeight: 700 }}>最新の試合結果（クリックで全打席経過）</div>
              <div style={{ padding: '6px 16px' }}>
                {games.length === 0 ? <p style={{ color: '#999', fontSize: '0.88rem' }}>まだ試合データがありません。</p> : games.map((g, idx) => (
                  <details key={g.id} style={{ borderTop: idx > 0 ? '1px solid #f0f0ec' : 'none', padding: '11px 0' }}>
                    <summary style={{ cursor: 'pointer', listStyle: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.9rem', gap: 6 }}>
                      <span style={{ color: '#777', fontSize: '0.78rem', whiteSpace: 'nowrap' }}>第{g.tick_number}節</span>
                      <span style={{ flex: 1, textAlign: 'right', fontWeight: 600 }}>{teamName(g.home_team_id)}</span>
                      <span style={{ padding: '0 10px', fontFamily: 'monospace', fontWeight: 700, whiteSpace: 'nowrap' }}>{g.home_score} - {g.away_score}</span>
                      <span style={{ flex: 1, textAlign: 'left', fontWeight: 600 }}>{teamName(g.away_team_id)}</span>
                    </summary>
                    <div style={{ marginTop: 10, padding: 10, background: '#fafaf8', borderRadius: 4, maxHeight: 220, overflowY: 'auto', fontSize: '0.8rem', lineHeight: 1.65, color: '#444' }}>
                      {Array.isArray(g.summary_log) && g.summary_log.map((line: string, i: number) => <div key={i}>{line}</div>)}
                    </div>
                  </details>
                ))}
              </div>
            </section>
          )}

          {activeTab === 'leaders' && (
            <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
              {[
                { title: '打率ランキング', list: avgTop, fmt: (p: any) => (p.career_hits / p.career_at_bats).toFixed(3).replace(/^0/, '') },
                { title: '本塁打ランキング', list: hrTop, fmt: (p: any) => `${p.career_home_runs} 本` },
                { title: '投手勝利ランキング', list: winTop, fmt: (p: any) => `${p.career_wins} 勝` },
                { title: '奪三振ランキング', list: soTop, fmt: (p: any) => `${p.career_strikeouts} 個` }
              ].map(box => (
                <div key={box.title} style={{ background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, overflow: 'hidden' }}>
                  <div style={{ padding: '9px 14px', background: '#efefec', borderBottom: '1px solid #dcdcd8', fontSize: '0.88rem', fontWeight: 700 }}>{box.title}</div>
                  <div style={{ padding: '8px 14px', fontSize: '0.86rem' }}>
                    {box.list.length === 0 ? <div style={{ color: '#999', padding: '6px 0' }}>記録なし</div> : box.list.map((p: any, i: number) => (
                      <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '5px 0', borderTop: i > 0 ? '1px solid #f4f4f0' : 'none', fontWeight: p.is_ai ? 400 : 700, color: p.is_ai ? '#333' : '#1b4f72' }}>
                        <span>{i + 1}. {p.name}</span>
                        <span style={{ fontFamily: 'monospace', whiteSpace: 'nowrap' }}>{box.fmt(p)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          )}

          {activeTab === 'player' && <PlayerView player={myPlayer} teams={teams} onRefresh={loadData} />}
          {activeTab === 'manager' && <ManagerView userId={user.id} teams={teams} players={players} onRefresh={loadData} />}
          {activeTab === 'admin' && <AdminTickButton onTickComplete={loadData} />}
          {activeTab === 'tweets' && <CommunityView mode="tweets" user={user} myPlayer={myPlayer} teams={teams} players={players} />}
{activeTab === 'rooms' && <CommunityView mode="rooms" user={user} myPlayer={myPlayer} teams={teams} players={players} />}
{activeTab === 'dm' && <CommunityView mode="dm" user={user} myPlayer={myPlayer} teams={teams} players={players} />}

        </main>
      </div>
    </div>
  );
}
