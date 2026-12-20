'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createSupabaseBrowser } from '@/lib/supabaseBrowser';

type Team = { id: string; name: string };

type Player = {
  id: string;
  name: string;
  team_id: string;
  position: string;
  stat_contact: number;
  stat_power: number;
  stat_speed: number;
  stat_fielding: number;
  stat_pitching: number;
  stat_stamina: number;
  career_games: number;
  career_at_bats: number;
  career_hits: number;
  career_home_runs: number;
  career_wins: number;
  career_strikeouts: number;
};

function rank(stat: number) {
  if (stat >= 90) return 'S';
  if (stat >= 80) return 'A';
  if (stat >= 70) return 'B';
  if (stat >= 60) return 'C';
  if (stat >= 50) return 'D';
  if (stat >= 40) return 'E';
  if (stat >= 30) return 'F';
  return 'G';
}

export default function PlayerPage() {
  const supabase = createSupabaseBrowser();
  const [teams, setTeams] = useState<Team[]>([]);
  const [player, setPlayer] = useState<Player | null>(null);
  const [teamId, setTeamId] = useState('');
  const [name, setName] = useState('');
  const [position, setPosition] = useState('CF');
  const [message, setMessage] = useState('');

  async function load() {
    const { data: teamsData } = await supabase.from('teams').select('id, name');
    setTeams(teamsData ?? []);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setMessage('トップ画面からログインしてください。');
      return;
    }

    const { data: playerData } = await supabase
      .from('players')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    setPlayer(playerData);
  }

  useEffect(() => {
    load();
  }, []);

  async function createPlayer() {
    const response = await fetch('/api/player', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ team_id: teamId, name, position })
    });
    const data = await response.json();
    setMessage(data.error ?? '選手を作成して入団しました。');
    if (data.success) load();
  }

  async function practice() {
    const response = await fetch('/api/player', { method: 'PATCH' });
    const data = await response.json();
    setMessage(data.error ?? data.message);
    load();
  }

  const teamName = teams.find(t => t.id === player?.team_id)?.name ?? '';
  const battingAvg = player && player.career_at_bats > 0
    ? (player.career_hits / player.career_at_bats).toFixed(3).replace(/^0/, '')
    : '.000';

  const boxStyle = { background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, padding: 20 };
  const inputStyle = { width: '100%', padding: 8, borderRadius: 4, border: '1px solid #ccc', boxSizing: 'border-box' as const };

  return (
    <div style={{ minHeight: '100vh', background: '#f7f7f5', color: '#222', fontFamily: 'sans-serif', padding: '24px 16px 64px' }}>
      <main style={{ maxWidth: 680, margin: '0 auto' }}>
        <div style={{ marginBottom: 16 }}>
          <Link href="/" style={{ color: '#2c3e50', textDecoration: 'none', fontSize: '0.88rem' }}>← リーグトップへ戻る</Link>
        </div>

        <h1 style={{ fontSize: '1.3rem', borderBottom: '2px solid #2c3e50', paddingBottom: 10, marginBottom: 20 }}>選手ルーム</h1>

        {message && (
          <div style={{ padding: '10px 14px', background: '#fff', borderLeft: '4px solid #2c3e50', marginBottom: 16, fontSize: '0.9rem' }}>
            {message}
          </div>
        )}

        {!player ? (
          <section style={boxStyle}>
            <h2 style={{ fontSize: '1.05rem', marginTop: 0 }}>新規選手登録</h2>
            <p style={{ fontSize: '0.85rem', color: '#666', marginBottom: 16 }}>1アカウントにつき1名、オリジナル選手を作成できます。</p>

            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: 4 }}>選手名</label>
              <input placeholder="例：山田 太郎" value={name} onChange={e => setName(e.target.value)} style={inputStyle} />
            </div>

            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: 4 }}>入団球団</label>
              <select value={teamId} onChange={e => setTeamId(e.target.value)} style={inputStyle}>
                <option value="">選択してください</option>
                {teams.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}
              </select>
            </div>

            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: 4 }}>ポジション</label>
              <select value={position} onChange={e => setPosition(e.target.value)} style={inputStyle}>
                <option value="P">投手（P）</option>
                <option value="C">捕手（C）</option>
                <option value="1B">一塁手（1B）</option>
                <option value="2B">二塁手（2B）</option>
                <option value="3B">三塁手（3B）</option>
                <option value="SS">遊撃手（SS）</option>
                <option value="LF">左翼手（LF）</option>
                <option value="CF">中堅手（CF）</option>
                <option value="RF">右翼手（RF）</option>
              </select>
            </div>

            <button onClick={createPlayer} style={{ width: '100%', padding: 12, background: '#2c3e50', color: '#fff', border: 'none', borderRadius: 4, fontSize: '0.95rem', fontWeight: 700, cursor: 'pointer' }}>
              選手を作成して入団する
            </button>
          </section>
        ) : (
          <section style={boxStyle}>
            <div style={{ borderBottom: '1px solid #e6e6e2', paddingBottom: 12, marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
              <h2 style={{ margin: 0, fontSize: '1.3rem' }}>{player.name}</h2>
              <span style={{ fontSize: '0.88rem', color: '#555' }}>{teamName} ｜ {player.position}</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20, fontSize: '0.9rem', lineHeight: 1.9 }}>
              <div style={{ background: '#fafaf8', padding: 14, borderRadius: 4, border: '1px solid #eeeeea' }}>
                <div style={{ fontWeight: 700, marginBottom: 6, color: '#444', fontSize: '0.85rem' }}>能力値</div>
                <div>ミート：<strong>{rank(player.stat_contact)}</strong> ({player.stat_contact})</div>
                <div>パワー：<strong>{rank(player.stat_power)}</strong> ({player.stat_power})</div>
                <div>走力：<strong>{rank(player.stat_speed)}</strong> ({player.stat_speed})</div>
                <div>守備：<strong>{rank(player.stat_fielding)}</strong> ({player.stat_fielding})</div>
                <div>球威：<strong>{rank(player.stat_pitching)}</strong> ({player.stat_pitching})</div>
                <div>スタミナ：<strong>{rank(player.stat_stamina)}</strong> ({player.stat_stamina})</div>
              </div>

              <div style={{ background: '#fafaf8', padding: 14, borderRadius: 4, border: '1px solid #eeeeea' }}>
                <div style={{ fontWeight: 700, marginBottom: 6, color: '#444', fontSize: '0.85rem' }}>通算成績</div>
                <div>試合：<strong>{player.career_games}</strong></div>
                <div>打率：<strong>{battingAvg}</strong> ({player.career_at_bats}-{player.career_hits})</div>
                <div>本塁打：<strong>{player.career_home_runs}</strong></div>
                <div>勝利：<strong>{player.career_wins}</strong></div>
                <div>奪三振：<strong>{player.career_strikeouts}</strong></div>
              </div>
            </div>

            <button onClick={practice} style={{ width: '100%', padding: 12, background: '#2e6f40', color: '#fff', border: 'none', borderRadius: 4, fontSize: '0.95rem', fontWeight: 700, cursor: 'pointer' }}>
              今日の自主練習を行う（1日1回）
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
