'use client';

import { getRankInfo, calcVelocityKmh,formatEra } from '@/lib/statUtils';

const PITCHER_ROLES = [
  { role: 'starter', slot: 1, label: '先発1番手' },
  { role: 'starter', slot: 2, label: '先発2番手' },
  { role: 'starter', slot: 3, label: '先発3番手' },
  { role: 'starter', slot: 4, label: '先発4番手' },
  { role: 'starter', slot: 5, label: '先発5番手' },
  { role: 'starter', slot: 6, label: '先発6番手' },
  { role: 'reliever', slot: 1, label: '中継ぎ1番手' },
  { role: 'reliever', slot: 2, label: '中継ぎ2番手' },
  { role: 'reliever', slot: 3, label: '中継ぎ3番手' },
  { role: 'reliever', slot: 4, label: '中継ぎ4番手' },
  { role: 'reliever', slot: 5, label: '中継ぎ5番手' },
  { role: 'closer', slot: 1, label: '抑え' }
] as const;

export default function TeamProfileView({
  teamId,
  teams,
  players,
  profiles,
  games,
  onSelectPlayer,
  onSelectUser,
  onBack
}: {
  teamId: string | null;
  teams: any[];
  players: any[];
  profiles: any[];
  games: any[];
  onSelectPlayer: (playerId: string) => void;
  onSelectUser: (userId: string) => void;
  onBack: () => void;
}) {
  const sortedTeams = [...teams].sort((a, b) => b.wins - a.wins);
  const rankIndex = sortedTeams.findIndex(t => t.id === teamId);
  const team = rankIndex !== -1 ? sortedTeams[rankIndex] : null;

  if (!team) {
    return (
      <div style={{ background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, padding: 20 }}>
        <button onClick={onBack} style={{ background: 'none', border: 'none', color: '#2c3e50', cursor: 'pointer', padding: 0, marginBottom: 12, fontSize: '0.88rem' }}>← 戻る</button>
        <p>球団データが見つかりませんでした。</p>
      </div>
    );
  }

  const managerProfile = team.manager_user_id ? profiles.find(pr => pr.id === team.manager_user_id) : null;
  const teamPlayers = players.filter(p => p.team_id === team.id && p.status === 'active');

  const pitchers = teamPlayers.filter(p => p.position === 'P' || p.position === '投手');
  const assignedPitchers = PITCHER_ROLES.map(r => {
    const found = pitchers.find(p => (p.pitcher_role ?? 'starter') === r.role && (p.pitcher_slot ?? 1) === r.slot);
    return { ...r, player: found ?? null };
  });

  const fielders = teamPlayers
    .filter(p => p.position !== 'P' && p.position !== '投手')
    .sort((a, b) => (a.batting_order ?? 99) - (b.batting_order ?? 99));
  const lineup = fielders.slice(0, 9);

  const totalAB = teamPlayers.reduce((sum, p) => sum + (p.career_at_bats ?? 0), 0);
  const totalH = teamPlayers.reduce((sum, p) => sum + (p.career_hits ?? 0), 0);
  const totalHR = teamPlayers.reduce((sum, p) => sum + (p.career_home_runs ?? 0), 0);
  const totalPitcherSO = pitchers.reduce((sum, p) => sum + (p.career_strikeouts ?? 0), 0);
const totalEarnedRuns = pitchers.reduce((sum, p) => sum + (p.career_earned_runs ?? 0), 0);
const totalInningsOuts = pitchers.reduce((sum, p) => sum + (p.career_innings_outs ?? 0), 0);
const teamEra = formatEra(totalEarnedRuns, totalInningsOuts);

  const teamAvg = totalAB > 0 ? (totalH / totalAB).toFixed(3).replace(/^0/, '') : '.000';

  let runsScored = 0;
  let runsAllowed = 0;
  for (const g of games) {
    if (g.home_team_id === team.id) {
      runsScored += g.home_score ?? 0;
      runsAllowed += g.away_score ?? 0;
    } else if (g.away_team_id === team.id) {
      runsScored += g.away_score ?? 0;
      runsAllowed += g.home_score ?? 0;
    }
  }

  const avgFieldingStat = fielders.length > 0
    ? fielders.reduce((sum, p) => sum + ((p.stat_fielding ?? 50) + (p.stat_catching ?? 50)) / 2, 0) / fielders.length
    : 50;
  const fieldingPct = (0.960 + (avgFieldingStat / 100) * 0.035).toFixed(3).replace(/^0/, '');

  const totalGames = team.wins + team.losses;
  const winPct = totalGames > 0 ? (team.wins / totalGames).toFixed(3).replace(/^0/, '') : '.000';
  return (
    <div style={{ background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, padding: 20 }}>
      <div style={{ marginBottom: 14 }}>
        <button onClick={onBack} style={{ background: 'none', border: 'none', color: '#2c3e50', cursor: 'pointer', padding: 0, fontSize: '0.88rem', fontWeight: 600 }}>← 前の画面へ戻る</button>
      </div>

      <div style={{ borderBottom: '2px solid #2c3e50', paddingBottom: 14, marginBottom: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <span style={{ fontSize: '0.78rem', background: '#2c3e50', color: '#fff', padding: '2px 8px', borderRadius: 4, fontWeight: 700, marginRight: 8 }}>
            現在 {rankIndex + 1}位
          </span>
          <h2 style={{ display: 'inline', margin: 0, fontSize: '1.4rem', color: '#1a252f' }}>{team.name}</h2>
        </div>
        <div style={{ fontSize: '0.9rem', color: '#444' }}>
          <strong>{team.wins}</strong>勝 <strong>{team.losses}</strong>敗 <strong>{team.draws}</strong>分（勝率 {winPct}）
        </div>
      </div>

      <div style={{ background: '#fafaf8', padding: '12px 16px', borderRadius: 6, border: '1px solid #eeeeea', marginBottom: 18, fontSize: '0.9rem' }}>
        <span style={{ color: '#666', fontWeight: 700, marginRight: 10 }}>監督：</span>
        {team.manager_user_id ? (
          <button
            onClick={() => onSelectUser(team.manager_user_id)}
            style={{ background: 'none', border: 'none', color: '#1b4f72', fontWeight: 700, textDecoration: 'underline', cursor: 'pointer', padding: 0, fontSize: '0.95rem' }}
          >
            @{managerProfile?.username ?? 'ユーザー監督'}
          </button>
        ) : (
          <span style={{ color: '#555', fontWeight: 600 }}>AI監督（現在監督募集中）</span>
        )}
      </div>

      <div style={{ marginBottom: 22 }}>
        <div style={{ fontSize: '0.88rem', fontWeight: 700, marginBottom: 8, color: '#333' }}>チーム成績</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 8 }}>
          {[
            { label: '現在順位', val: `${rankIndex + 1} 位` },
            { label: 'チーム打率', val: teamAvg },
            { label: 'チーム本塁打', val: `${totalHR} 本` },
            { label: 'チーム打点(得点)', val: `${runsScored} 点` },
            { label: 'チーム失点', val: `${runsAllowed} 点` },
            { label: 'チーム守備率', val: fieldingPct },
            { label: 'チーム防御率', val: teamEra },
{ label: 'チーム奪三振', val: `${totalPitcherSO} 個` }

          ].map(item => (
            <div key={item.label} style={{ background: '#fafaf8', border: '1px solid #e6e6e2', borderRadius: 6, padding: '10px 8px', textAlign: 'center' }}>
              <div style={{ fontSize: '0.74rem', color: '#666', marginBottom: 4 }}>{item.label}</div>
              <div style={{ fontSize: '1.05rem', fontWeight: 700, fontFamily: 'monospace', color: '#1a252f' }}>{item.val}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: '0.88rem', fontWeight: 700, marginBottom: 8, color: '#333' }}>現在のスタメン打順（1番〜9番）</div>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
          <thead>
            <tr style={{ background: '#efefec', borderBottom: '1px solid #dcdcd8', color: '#555', fontSize: '0.76rem', whiteSpace: 'nowrap' }}>
              <th style={{ padding: 8, width: 44 }}>打順</th>
              <th style={{ padding: 8, width: 48 }}>守備</th>
              <th style={{ padding: 8, textAlign: 'left' }}>選手名</th>
              <th style={{ padding: 8, textAlign: 'right' }}>能力(ミ/パ/走)</th>
              <th style={{ padding: 8, textAlign: 'right' }}>打率 / 本塁打</th>
            </tr>
          </thead>
          <tbody>
            {lineup.map((p, idx) => {
              const avg = p.career_at_bats > 0 ? (p.career_hits / p.career_at_bats).toFixed(3).replace(/^0/, '') : '.000';
              const cRank = getRankInfo(p.stat_contact);
              const pRank = getRankInfo(p.stat_power);
              const sRank = getRankInfo(p.stat_speed);
              return (
                <tr key={p.id} style={{ borderBottom: '1px solid #f0f0ec', whiteSpace: 'nowrap' }}>
                  <td style={{ padding: '8px', textAlign: 'center', fontWeight: 700 }}>{idx + 1}番</td>
                  <td style={{ padding: '8px', textAlign: 'center', color: '#555' }}>{p.position}</td>
                  <td style={{ padding: '8px' }}>
                    <button
                      onClick={() => onSelectPlayer(p.id)}
                      style={{ background: 'none', border: 'none', padding: 0, color: p.is_ai ? '#222' : '#1b4f72', fontWeight: p.is_ai ? 600 : 700, textDecoration: 'underline', cursor: 'pointer', fontSize: '0.86rem' }}
                    >
                      {p.name}
                    </button>
                  </td>
                  <td style={{ padding: '8px', textAlign: 'right', fontWeight: 700 }}>
                    <span style={{ color: cRank.color }}>{cRank.rank}</span>{' '}
                    <span style={{ color: pRank.color }}>{pRank.rank}</span>{' '}
                    <span style={{ color: sRank.color }}>{sRank.rank}</span>
                  </td>
                  <td style={{ padding: '8px', textAlign: 'right', fontFamily: 'monospace', color: '#444' }}>
                    {avg} / {p.career_home_runs}本
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div>
        <div style={{ fontSize: '0.88rem', fontWeight: 700, marginBottom: 8, color: '#333' }}>現在の投手陣（先発6・中継ぎ5・抑え1）</div>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
          <thead>
            <tr style={{ background: '#efefec', borderBottom: '1px solid #dcdcd8', color: '#555', fontSize: '0.76rem', whiteSpace: 'nowrap' }}>
              <th style={{ padding: 8, width: 110, textAlign: 'left' }}>役割</th>
              <th style={{ padding: 8, textAlign: 'left' }}>投手名</th>
              <th style={{ padding: 8, textAlign: 'right' }}>球速 / 制・ス・変</th>
              <th style={{ padding: 8, textAlign: 'right' }}>成績(勝/S/H)</th>
            </tr>
          </thead>
          <tbody>
            {assignedPitchers.map(item => {
              const p = item.player;
              if (!p) {
                return (
                  <tr key={`${item.role}-${item.slot}`} style={{ borderBottom: '1px solid #f0f0ec', whiteSpace: 'nowrap', color: '#999' }}>
                    <td style={{ padding: '8px', fontWeight: 600 }}>{item.label}</td>
                    <td style={{ padding: '8px' }} colSpan={3}>未設定</td>
                  </tr>
                );
              }
              const vel = calcVelocityKmh(p.stat_velocity ?? p.stat_pitching);
              const ctrlRank = getRankInfo(p.stat_control ?? 50);
              const stamRank = getRankInfo(p.stat_stamina);
              const brkRank = getRankInfo(p.stat_breaking ?? 50);
              return (
                <tr key={`${item.role}-${item.slot}`} style={{ borderBottom: '1px solid #f0f0ec', whiteSpace: 'nowrap' }}>
                  <td style={{ padding: '8px', fontWeight: 700, color: item.role === 'closer' ? '#b45309' : item.role === 'reliever' ? '#2e6f40' : '#1b4f72' }}>
                    {item.label}
                  </td>
                  <td style={{ padding: '8px' }}>
                    <button
                      onClick={() => onSelectPlayer(p.id)}
                      style={{ background: 'none', border: 'none', padding: 0, color: p.is_ai ? '#222' : '#1b4f72', fontWeight: p.is_ai ? 600 : 700, textDecoration: 'underline', cursor: 'pointer', fontSize: '0.86rem' }}
                    >
                      {p.name}
                    </button>
                  </td>
                  <td style={{ padding: '8px', textAlign: 'right', fontWeight: 700 }}>
                    <span style={{ fontFamily: 'monospace', fontWeight: 400, marginRight: 6 }}>{vel}km</span>
                    <span style={{ color: ctrlRank.color }}>{ctrlRank.rank}</span>{' '}
                    <span style={{ color: stamRank.color }}>{stamRank.rank}</span>{' '}
                    <span style={{ color: brkRank.color }}>{brkRank.rank}</span>
                  </td>
                  <td style={{ padding: '8px', textAlign: 'right', fontFamily: 'monospace', color: '#444' }}>
                    {p.career_wins ?? 0}勝 {p.career_saves ?? 0}S {p.career_holds ?? 0}H
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
