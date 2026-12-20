'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createSupabaseBrowser } from '@/lib/supabaseBrowser';

type Team = {
  id: string;
  name: string;
  manager_user_id: string | null;
  starting_pitcher_player_id: string | null;
};

type Player = {
  id: string;
  name: string;
  team_id: string;
  position: string;
  batting_order: number | null;
  is_ai: boolean;
  stat_contact: number;
  stat_power: number;
  stat_speed: number;
  stat_pitching: number;
  stat_stamina: number;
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

export default function ManagerPage() {
  const supabase = createSupabaseBrowser();
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [myTeam, setMyTeam] = useState<Team | null>(null);
  const [lineupIds, setLineupIds] = useState<string[]>(Array(9).fill(''));
  const [pitcherId, setPitcherId] = useState<string>('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setMessage('トップ画面からログインしてください。');
      return;
    }

    const { data: teamData } = await supabase.from('teams').select('*').order('created_at', { ascending: true });
    const { data: playerData } = await supabase.from('players').select('*').eq('status', 'active').order('batting_order', { ascending: true });

    setTeams(teamData ?? []);
    setPlayers(playerData ?? []);

    const mine = teamData?.find(t => t.manager_user_id === user.id) ?? null;
    setMyTeam(mine);

    if (mine && playerData) {
      const teamPlayers = playerData.filter(p => p.team_id === mine.id);
      const fielders = teamPlayers.filter(p => p.position !== 'P' && p.position !== '投手');
      const pitchers = teamPlayers.filter(p => p.position === 'P' || p.position === '投手');

      const initialLineup = Array(9).fill('');
      fielders.slice(0, 9).forEach((p, idx) => {
        const slot = p.batting_order && p.batting_order >= 1 && p.batting_order <= 9 ? p.batting_order - 1 : idx;
        if (!initialLineup[slot]) {
          initialLineup[slot] = p.id;
        } else {
          const emptyIdx = initialLineup.findIndex(v => v === '');
          if (emptyIdx !== -1) initialLineup[emptyIdx] = p.id;
        }
      });
      setLineupIds(initialLineup);
      setPitcherId(mine.starting_pitcher_player_id ?? pitchers[0]?.id ?? '');
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function becomeManager(teamId: string) {
    const response = await fetch('/api/manager', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ team_id: teamId })
    });
    const data = await response.json();
    setMessage(data.error ?? '監督に就任しました。');
    load();
  }

  function handleLineupChange(index: number, newPlayerId: string) {
    const updated = [...lineupIds];
    const existingIndex = updated.findIndex(id => id === newPlayerId);
    if (existingIndex !== -1 && existingIndex !== index) {
      updated[existingIndex] = updated[index];
    }
    updated[index] = newPlayerId;
    setLineupIds(updated);
  }

  async function saveSettings() {
    if (!myTeam) return;
    setSaving(true);
    setMessage('');

    const teamFielders = players.filter(p => p.team_id === myTeam.id && p.position !== 'P' && p.position !== '投手');
    const battingOrderPayload = teamFielders.map(p => {
      const idx = lineupIds.indexOf(p.id);
      return { player_id: p.id, order: idx !== -1 ? idx + 1 : 99 };
    });

    const response = await fetch('/api/manager', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ team_id: myTeam.id, batting_order: battingOrderPayload, pitcher_id: pitcherId })
    });

    const data = await response.json();
    setMessage(data.error ?? 'オーダーと先発投手を保存しました。');
    setSaving(false);
    load();
  }

  const teamFielders = myTeam ? players.filter(p => p.team_id === myTeam.id && p.position !== 'P' && p.position !== '投手') : [];
  const teamPitchers = myTeam ? players.filter(p => p.team_id === myTeam.id && (p.position === 'P' || p.position === '投手')) : [];

  return (
    <div style={{ minHeight: '100vh', background: '#f7f7f5', color: '#222', fontFamily: 'sans-serif', padding: '24px 16px 64px' }}>
      <main style={{ maxWidth: 680, margin: '0 auto' }}>
        <div style={{ marginBottom: 16 }}>
          <Link href="/" style={{ color: '#2c3e50', textDecoration: 'none', fontSize: '0.88rem' }}>← リーグトップへ戻る</Link>
        </div>

        <h1 style={{ fontSize: '1.3rem', borderBottom: '2px solid #2c3e50', paddingBottom: 10, marginBottom: 20 }}>監督室</h1>

        {message && (
          <div style={{ padding: '10px 14px', background: '#fff', borderLeft: '4px solid #2e6f40', marginBottom: 16, fontSize: '0.9rem' }}>
            {message}
          </div>
        )}

        {!myTeam ? (
          <section style={{ background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, padding: 20 }}>
            <h2 style={{ fontSize: '1.05rem', marginTop: 0 }}>監督募集中の球団</h2>
            {teams.filter(t => !t.manager_user_id).map((team, idx, arr) => (
              <div key={team.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: idx < arr.length - 1 ? '1px solid #f0f0ec' : 'none' }}>
                <span style={{ fontWeight: 600 }}>{team.name}</span>
                <button onClick={() => becomeManager(team.id)} style={{ padding: '7px 14px', background: '#2c3e50', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer', fontSize: '0.85rem' }}>
                  就任する
                </button>
              </div>
            ))}
            <p style={{ color: '#777', fontSize: '0.8rem', marginTop: 14, marginBottom: 0 }}>
              ※自身が選手として所属している球団の監督には就任できません。
            </p>
          </section>
        ) : (
          <section style={{ background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, padding: 20 }}>
            <h2 style={{ fontSize: '1.15rem', marginTop: 0, marginBottom: 20 }}>{myTeam.name} オーダー編成</h2>

            <div style={{ marginBottom: 24 }}>
              <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: 700, marginBottom: 6 }}>先発投手</label>
              <select value={pitcherId} onChange={e => setPitcherId(e.target.value)} style={{ width: '100%', padding: 9, fontSize: '0.9rem', borderRadius: 4, border: '1px solid #ccc' }}>
                {teamPitchers.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name}{p.is_ai ? '' : '（ユーザー）'} ｜ 球威:{rank(p.stat_pitching)} / スタミナ:{rank(p.stat_stamina)}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ marginBottom: 24 }}>
              <div style={{ fontSize: '0.88rem', fontWeight: 700, marginBottom: 8 }}>打順（1番〜9番）</div>
              {Array.from({ length: 9 }).map((_, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <span style={{ width: 42, fontSize: '0.88rem', fontWeight: 700, color: '#555' }}>{idx + 1}番</span>
                  <select value={lineupIds[idx] ?? ''} onChange={e => handleLineupChange(idx, e.target.value)} style={{ flex: 1, padding: 7, fontSize: '0.88rem', borderRadius: 4, border: '1px solid #ccc' }}>
                    <option value="">選択してください</option>
                    {teamFielders.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name}（{p.position}）{p.is_ai ? '' : '★'} ｜ ミ:{rank(p.stat_contact)} パ:{rank(p.stat_power)} 走:{rank(p.stat_speed)}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <button onClick={saveSettings} disabled={saving} style={{ width: '100%', padding: 12, fontSize: '0.95rem', fontWeight: 700, background: '#2c3e50', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer' }}>
              {saving ? '保存中...' : 'オーダーを保存する'}
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
