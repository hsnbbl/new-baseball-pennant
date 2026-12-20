'use client';

import { useEffect, useState } from 'react';
import { createSupabaseBrowser } from '@/lib/supabaseBrowser';
import {
  getRankInfo, calcVelocityKmh, FIELDER_STATS, PITCHER_STATS, PREFECTURES,
  formatAvg, formatOps, formatInnings, formatWhip,formatEra
} from '@/lib/statUtils';

export default function PlayerView({
  player,
  teams,
  onRefresh
}: {
  player: any;
  teams: any[];
  onRefresh: () => void;
}) {
  const supabase = createSupabaseBrowser();
  const [teamId, setTeamId] = useState('');
  const [name, setName] = useState('');
  const [position, setPosition] = useState('CF');
  const [birthplace, setBirthplace] = useState('東京都');
  const [appealPoint, setAppealPoint] = useState('stat_contact');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [selectedMenu, setSelectedMenu] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  // 年度別成績用
  const [seasonStatsList, setSeasonStatsList] = useState<any[]>([]);
  const [selectedYear, setSelectedYear] = useState<string>('1');

  useEffect(() => {
    if (!player?.id) return;
    setSelectedYear(String(player.age_seasons ?? 1));
    supabase
      .from('player_season_stats')
      .select('*')
      .eq('player_id', player.id)
      .order('season_year', { ascending: true })
      .then(({ data }) => {
        setSeasonStatsList(data ?? []);
      });
  }, [player?.id, player?.career_games]);

  const isCreatingPitcher = position === 'P';
  const appealList = isCreatingPitcher ? PITCHER_STATS : FIELDER_STATS;

  function handlePositionChange(newPos: string) {
    setPosition(newPos);
    setAppealPoint(newPos === 'P' ? 'stat_velocity' : 'stat_contact');
  }

  async function uploadAvatar(file: File): Promise<string | null> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    const ext = file.name.split('.').pop() || 'png';
    const filePath = `${user.id}_${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('avatars').upload(filePath, file);
    if (error) return null;
    const { data } = supabase.storage.from('avatars').getPublicUrl(filePath);
    return data.publicUrl;
  }

  async function createPlayer() {
    setBusy(true);
    setMessage('');
    let uploadedUrl: string | null = null;
    if (avatarFile) uploadedUrl = await uploadAvatar(avatarFile);

    const res = await fetch('/api/player', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        team_id: teamId, name, position, birthplace, appeal_point: appealPoint, avatar_url: uploadedUrl
      })
    });
    const data = await res.json();
    setMessage(data.error ?? '18歳ルーキーとして入団しました！');
    setBusy(false);
    if (data.success) onRefresh();
  }

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setMessage('画像をアップロード中...');
    const url = await uploadAvatar(file);
    if (!url) {
      setMessage('画像のアップロードに失敗しました。');
      setBusy(false);
      return;
    }
    const res = await fetch('/api/player', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ avatar_url: url })
    });
    const data = await res.json();
    setMessage(data.error ?? 'プロフィール画像を更新しました！');
    setBusy(false);
    onRefresh();
  }

  async function practice() {
    if (!player) return;
    const isPitcher = player.position === 'P' || player.position === '投手';
    const menuToSend = selectedMenu || (isPitcher ? 'stat_velocity' : 'stat_contact');
    setBusy(true);
    const res = await fetch('/api/player', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ menu: menuToSend })
    });
    const data = await res.json();
    setMessage(data.error ?? data.message);
    setBusy(false);
    onRefresh();
  }
  const inputStyle = { width: '100%', padding: 8, borderRadius: 4, border: '1px solid #ccc', boxSizing: 'border-box' as const, fontSize: '0.9rem' };
  const labelStyle = { display: 'block', fontSize: '0.84rem', fontWeight: 700, marginBottom: 4, color: '#333' };

  if (!player) {
    return (
      <div style={{ background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, padding: 20 }}>
        <h2 style={{ fontSize: '1.1rem', marginTop: 0, borderBottom: '1px solid #eee', paddingBottom: 10 }}>新規ルーキー登録（18歳スタート）</h2>
        <p style={{ fontSize: '0.84rem', color: '#666', marginBottom: 18 }}>
          全選手18歳・基本能力Fからスタートします。アピールポイント1つがE確定、さらに50%の確率でもう1つEランクが付きます。
        </p>
        {message && <div style={{ padding: 10, background: '#fef3c7', borderRadius: 4, marginBottom: 14, fontSize: '0.88rem', fontWeight: 600 }}>{message}</div>}

        <div style={{ marginBottom: 14 }}>
          <label style={labelStyle}>選手プロフィール画像（あとからいつでも変更可能）</label>
          <input type="file" accept="image/*" onChange={e => setAvatarFile(e.target.files?.[0] ?? null)} style={{ fontSize: '0.84rem' }} />
        </div>
        <div style={{ marginBottom: 14 }}>
          <label style={labelStyle}>選手名</label>
          <input placeholder="例：山田 太郎" value={name} onChange={e => setName(e.target.value)} style={inputStyle} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
          <div>
            <label style={labelStyle}>出身地</label>
            <select value={birthplace} onChange={e => setBirthplace(e.target.value)} style={inputStyle}>
              {PREFECTURES.map(pref => <option key={pref} value={pref}>{pref}</option>)}
            </select>
          </div>
          <div>
            <label style={labelStyle}>ポジション</label>
            <select value={position} onChange={e => handlePositionChange(e.target.value)} style={inputStyle}>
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
        </div>
        <div style={{ marginBottom: 14 }}>
          <label style={labelStyle}>入団球団</label>
          <select value={teamId} onChange={e => setTeamId(e.target.value)} style={inputStyle}>
            <option value="">選択してください</option>
            {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
        <div style={{ marginBottom: 20 }}>
          <label style={labelStyle}>アピールポイント（{isCreatingPitcher ? '投手' : '野手'}能力から選択）</label>
          <select value={appealPoint} onChange={e => setAppealPoint(e.target.value)} style={inputStyle}>
            {appealList.map(opt => <option key={opt.key} value={opt.key}>{opt.appeal}</option>)}
          </select>
        </div>
        <button onClick={createPlayer} disabled={busy} style={{ width: '100%', padding: 12, background: '#2c3e50', color: '#fff', border: 'none', borderRadius: 4, fontSize: '0.95rem', fontWeight: 700, cursor: 'pointer' }}>
          {busy ? '登録中...' : '18歳ルーキーとして入団する'}
        </button>
      </div>
    );
  }

  const isPitcher = player.position === 'P' || player.position === '投手';
  const statDefs = isPitcher ? PITCHER_STATS : FIELDER_STATS;
  const teamName = teams.find(t => t.id === player.team_id)?.name ?? '';

  const maxYear = Math.max(player.age_seasons ?? 1, ...seasonStatsList.map(s => s.season_year ?? 1));
  const yearOptions = Array.from({ length: maxYear }, (_, i) => i + 1);
  const currentSeasonObj = seasonStatsList.find(s => String(s.season_year) === selectedYear);

  const dispStats = selectedYear === 'career'
    ? {
        games: player.career_games ?? 0,
        at_bats: player.career_at_bats ?? 0,
        hits: player.career_hits ?? 0,
        doubles: player.career_doubles ?? 0,
        triples: player.career_triples ?? 0,
        home_runs: player.career_home_runs ?? 0,
        rbi: player.career_rbi ?? 0,
        walks: player.career_walks ?? 0,
        strikeouts_batting: player.career_strikeouts_batting ?? 0,
        wins: player.career_wins ?? 0,
        losses: player.career_losses ?? 0,
        innings_outs: player.career_innings_outs ?? 0,
        strikeouts: player.career_strikeouts ?? 0,
        hits_allowed: player.career_hits_allowed ?? 0,
        walks_allowed: player.career_walks_allowed ?? 0,
        earned_runs: player.career_earned_runs ?? 0
      }
    : {
        games: currentSeasonObj?.games ?? 0,
        at_bats: currentSeasonObj?.at_bats ?? 0,
        hits: currentSeasonObj?.hits ?? 0,
        doubles: currentSeasonObj?.doubles ?? 0,
        triples: currentSeasonObj?.triples ?? 0,
        home_runs: currentSeasonObj?.home_runs ?? 0,
        rbi: currentSeasonObj?.rbi ?? 0,
        walks: currentSeasonObj?.walks ?? 0,
        strikeouts_batting: currentSeasonObj?.strikeouts_batting ?? 0,
        wins: currentSeasonObj?.wins ?? 0,
        losses: currentSeasonObj?.losses ?? 0,
        innings_outs: currentSeasonObj?.innings_outs ?? 0,
        strikeouts: currentSeasonObj?.strikeouts ?? 0,
        hits_allowed: currentSeasonObj?.hits_allowed ?? 0,
        walks_allowed: currentSeasonObj?.walks_allowed ?? 0,
        earned_runs: currentSeasonObj?.earned_runs ?? 0
      };
  const jst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const todayStr = jst.toISOString().slice(0, 10);
  const lastDate = player.last_point_reset_date;
  let remainingPoints = player.action_points ?? 15;
  if (lastDate && lastDate < todayStr) {
    const diffDays = Math.max(1, Math.floor((new Date(todayStr).getTime() - new Date(lastDate).getTime()) / 86400000));
    remainingPoints = Math.min(30, remainingPoints + diffDays * 15);
  }

  const activeMenu = selectedMenu || statDefs[0].key;

  return (
    <div style={{ background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, padding: 20 }}>
      {message && <div style={{ padding: '10px 14px', background: '#f0fdf4', borderLeft: '4px solid #2e6f40', marginBottom: 16, fontSize: '0.88rem', fontWeight: 600 }}>{message}</div>}

      <div style={{ borderBottom: '1px solid #e6e6e2', paddingBottom: 16, marginBottom: 18, display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ textAlign: 'center' }}>
          {player.avatar_url ? (
            <img src={player.avatar_url} alt={player.name} style={{ width: 72, height: 72, borderRadius: '50%', objectFit: 'cover', border: '1px solid #ccc', display: 'block' }} />
          ) : (
            <div style={{ width: 72, height: 72, borderRadius: '50%', background: '#efefec', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#777', fontSize: '0.75rem', border: '1px solid #dcdcd8' }}>NO IMG</div>
          )}
          <label style={{ display: 'inline-block', marginTop: 6, fontSize: '0.74rem', color: '#2563eb', cursor: 'pointer', textDecoration: 'underline' }}>
            画像を変更
            <input type="file" accept="image/*" onChange={handleAvatarChange} style={{ display: 'none' }} />
          </label>
        </div>

        <div>
          <h2 style={{ margin: '0 0 4px 0', fontSize: '1.35rem' }}>{player.name}</h2>
          <div style={{ fontSize: '0.86rem', color: '#444' }}>
            {teamName} ｜ {player.position} ｜ <strong>{player.real_age ?? 18}歳</strong>（{player.birthplace ?? '東京都'}出身）
          </div>
          <div style={{ fontSize: '0.82rem', color: '#2e6f40', fontWeight: 700, marginTop: 4 }}>
            成長タイプ：{player.growth_type ?? '普通'}
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16, marginBottom: 20, fontSize: '0.92rem' }}>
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
            <select
              value={selectedYear}
              onChange={e => setSelectedYear(e.target.value)}
              style={{ padding: '3px 8px', fontSize: '0.8rem', borderRadius: 4, border: '1px solid #ccc', background: '#fff', fontWeight: 600 }}
            >
              {yearOptions.map(yr => (
                <option key={yr} value={String(yr)}>{yr}年度目</option>
              ))}
              <option value="career">通算成績</option>
            </select>
          </div>

          <div style={{ lineHeight: 2 }}>
            {isPitcher ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px dashed #ecece8' }}><span>防御率</span><strong>{formatEra(dispStats.earned_runs, dispStats.innings_outs)}</strong></div>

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

      <div style={{ background: '#fafaf8', padding: 16, borderRadius: 6, border: '1px solid #e6e6e2' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>自主練習メニュー（毎日15回回復）</span>
          <span style={{ fontSize: '0.88rem', fontWeight: 700, color: remainingPoints > 0 ? '#2e6f40' : '#b91c1c' }}>残り行動回数：{remainingPoints} 回</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8, marginBottom: 12 }}>
          {statDefs.map(m => (
            <label key={m.key} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 10px', background: activeMenu === m.key ? '#eef2ff' : '#fff', border: activeMenu === m.key ? '1px solid #2c3e50' : '1px solid #dcdcd8', borderRadius: 4, cursor: 'pointer', fontSize: '0.82rem' }}>
              <input type="radio" name="menu" value={m.key} checked={activeMenu === m.key} onChange={() => setSelectedMenu(m.key)} />
              <span>{m.menu}（{m.label}）</span>
            </label>
          ))}
        </div>
        <button onClick={practice} disabled={busy || remainingPoints <= 0} style={{ width: '100%', padding: 11, background: remainingPoints > 0 ? '#2e6f40' : '#9ca3af', color: '#fff', border: 'none', borderRadius: 4, fontSize: '0.92rem', fontWeight: 700, cursor: remainingPoints > 0 ? 'pointer' : 'not-allowed' }}>
          {busy ? '練習中...' : remainingPoints > 0 ? 'このメニューで練習する（行動1消費）' : '本日の行動回数終了'}
        </button>
      </div>
    </div>
  );
}
