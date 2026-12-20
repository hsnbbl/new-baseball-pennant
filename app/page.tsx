'use client';

import { useEffect, useState } from 'react';
import { createSupabaseBrowser } from '@/lib/supabaseBrowser';
import AdminTickButton from '@/components/AdminTickButton';
import PlayerView from '@/components/PlayerView';
import ManagerView from '@/components/ManagerView';
import CommunityView from '@/components/CommunityView';
import PublicProfileView from '@/components/PublicProfileView';
import TeamProfileView from '@/components/TeamProfileView';
import GameDetailView from '@/components/GameDetailView';

type TabKey = 'standings' | 'games' | 'leaders' | 'player' | 'manager' | 'tweets' | 'rooms' | 'dm' | 'myProfile' | 'publicPlayer' | 'publicUser' | 'publicTeam' | 'gameDetail' | 'admin';

export default function HomePage() {
  const supabase = createSupabaseBrowser();
  const [activeTab, setActiveTab] = useState<TabKey>('standings');
  const [prevTab, setPrevTab] = useState<TabKey>('standings');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [dmTargetId, setDmTargetId] = useState<string | null>(null);

  const [teams, setTeams] = useState<any[]>([]);
  const [season, setSeason] = useState<any | null>(null);
  const [games, setGames] = useState<any[]>([]);
  const [players, setPlayers] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [user, setUser] = useState<any | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [isSignUpMode, setIsSignUpMode] = useState(false);
  const [usernameInput, setUsernameInput] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMsg, setAuthMsg] = useState('');

  async function loadData() {
    const { data: { user: authUser } } = await supabase.auth.getUser();
    setUser(authUser ?? null);
    setCheckingAuth(false);
    if (!authUser) return;

    const [
      { data: s },
      { data: t },
      { data: g },
      { data: p },
      { data: pr }
    ] = await Promise.all([
      supabase.from('seasons').select('*').order('created_at', { ascending: false }).limit(1).maybeSingle(),
      supabase.from('teams').select('*'),
      supabase.from('games').select('*').order('tick_number', { ascending: false }).limit(100),
      supabase.from('players').select('*').eq('status', 'active'),
      supabase.from('profiles').select('*')
    ]);

    setSeason(s);

    const sorted = (t ?? []).sort((a, b) => {
      const totalA = a.wins + a.losses;
      const totalB = b.wins + b.losses;
      const pctA = totalA > 0 ? a.wins / totalA : 0;
      const pctB = totalB > 0 ? b.wins / totalB : 0;
      if (pctB !== pctA) return pctB - pctA;
      return b.wins - a.wins;
    });
    setTeams(sorted);

    setGames(g ?? []);
    setPlayers(p ?? []);
    setProfiles(pr ?? []);
  }


  useEffect(() => {
    loadData();
  }, []);

  async function handleAuthSubmit() {
    setAuthMsg('');
    if (isSignUpMode) {
      if (!usernameInput.trim()) {
        setAuthMsg('ユーザー名を入力してください。');
        return;
      }
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) {
        setAuthMsg(error.message);
        return;
      }
      if (data.user) {
        await supabase.from('profiles').upsert({
          id: data.user.id,
          username: usernameInput.trim(),
          generation_count: 0
        });
      }
      if (data.session) loadData();
      else {
        setAuthMsg('登録が完了しました。ログインしてください。');
        setIsSignUpMode(false);
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setAuthMsg(error.message);
      else loadData();
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    setUser(null);
  }

  function openPublicPlayer(playerId: string) {
    if (activeTab !== 'publicPlayer' && activeTab !== 'publicUser' && activeTab !== 'publicTeam' && activeTab !== 'gameDetail') setPrevTab(activeTab);
    setSelectedPlayerId(playerId);
    setActiveTab('publicPlayer');
  }

  function openPublicUser(userId: string) {
    if (activeTab !== 'publicPlayer' && activeTab !== 'publicUser' && activeTab !== 'publicTeam' && activeTab !== 'gameDetail') setPrevTab(activeTab);
    setSelectedUserId(userId);
    setActiveTab('publicUser');
  }

  function openPublicTeam(teamId: string) {
    if (activeTab !== 'publicPlayer' && activeTab !== 'publicUser' && activeTab !== 'publicTeam' && activeTab !== 'gameDetail') setPrevTab(activeTab);
    setSelectedTeamId(teamId);
    setActiveTab('publicTeam');
  }

  function openGameDetail(gameId: string) {
    if (activeTab !== 'publicPlayer' && activeTab !== 'publicUser' && activeTab !== 'publicTeam' && activeTab !== 'gameDetail') setPrevTab(activeTab);
    setSelectedGameId(gameId);
    setActiveTab('gameDetail');
  }

  function startDMWith(targetId: string) {
    setDmTargetId(targetId);
    setActiveTab('dm');
  }
  if (checkingAuth) {
    return <div style={{ minHeight: '100vh', background: '#f7f7f5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#666', fontFamily: 'sans-serif' }}>読み込み中...</div>;
  }

  if (!user) {
    return (
      <div style={{ minHeight: '100vh', background: '#f7f7f5', color: '#222', fontFamily: 'sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
        <div style={{ width: '100%', maxWidth: 400, background: '#fff', border: '1px solid #dcdcd8', borderRadius: 8, padding: 28 }}>
          <h1 style={{ margin: '0 0 6px 0', fontSize: '1.35rem', color: '#1a252f', textAlign: 'center' }}>NEW BASEBALL LEAGUE</h1>
          <p style={{ margin: '0 0 22px 0', fontSize: '0.84rem', color: '#666', textAlign: 'center' }}>
            {isSignUpMode ? '新規アカウント作成' : '選手または監督としてリーグに参加しよう'}
          </p>

          {isSignUpMode && (
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 4 }}>ユーザー名（公開プロフィール・チャット用）</label>
              <input placeholder="例：野球好き太郎" value={usernameInput} onChange={e => setUsernameInput(e.target.value)} style={{ width: '100%', padding: '9px 10px', border: '1px solid #ccc', borderRadius: 4, boxSizing: 'border-box' }} />
            </div>
          )}

          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 4 }}>メールアドレス</label>
            <input type="email" placeholder="example@email.com" value={email} onChange={e => setEmail(e.target.value)} style={{ width: '100%', padding: '9px 10px', border: '1px solid #ccc', borderRadius: 4, boxSizing: 'border-box' }} />
          </div>

          <div style={{ marginBottom: 18 }}>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 4 }}>パスワード（6文字以上）</label>
            <input type="password" placeholder="••••••" value={password} onChange={e => setPassword(e.target.value)} style={{ width: '100%', padding: '9px 10px', border: '1px solid #ccc', borderRadius: 4, boxSizing: 'border-box' }} />
          </div>

          <button onClick={handleAuthSubmit} style={{ width: '100%', padding: 11, background: '#2c3e50', color: '#fff', border: 'none', borderRadius: 4, fontWeight: 700, cursor: 'pointer', marginBottom: 10 }}>
            {isSignUpMode ? '登録してリーグへ入る' : 'ログインしてリーグへ入る'}
          </button>

          <button onClick={() => { setIsSignUpMode(!isSignUpMode); setAuthMsg(''); }} style={{ width: '100%', padding: 9, background: '#fff', color: '#2c3e50', border: '1px solid #2c3e50', borderRadius: 4, fontWeight: 600, cursor: 'pointer', fontSize: '0.86rem' }}>
            {isSignUpMode ? 'すでにアカウントをお持ちの方（ログイン）' : 'はじめての方（新規登録）'}
          </button>

          {authMsg && <p style={{ margin: '14px 0 0 0', color: '#b45309', fontSize: '0.84rem', textAlign: 'center' }}>{authMsg}</p>}
        </div>
      </div>
    );
  }

  const myPlayer = players.find(p => p.user_id === user.id) ?? null;
  const myProfile = profiles.find(pr => pr.id === user.id) ?? null;
  const teamName = (id: string) => teams.find(t => t.id === id)?.name ?? '不明';

