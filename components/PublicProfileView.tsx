'use client';

import { useEffect, useState } from 'react';
import { createSupabaseBrowser } from '@/lib/supabaseBrowser';
import {
  getRankInfo, calcVelocityKmh, FIELDER_STATS, PITCHER_STATS,
  formatAvg, formatOps, formatInnings, formatWhip
} from '@/lib/statUtils';

export default function PublicProfileView({
  mode,
  targetPlayerId,
  targetUserId,
  currentUserId,
  players,
  profiles,
  teams,
  onSelectPlayer,
  onSelectUser,
  onStartDM,
  onBack,
  onRefresh
}: {
  mode: 'publicPlayer' | 'publicUser';
  targetPlayerId: string | null;
  targetUserId: string | null;
  currentUserId: string;
  players: any[];
  profiles: any[];
  teams: any[];
  onSelectPlayer: (playerId: string) => void;
  onSelectUser: (userId: string) => void;
  onStartDM: (userId: string) => void;
  onBack: () => void;
  onRefresh: () => void;
}) {
  const supabase = createSupabaseBrowser();
  const [editing, setEditing] = useState(false);
  const [editUsername, setEditUsername] = useState('');
  const [editBio, setEditBio] = useState('');
  const [saving, setSaving] = useState(false);

  const [seasonStatsList, setSeasonStatsList] = useState<any[]>([]);
  const [selectedYear, setSelectedYear] = useState<string>('1');

  const player = mode === 'publicPlayer' ? players.find(p => p.id === targetPlayerId) : null;

  useEffect(() => {
    if (mode !== 'publicPlayer' || !player?.id) return;
    setSelectedYear(String(player.age_seasons ?? 1));
    supabase
      .from('player_season_stats')
      .select('*')
      .eq('player_id', player.id)
      .order('season_year', { ascending: true })
      .then(({ data }) => {
        setSeasonStatsList(data ?? []);
      });
  }, [mode, player?.id]);

  if (mode === 'publicPlayer') {
    if (!player) {
      return (
        <div style={{ background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, padding: 20 }}>
          <button onClick={onBack} style={{ background: 'none', border: 'none', color: '#2c3e50', cursor: 'pointer', padding: 0, marginBottom: 12, fontSize: '0.88rem' }}>← 戻る</button>
          <p>選手データが見つかりませんでした。</p>
        </div>
      );
    }

    const ownerProfile = profiles.find(pr => pr.id === player.user_id);
    const teamName = teams.find(t => t.id === player.team_id)?.name ?? '無所属';
    const isPitcher = player.position === 'P' || player.position === '投手';
    const statDefs = isPitcher ? PITCHER_STATS : FIELDER_STATS;

    const maxYear = Math.max(player.age_seasons ?? 1, ...seasonStatsList.map(s => s.season_year ?? 1));
    const yearOptions = Array.from({ length: maxYear }, (_, i) => i + 1);
    const currentSeasonObj = seasonStatsList.find(s => String(s.season_year) === selectedYear);

    const dispStats = selectedYear === 'career'
      ? {
          games: player.career_games ?? 0, at_bats: player.career_at_bats ?? 0, hits: player.career_hits ?? 0,
          doubles: player.career_doubles ?? 0, triples: player.career_triples ?? 0, home_runs: player.career_home_runs ?? 0,
          rbi: player.career_rbi ?? 0, walks: player.career_walks ?? 0, strikeouts_batting: player.career_strikeouts_batting ?? 0,
          wins: player.career_wins ?? 0, losses: player.career_losses ?? 0, innings_outs: player.career_innings_outs ?? 0,
          strikeouts: player.career_strikeouts ?? 0, hits_allowed: player.career_hits_allowed ?? 0, walks_allowed: player.career_walks_allowed ?? 0
        }
      : {
          games: currentSeasonObj?.games ?? 0, at_bats: currentSeasonObj?.at_bats ?? 0, hits: currentSeasonObj?.hits ?? 0,
          doubles: currentSeasonObj?.doubles ?? 0, triples: currentSeasonObj?.triples ?? 0, home_runs: currentSeasonObj?.home_runs ?? 0,
          rbi: currentSeasonObj?.rbi ?? 0, walks: currentSeasonObj?.walks ?? 0, strikeouts_batting: currentSeasonObj?.strikeouts_batting ?? 0,
          wins: currentSeasonObj?.wins ?? 0, losses: currentSeasonObj?.losses ?? 0, innings_outs: currentSeasonObj?.innings_outs ?? 0,
          strikeouts: currentSeasonObj?.strikeouts ?? 0, hits_allowed: currentSeasonObj?.hits_allowed ?? 0, walks_allowed: currentSeasonObj?.walks_allowed ?? 0
        };
    return (
      <div style={{ background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, padding: 20 }}>
        <div style={{ marginBottom: 14 }}>
          <button onClick={onBack} style={{ background: 'none', border: 'none', color: '#2c3e50', cursor: 'pointer', padding: 0, fontSize: '0.88rem', fontWeight: 600 }}>← 前の画面へ戻る</button>
        </div>

        <div style={{ borderBottom: '1px solid #e6e6e2', paddingBottom: 16, marginBottom: 18, display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          {player.avatar_url ? (
            <img src={player.avatar_url} alt={player.name} style={{ width: 72, height: 72, borderRadius: '50%', objectFit: 'cover', border: '1px solid #ccc' }} />
          ) : (
            <div style={{ width: 72, height: 72, borderRadius: '50%', background: '#efefec', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#777', fontSize: '0.75rem', border: '1px solid #dcdcd8' }}>NO IMG</div>
          )}

          <div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '1.35rem' }}>{player.name}</h2>
              <span style={{ fontSize: '0.8rem', background: '#efefec', padding: '2px 8px', borderRadius: 4, color: '#444' }}>
                {player.is_ai ? 'AI選手' : `${player.generation ?? 1}世代目`}
              </span>
            </div>
            <div style={{ fontSize: '0.86rem', color: '#444', marginTop: 4 }}>
              {teamName} ｜ {player.position} ｜ <strong>{player.real_age ?? 18}歳</strong>（{player.birthplace ?? '東京都'}出身）
            </div>
            <div style={{ fontSize: '0.82rem', color: '#2e6f40', fontWeight: 700, marginTop: 3 }}>
              成長タイプ：{player.growth_type ?? '普通'}
            </div>
            {!player.is_ai && player.user_id && (
              <div style={{ fontSize: '0.82rem', color: '#555', marginTop: 4 }}>
                育成ユーザー：
                <button onClick={() => onSelectUser(player.user_id)} style={{ background: 'none', border: 'none', color: '#1b4f72', fontWeight: 700, textDecoration: 'underline', cursor: 'pointer', padding: 0, fontSize: '0.84rem' }}>
                  @{ownerProfile?.username ?? 'ユーザー'}
                </button>
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16, fontSize: '0.92rem' }}>
          <div style={{ background: '#fafaf8', padding: 14, borderRadius: 4, border: '1px solid #eeeeea' }}>
            <div style={{ fontWeight: 700, marginBottom: 8, color: '#444', fontSize: '0.84rem' }}>{isPitcher ? '投手能力（6項目）' : '野手能力（6項目）'}</div>
            <div style={{ lineHeight: 2 }}>
              {statDefs.map(s => {
                const val = player[s.key] ?? 30;
                const info = getRankInfo(val);
                return (
                  <div key={s.key} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px dashed #ecece8' }}>
                    <span>{s.label}</span>
                    <span>
                      <strong style={{ color: info.color, fontSize: '1.05rem', marginRight: 6 }}>{info.rank}</strong>
                      <span style={{ color: '#666', fontSize: '0.82rem' }}>({s.key === 'stat_velocity' ? `${calcVelocityKmh(val)}km/h` : val})</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ background: '#fafaf8', padding: 14, borderRadius: 4, border: '1px solid #eeeeea' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontWeight: 700, color: '#444', fontSize: '0.84rem' }}>年度別・通算成績</span>
              <select value={selectedYear} onChange={e => setSelectedYear(e.target.value)} style={{ padding: '3px 8px', fontSize: '0.8rem', borderRadius: 4, border: '1px solid #ccc', background: '#fff', fontWeight: 600 }}>
                {yearOptions.map(yr => <option key={yr} value={String(yr)}>{yr}年度目</option>)}
                <option value="career">通算成績</option>
              </select>
            </div>
            <div style={{ lineHeight: 2 }}>
              {isPitcher ? (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px dashed #ecece8' }}><span>登板</span><strong>{dispStats.games} 試合</strong></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px dashed #ecece8' }}><span>勝利</span><strong>{dispStats.wins} 勝</strong></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px dashed #ecece8' }}><span>敗北</span><strong>{dispStats.losses} 敗</strong></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px dashed #ecece8' }}><span>投球回</span><strong>{formatInnings(dispStats.innings_outs)} 回</strong></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px dashed #ecece8' }}><span>奪三振</span><strong>{dispStats.strikeouts} 個</strong></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>WHIP</span><strong>{formatWhip(dispStats.hits_allowed, dispStats.walks_allowed, dispStats.innings_outs)}</strong></div>
                </>
              ) : (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px dashed #ecece8' }}><span>打率</span><strong>{formatAvg(dispStats.hits, dispStats.at_bats)}</strong></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px dashed #ecece8' }}><span>打点</span><strong>{dispStats.rbi} 点</strong></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px dashed #ecece8' }}><span>本塁打</span><strong>{dispStats.home_runs} 本</strong></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px dashed #ecece8' }}><span>安打</span><strong>{dispStats.hits} 本</strong></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px dashed #ecece8' }}><span>三振</span><strong>{dispStats.strikeouts_batting} 個</strong></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>OPS</span><strong>{formatOps(dispStats)}</strong></div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }
  const profile = profiles.find(pr => pr.id === targetUserId);
  const activePlayer = players.find(p => p.user_id === targetUserId && p.status === 'active');
  const managedTeam = teams.find(t => t.manager_user_id === targetUserId);
  const isMe = targetUserId === currentUserId;

  function startEdit() {
    setEditUsername(profile?.username ?? '');
    setEditBio(profile?.bio ?? '');
    setEditing(true);
  }

  async function saveProfile() {
    if (!editUsername.trim()) return;
    setSaving(true);
    await supabase.from('profiles').upsert({
      id: currentUserId,
      username: editUsername.trim(),
      bio: editBio.trim(),
      generation_count: profile?.generation_count ?? (activePlayer ? 1 : 0)
    });
    setSaving(false);
    setEditing(false);
    onRefresh();
  }

  return (
    <div style={{ background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, padding: 20 }}>
      <div style={{ marginBottom: 14 }}>
        <button onClick={onBack} style={{ background: 'none', border: 'none', color: '#2c3e50', cursor: 'pointer', padding: 0, fontSize: '0.88rem', fontWeight: 600 }}>← 前の画面へ戻る</button>
      </div>

      <div style={{ borderBottom: '1px solid #e6e6e2', paddingBottom: 16, marginBottom: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ fontSize: '0.78rem', color: '#666', marginBottom: 2 }}>ユーザープロフィール</div>
          <h2 style={{ margin: 0, fontSize: '1.4rem', color: '#1a252f' }}>@{profile?.username ?? '名無しユーザー'}</h2>
        </div>

        {!isMe && targetUserId && (
          <button onClick={() => onStartDM(targetUserId)} style={{ padding: '9px 16px', background: '#2c3e50', color: '#fff', border: 'none', borderRadius: 4, fontSize: '0.88rem', fontWeight: 700, cursor: 'pointer' }}>
            この人とチャットする（プライベート）
          </button>
        )}

        {isMe && !editing && (
          <button onClick={startEdit} style={{ padding: '6px 14px', background: '#efefec', border: '1px solid #ccc', borderRadius: 4, fontSize: '0.82rem', cursor: 'pointer' }}>
            プロフィール編集
          </button>
        )}
      </div>

      {editing ? (
        <div style={{ background: '#fafaf8', padding: 16, borderRadius: 6, border: '1px solid #e6e6e2', marginBottom: 18 }}>
          <div style={{ marginBottom: 10 }}>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 4 }}>ユーザー名</label>
            <input value={editUsername} onChange={e => setEditUsername(e.target.value)} style={{ width: '100%', padding: 8, borderRadius: 4, border: '1px solid #ccc', boxSizing: 'border-box' }} />
          </div>
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 4 }}>自己紹介</label>
            <textarea rows={3} value={editBio} onChange={e => setEditBio(e.target.value)} placeholder="好きな球団や意気込みなど" style={{ width: '100%', padding: 8, borderRadius: 4, border: '1px solid #ccc', boxSizing: 'border-box' }} />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={saveProfile} disabled={saving} style={{ padding: '7px 16px', background: '#2c3e50', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer', fontWeight: 600 }}>保存する</button>
            <button onClick={() => setEditing(false)} style={{ padding: '7px 14px', background: '#fff', border: '1px solid #ccc', borderRadius: 4, cursor: 'pointer' }}>キャンセル</button>
          </div>
        </div>
      ) : (
        <div style={{ marginBottom: 20 }}>
          <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.6, color: profile?.bio ? '#333' : '#999', whiteSpace: 'pre-wrap' }}>
            {profile?.bio || '自己紹介はまだ設定されていません。'}
          </p>
        </div>
      )}

      <div style={{ background: '#fafaf8', padding: 16, borderRadius: 6, border: '1px solid #eeeeea' }}>
        <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#555', marginBottom: 10 }}>現在の活動状況</div>
        {activePlayer ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            {activePlayer.avatar_url && <img src={activePlayer.avatar_url} alt="" style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover' }} />}
            <div style={{ fontSize: '0.95rem' }}>
              現在育成中：
              <button onClick={() => onSelectPlayer(activePlayer.id)} style={{ background: 'none', border: 'none', color: '#1b4f72', fontWeight: 700, textDecoration: 'underline', cursor: 'pointer', padding: 0, fontSize: '1rem' }}>
                {activePlayer.name}
              </button>
              <span style={{ marginLeft: 8, fontSize: '0.84rem', color: '#444' }}>
                （<strong>{activePlayer.generation ?? 1}世代目</strong> ／ {teams.find(t => t.id === activePlayer.team_id)?.name ?? ''}・{activePlayer.real_age ?? 18}歳）
              </span>
            </div>
          </div>
        ) : managedTeam ? (
          <div style={{ fontSize: '0.95rem' }}>現在指揮中：<strong>{managedTeam.name} 監督</strong></div>
        ) : (
          <div style={{ fontSize: '0.88rem', color: '#777' }}>まだ選手登録・監督就任をしていません。</div>
        )}
      </div>
    </div>
  );
}
