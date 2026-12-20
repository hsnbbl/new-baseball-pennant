'use client';

import { useEffect, useState } from 'react';
import { getRankInfo, calcVelocityKmh } from '@/lib/statUtils';

export default function ManagerView({
  userId,
  teams,
  players,
  onRefresh
}: {
  userId: string;
  teams: any[];
  players: any[];
  onRefresh: () => void;
}) {
  const myTeam = teams.find(t => t.manager_user_id === userId) ?? null;
  const [lineupIds, setLineupIds] = useState<string[]>(Array(9).fill(''));
  const [pitcherId, setPitcherId] = useState<string>('');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!myTeam) return;
    const teamPlayers = players.filter(p => p.team_id === myTeam.id);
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
    setPitcherId(myTeam.starting_pitcher_player_id ?? pitchers[0]?.id ?? '');
  }, [myTeam?.id, players.length]);

  async function becomeManager(teamId: string) {
    const res = await fetch('/api/manager', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ team_id: teamId })
    });
    const data = await res.json();
    setMessage(data.error ?? '監督に就任しました。');
    onRefresh();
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

  function swapOrder(fromIdx: number, toIdx: number) {
    if (fromIdx === toIdx || toIdx < 0 || toIdx >= 9) return;
    const updated = [...lineupIds];
    const temp = updated[fromIdx];
    updated[fromIdx] = updated[toIdx];
    updated[toIdx] = temp;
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

    const res = await fetch('/api/manager', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ team_id: myTeam.id, batting_order: battingOrderPayload, pitcher_id: pitcherId })
    });

    const data = await res.json();
    setMessage(data.error ?? 'オーダーと先発投手を保存しました。');
    setSaving(false);
    onRefresh();
  }

  function AvatarIcon({ player }: { player: any }) {
    if (player?.avatar_url) {
      return <img src={player.avatar_url} alt="" style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover', border: '1px solid #ccc', flexShrink: 0 }} />;
    }
    return (
      <div style={{ width: 32, height: 32, borderRadius: '50%', background: '#efefec', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.72rem', color: '#666', border: '1px solid #dcdcd8', flexShrink: 0 }}>
        {player?.position ?? '-'}
      </div>
    );
  }
  if (!myTeam) {
    return (
      <div style={{ background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, padding: 20 }}>
        <h2 style={{ fontSize: '1.1rem', marginTop: 0, borderBottom: '1px solid #eee', paddingBottom: 10 }}>監督募集中の球団</h2>
        {message && <div style={{ padding: 10, background: '#f0fdf4', borderRadius: 4, marginBottom: 14, fontSize: '0.88rem' }}>{message}</div>}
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
      </div>
    );
  }

  const teamFielders = players.filter(p => p.team_id === myTeam.id && p.position !== 'P' && p.position !== '投手');
  const teamPitchers = players.filter(p => p.team_id === myTeam.id && (p.position === 'P' || p.position === '投手'));
  const selectedPitcher = teamPitchers.find(p => p.id === pitcherId) ?? teamPitchers[0];

  return (
    <div style={{ background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, padding: 20 }}>
      <h2 style={{ fontSize: '1.15rem', marginTop: 0, marginBottom: 16, borderBottom: '1px solid #eee', paddingBottom: 10 }}>{myTeam.name} オーダー編成</h2>
      {message && <div style={{ padding: 10, background: '#f0fdf4', borderLeft: '4px solid #2e6f40', marginBottom: 16, fontSize: '0.88rem', fontWeight: 600 }}>{message}</div>}

      <div style={{ marginBottom: 24 }}>
        <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: 700, marginBottom: 8 }}>先発投手</label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', background: '#fafaf8', border: '1px solid #e6e6e2', borderRadius: 6 }}>
          <AvatarIcon player={selectedPitcher} />
          <select value={pitcherId} onChange={e => setPitcherId(e.target.value)} style={{ flex: 1, padding: 8, fontSize: '0.86rem', borderRadius: 4, border: '1px solid #ccc', background: '#fff' }}>
            {teamPitchers.map(p => {
              const vel = p.stat_velocity ?? p.stat_pitching;
              return (
                <option key={p.id} value={p.id}>
                  {p.name}{p.is_ai ? '' : '（ユーザー）'} ｜ {calcVelocityKmh(vel)}km/h 制:{getRankInfo(p.stat_control ?? 50).rank} ス:{getRankInfo(p.stat_stamina).rank} 変:{getRankInfo(p.stat_breaking ?? 50).rank}
                </option>
              );
            })}
          </select>
        </div>
      </div>

      <div style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
          <span style={{ fontSize: '0.88rem', fontWeight: 700 }}>打順（1番〜9番）</span>
          <span style={{ fontSize: '0.75rem', color: '#666' }}>行をドラッグ＆ドロップして入れ替え可能</span>
        </div>

        {Array.from({ length: 9 }).map((_, idx) => {
          const currentPlayer = teamFielders.find(p => p.id === lineupIds[idx]);
          const isOver = dragOverIdx === idx && dragIdx !== idx;
          return (
            <div
              key={idx}
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={e => { e.preventDefault(); setDragOverIdx(idx); }}
              onDragLeave={() => setDragOverIdx(null)}
              onDrop={() => {
                if (dragIdx !== null) swapOrder(dragIdx, idx);
                setDragIdx(null);
                setDragOverIdx(null);
              }}
              onDragEnd={() => { setDragIdx(null); setDragOverIdx(null); }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '7px 10px',
                marginBottom: 6,
                background: isOver ? '#eef2ff' : '#fafaf8',
                border: isOver ? '2px dashed #2c3e50' : '1px solid #e6e6e2',
                borderRadius: 6,
                cursor: 'grab'
              }}
            >
              <span style={{ color: '#999', fontSize: '0.85rem', userSelect: 'none', whiteSpace: 'nowrap' }}>≡</span>
              <span style={{ width: 38, fontSize: '0.85rem', fontWeight: 700, color: '#444', whiteSpace: 'nowrap' }}>{idx + 1}番</span>
              <AvatarIcon player={currentPlayer} />
              <select
                value={lineupIds[idx] ?? ''}
                onChange={e => handleLineupChange(idx, e.target.value)}
                style={{ flex: 1, minWidth: 120, padding: 6, fontSize: '0.84rem', borderRadius: 4, border: '1px solid #ccc', background: '#fff' }}
              >
                <option value="">選択してください</option>
                {teamFielders.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name}（{p.position}）{p.is_ai ? '' : '★'} ｜ ミ:{getRankInfo(p.stat_contact).rank} パ:{getRankInfo(p.stat_power).rank} 走:{getRankInfo(p.stat_speed).rank} 守:{getRankInfo(p.stat_fielding).rank}
                  </option>
                ))}
              </select>
              <div style={{ display: 'flex', gap: 2 }}>
                <button type="button" onClick={() => swapOrder(idx, idx - 1)} disabled={idx === 0} style={{ padding: '3px 6px', fontSize: '0.72rem', background: '#fff', border: '1px solid #ccc', borderRadius: 3, cursor: idx === 0 ? 'default' : 'pointer', opacity: idx === 0 ? 0.3 : 1 }}>↑</button>
                <button type="button" onClick={() => swapOrder(idx, idx + 1)} disabled={idx === 8} style={{ padding: '3px 6px', fontSize: '0.72rem', background: '#fff', border: '1px solid #ccc', borderRadius: 3, cursor: idx === 8 ? 'default' : 'pointer', opacity: idx === 8 ? 0.3 : 1 }}>↓</button>
              </div>
            </div>
          );
        })}
      </div>

      <button onClick={saveSettings} disabled={saving} style={{ width: '100%', padding: 12, fontSize: '0.95rem', fontWeight: 700, background: '#2c3e50', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer' }}>
        {saving ? '保存中...' : 'オーダーを保存する'}
      </button>
    </div>
  );
}