const avgTop = [...players].filter(p => p.career_at_bats >= 3).sort((a, b) => b.career_hits / b.career_at_bats - a.career_hits / a.career_at_bats).slice(0, 10);
const hrTop = [...players].filter(p => p.career_home_runs > 0).sort((a, b) => b.career_home_runs - a.career_home_runs).slice(0, 10);
const rbiTop = [...players].filter(p => p.career_rbi > 0).sort((a, b) => b.career_rbi - a.career_rbi).slice(0, 10);
const winTop = [...players].filter(p => p.career_wins > 0).sort((a, b) => b.career_wins - a.career_wins).slice(0, 10);
const ipTop = [...players].filter(p => p.career_innings_outs > 0).sort((a, b) => b.career_innings_outs - a.career_innings_outs).slice(0, 10);
const soTop = [...players].filter(p => p.career_strikeouts > 0).sort((a, b) => b.career_strikeouts - a.career_strikeouts).slice(0, 10);


  const menuItems: { key: TabKey; label: string }[] = [
    { key: 'standings', label: 'リーグ順位表' },
    { key: 'games', label: '試合結果速報' },
    { key: 'leaders', label: '個人タイトル' },
    { key: 'player', label: '選手ルーム（育成）' },
    { key: 'manager', label: '監督室' },
    { key: 'tweets', label: '選手つぶやき' },
    { key: 'rooms', label: 'パブリックルーム' },
    { key: 'dm', label: 'プライベートチャット' },
    { key: 'myProfile', label: 'マイプロフィール' },
    { key: 'admin', label: '管理メニュー' }
  ];
  return (
    <div style={{ minHeight: '100vh', background: '#f7f7f5', color: '#222', fontFamily: 'sans-serif' }}>
      <header style={{ background: '#fff', borderBottom: '1px solid #dcdcd8', padding: '12px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 14, flexWrap: 'wrap' }}>
          <h1 style={{ margin: 0, fontSize: '1.15rem', color: '#1a252f' }}>NEW BASEBALL LEAGUE</h1>
          {season && <span style={{ fontSize: '0.82rem', color: '#555' }}>シーズン進行 ｜ <strong>{season.current_tick}</strong> / 140 試合</span>}
        </div>
        <div style={{ fontSize: '0.82rem', color: '#444' }}>@{myProfile?.username ?? user.email?.split('@')[0]}</div>
      </header>

      <div style={{ maxWidth: 1040, margin: '20px auto', padding: '0 16px', display: 'flex', gap: 20, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <aside style={{ flex: '0 0 210px', width: '100%', background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, overflow: 'hidden' }}>
          {menuItems.map(item => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setActiveTab(item.key)}
                style={{
                  display: 'block', width: '100%', textAlign: 'left', padding: '11px 16px',
                  background: active ? '#2c3e50' : '#fff',
                  color: active ? '#fff' : '#222',
                  border: 'none', borderBottom: '1px solid #f0f0ec',
                  fontWeight: active ? 700 : 500, fontSize: '0.88rem', cursor: 'pointer'
                }}
              >
                {item.label}
              </button>
            );
          })}
          <button onClick={signOut} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '11px 16px', background: '#fafaf8', color: '#b91c1c', border: 'none', fontSize: '0.85rem', cursor: 'pointer' }}>
            ログアウト
          </button>
        </aside>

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
                        <td style={{ padding: '11px 10px', fontWeight: 600 }}>
                          <button onClick={() => openPublicTeam(t.id)} style={{ background: 'none', border: 'none', padding: 0, color: '#1a252f', fontWeight: 700, textDecoration: 'underline', cursor: 'pointer', fontSize: '0.88rem' }}>
                            {t.name}
                          </button>
                        </td>
                        <td style={{ padding: '11px 10px', textAlign: 'center', fontSize: '0.76rem', color: t.manager_user_id ? '#2e6f40' : '#999' }}>
                          {t.manager_user_id ? (
                            <button onClick={() => openPublicUser(t.manager_user_id)} style={{ background: 'none', border: 'none', color: '#2e6f40', fontWeight: 700, textDecoration: 'underline', cursor: 'pointer', padding: 0, fontSize: '0.76rem' }}>就任中</button>
                          ) : 'AI'}
                        </td>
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
              <div style={{ padding: '10px 16px', background: '#efefec', borderBottom: '1px solid #dcdcd8', fontSize: '0.9rem', fontWeight: 700 }}>
                最新の試合結果（クリックでスコアボード・一球速報）
              </div>
              <div style={{ padding: '4px 16px' }}>
                {games.length === 0 ? <p style={{ color: '#999', fontSize: '0.88rem' }}>まだ試合データがありません。</p> : games.slice(0, 15).map((g, idx) => (
                  <button
                    key={g.id}
                    onClick={() => openGameDetail(g.id)}
                    style={{
                      width: '100%', background: 'none', border: 'none',
                      borderTop: idx > 0 ? '1px solid #f0f0ec' : 'none',
                      padding: '12px 4px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      fontSize: '0.9rem', gap: 6, cursor: 'pointer', color: '#222'
                    }}
                  >
                    <span style={{ color: '#777', fontSize: '0.78rem', whiteSpace: 'nowrap' }}>第{g.tick_number}節</span>
                    <span style={{ flex: 1, textAlign: 'right', fontWeight: 600, textDecoration: 'underline' }}>{teamName(g.home_team_id)}</span>
                    <span style={{ padding: '0 10px', fontFamily: 'monospace', fontWeight: 700, whiteSpace: 'nowrap' }}>{g.home_score} - {g.away_score}</span>
                    <span style={{ flex: 1, textAlign: 'left', fontWeight: 600, textDecoration: 'underline' }}>{teamName(g.away_team_id)}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {activeTab === 'leaders' && (
            <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
              {[
               { title: '打率ランキング（野手）', list: avgTop, fmt: (p: any) => (p.career_hits / p.career_at_bats).toFixed(3).replace(/^0/, '') },
{ title: '本塁打ランキング（野手）', list: hrTop, fmt: (p: any) => `${p.career_home_runs} 本` },
{ title: '打点ランキング（野手）', list: rbiTop, fmt: (p: any) => `${p.career_rbi} 点` },
{ title: '勝利ランキング（投手）', list: winTop, fmt: (p: any) => `${p.career_wins} 勝` },
{ title: '投球回ランキング（投手）', list: ipTop, fmt: (p: any) => `${Math.floor(p.career_innings_outs / 3)}.${p.career_innings_outs % 3} 回` },
{ title: '奪三振ランキング（投手）', list: soTop, fmt: (p: any) => `${p.career_strikeouts} 個` }

              ].map(box => (
                <div key={box.title} style={{ background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, overflow: 'hidden' }}>
                  <div style={{ padding: '9px 14px', background: '#efefec', borderBottom: '1px solid #dcdcd8', fontSize: '0.88rem', fontWeight: 700 }}>{box.title}</div>
                  <div style={{ padding: '8px 14px', fontSize: '0.86rem' }}>
                    {box.list.length === 0 ? <div style={{ color: '#999', padding: '6px 0' }}>記録なし</div> : box.list.map((p: any, i: number) => (
                      <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '5px 0', borderTop: i > 0 ? '1px solid #f4f4f0' : 'none', fontWeight: p.is_ai ? 400 : 700 }}>
                        <button onClick={() => openPublicPlayer(p.id)} style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', color: p.is_ai ? '#333' : '#1b4f72', fontWeight: p.is_ai ? 400 : 700, textDecoration: 'underline', cursor: 'pointer', fontSize: '0.86rem' }}>
                          {i + 1}. {p.name}
                        </button>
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
          {(activeTab === 'tweets' || activeTab === 'rooms' || activeTab === 'dm') && (
            <CommunityView mode={activeTab} user={user} myPlayer={myPlayer} myProfile={myProfile} teams={teams} players={players} profiles={profiles} initialDmTargetId={dmTargetId} onSelectPlayer={openPublicPlayer} onSelectUser={openPublicUser} />
          )}
          {(activeTab === 'myProfile' || activeTab === 'publicPlayer' || activeTab === 'publicUser') && (
            <PublicProfileView
              mode={activeTab === 'myProfile' ? 'publicUser' : activeTab}
              targetPlayerId={selectedPlayerId}
              targetUserId={activeTab === 'myProfile' ? user.id : selectedUserId}
              currentUserId={user.id}
              players={players}
              profiles={profiles}
              teams={teams}
              onSelectPlayer={openPublicPlayer}
              onSelectUser={openPublicUser}
              onStartDM={startDMWith}
              onBack={() => setActiveTab(activeTab === 'myProfile' ? 'standings' : prevTab)}
              onRefresh={loadData}
            />
          )}
          {activeTab === 'publicTeam' && (
            <TeamProfileView teamId={selectedTeamId} teams={teams} players={players} profiles={profiles} games={games} onSelectPlayer={openPublicPlayer} onSelectUser={openPublicUser} onBack={() => setActiveTab(prevTab)} />
          )}
          {activeTab === 'gameDetail' && (
            <GameDetailView game={games.find(g => g.id === selectedGameId) ?? null} teams={teams} onSelectTeam={openPublicTeam} onBack={() => setActiveTab(prevTab)} />
          )}
          {activeTab === 'admin' && <AdminTickButton onTickComplete={loadData} />}
        </main>
      </div>
    </div>
  );
}
