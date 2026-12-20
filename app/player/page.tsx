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
  real_age: number;
  growth_type: string;
  birthplace: string;
  appeal_point: string;
  avatar_url: string | null;
  action_points?: number;
  last_point_reset_date?: string;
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

const PREFECTURES = [
  '北海道','青森県','岩手県','宮城県','秋田県','山形県','福島県',
  '茨城県','栃木県','群馬県','埼玉県','千葉県','東京都','神奈川県',
  '新潟県','富山県','石川県','福井県','山梨県','長野県','岐阜県','静岡県','愛知県',
  '三重県','滋賀県','京都府','大阪府','兵庫県','奈良県','和歌山県',
  '鳥取県','島根県','岡山県','広島県','山口県','徳島県','香川県','愛媛県','高知県',
  '福岡県','佐賀県','長崎県','熊本県','大分県','宮崎県','鹿児島県','沖縄県'
];

const APPEAL_OPTIONS = [
  { value: 'stat_contact', label: 'ミートセンス（安打製造機候補）' },
  { value: 'stat_power', label: '長打力自慢（大砲候補）' },
  { value: 'stat_speed', label: '俊足・韋駄天（スピードスター）' },
  { value: 'stat_fielding', label: '鉄壁のグラブさばき（守備職人）' },
  { value: 'stat_pitching', label: 'キレのある直球（本格派投手）' },
  { value: 'stat_stamina', label: '無尽蔵のスタミナ（鉄腕候補）' }
];

const PRACTICE_MENUS = [
  { id: 'batting', name: '打撃マシン打ち込み', target: 'ミート' },
  { id: 'weight', name: 'ウェイトトレーニング', target: 'パワー' },
  { id: 'sprint', name: 'ベースランニング', target: '走力' },
  { id: 'fielding', name: '特守ノック', target: '守備' },
  { id: 'pitching', name: 'ブルペン投げ込み', target: '球威' },
  { id: 'stamina', name: '長距離ランニング', target: 'スタミナ' }
];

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

function getDisplayPoints(player: Player): number {
  const jst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const todayStr = jst.toISOString().slice(0, 10);
  const current = player.action_points ?? 15;
  const lastDate = player.last_point_reset_date;
  if (!lastDate || lastDate >= todayStr) return current;
  const diffDays = Math.max(1, Math.floor((new Date(todayStr).getTime() - new Date(lastDate).getTime()) / 86400000));
  return Math.min(30, current + diffDays * 15);
}

export default function PlayerPage() {
  const supabase = createSupabaseBrowser();
  const [teams, setTeams] = useState<Team[]>([]);
  const [player, setPlayer] = useState<Player | null>(null);
  const [teamId, setTeamId] = useState('');
  const [name, setName] = useState('');
  const [position, setPosition] = useState('CF');
  const [birthplace, setBirthplace] = useState('東京都');
  const [appealPoint, setAppealPoint] = useState('stat_contact');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [selectedMenu, setSelectedMenu] = useState('batting');
  const [submitting, setSubmitting] = useState(false);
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
    setSubmitting(true);
    setMessage('');

    let uploadedUrl: string | null = null;

    if (avatarFile) {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const ext = avatarFile.name.split('.').pop() || 'png';
        const filePath = `${user.id}_${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from('avatars')
          .upload(filePath, avatarFile);

        if (!uploadError) {
          const { data: publicData } = supabase.storage
            .from('avatars')
            .getPublicUrl(filePath);
          uploadedUrl = publicData.publicUrl;
        }
      }
    }

    const response = await fetch('/api/player', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        team_id: teamId,
        name,
        position,
        birthplace,
        appeal_point: appealPoint,
        avatar_url: uploadedUrl
      })
    });

    const data = await response.json();
    setMessage(data.error ?? '18歳ルーキーとして入団しました！');
    setSubmitting(false);
    if (data.success) load();
  }

  async function practice() {
    setSubmitting(true);
    const response = await fetch('/api/player', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ menu: selectedMenu })
    });
    const data = await response.json();
    setMessage(data.error ?? data.message);
    setSubmitting(false);
    load();
  }
  const teamName = teams.find(t => t.id === player?.team_id)?.name ?? '';
  const battingAvg = player && player.career_at_bats > 0
    ? (player.career_hits / player.career_at_bats).toFixed(3).replace(/^0/, '')
    : '.000';
  const remainingPoints = player ? getDisplayPoints(player) : 15;

  const boxStyle = { background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, padding: 20 };
  const inputStyle = { width: '100%', padding: 8, borderRadius: 4, border: '1px solid #ccc', boxSizing: 'border-box' as const, fontSize: '0.9rem' };
  const labelStyle = { display: 'block', fontSize: '0.84rem', fontWeight: 700, marginBottom: 4, color: '#333' };

  return (
    <div style={{ minHeight: '100vh', background: '#f7f7f5', color: '#222', fontFamily: 'sans-serif', padding: '24px 16px 64px' }}>
      <main style={{ maxWidth: 680, margin: '0 auto' }}>
        <div style={{ marginBottom: 16 }}>
          <Link href="/" style={{ color: '#2c3e50', textDecoration: 'none', fontSize: '0.88rem' }}>← リーグトップへ戻る</Link>
        </div>

        <h1 style={{ fontSize: '1.3rem', borderBottom: '2px solid #2c3e50', paddingBottom: 10, marginBottom: 20 }}>選手ルーム</h1>

        {message && (
          <div style={{ padding: '10px 14px', background: '#fff', borderLeft: '4px solid #2c3e50', marginBottom: 16, fontSize: '0.9rem', fontWeight: 600 }}>
            {message}
          </div>
        )}

        {!player ? (
          <section style={boxStyle}>
            <h2 style={{ fontSize: '1.05rem', marginTop: 0 }}>新規ルーキー登録（18歳スタート）</h2>
            <p style={{ fontSize: '0.84rem', color: '#666', marginBottom: 18 }}>
              全選手18歳・基本能力Fからスタートします。アピールポイントの能力はE確定、さらに運が良ければもう1つEランクが付きます。
            </p>

            <div style={{ marginBottom: 14 }}>
              <label style={labelStyle}>選手プロフィール画像（任意）</label>
              <input type="file" accept="image/*" onChange={e => setAvatarFile(e.target.files?.[0] ?? null)} style={{ fontSize: '0.85rem' }} />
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
            </div>

            <div style={{ marginBottom: 14 }}>
              <label style={labelStyle}>入団球団</label>
              <select value={teamId} onChange={e => setTeamId(e.target.value)} style={inputStyle}>
                <option value="">選択してください</option>
                {teams.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}
              </select>
            </div>

            <div style={{ marginBottom: 22 }}>
              <label style={labelStyle}>アピールポイント（初期Eランク確定）</label>
              <select value={appealPoint} onChange={e => setAppealPoint(e.target.value)} style={inputStyle}>
                {APPEAL_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
              </select>
            </div>

            <button onClick={createPlayer} disabled={submitting} style={{ width: '100%', padding: 12, background: '#2c3e50', color: '#fff', border: 'none', borderRadius: 4, fontSize: '0.95rem', fontWeight: 700, cursor: 'pointer' }}>
              {submitting ? '登録中...' : '18歳ルーキーとして入団する'}
            </button>
          </section>
        ) : (
          <section style={boxStyle}>
            <div style={{ borderBottom: '1px solid #e6e6e2', paddingBottom: 14, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 14 }}>
              {player.avatar_url ? (
                <img src={player.avatar_url} alt={player.name} style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover', border: '1px solid #ccc' }} />
              ) : (
                <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#efefec', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#777', fontSize: '0.75rem', border: '1px solid #dcdcd8' }}>
                  NO IMG
                </div>
              )}
              <div>
                <h2 style={{ margin: '0 0 4px 0', fontSize: '1.3rem' }}>{player.name}</h2>
                <div style={{ fontSize: '0.84rem', color: '#555' }}>
                  {teamName} ｜ {player.position} ｜ <strong>{player.real_age ?? 18}歳</strong>（{player.birthplace ?? '東京都'}出身）
                </div>
                <div style={{ fontSize: '0.8rem', color: '#2e6f40', fontWeight: 700, marginTop: 2 }}>
                  成長タイプ：{player.growth_type ?? '普通'}
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 22, fontSize: '0.9rem', lineHeight: 1.9 }}>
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

            <div style={{ background: '#fafaf8', padding: 16, borderRadius: 6, border: '1px solid #e6e6e2' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>自主練習メニュー（毎日15回回復）</span>
                <span style={{ fontSize: '0.88rem', fontWeight: 700, color: remainingPoints > 0 ? '#2e6f40' : '#b91c1c' }}>
                  残り行動回数：{remainingPoints} 回
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8, marginBottom: 12 }}>
                {PRACTICE_MENUS.map(m => (
                  <label key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 10px', background: selectedMenu === m.id ? '#eef2ff' : '#fff', border: selectedMenu === m.id ? '1px solid #2c3e50' : '1px solid #dcdcd8', borderRadius: 4, cursor: 'pointer', fontSize: '0.82rem' }}>
                    <input type="radio" name="menu" value={m.id} checked={selectedMenu === m.id} onChange={() => setSelectedMenu(m.id)} />
                    <span>{m.name}（{m.target}）</span>
                  </label>
                ))}
              </div>
              <button
                onClick={practice}
                disabled={submitting || remainingPoints <= 0}
                style={{ width: '100%', padding: 11, background: remainingPoints > 0 ? '#2e6f40' : '#9ca3af', color: '#fff', border: 'none', borderRadius: 4, fontSize: '0.92rem', fontWeight: 700, cursor: remainingPoints > 0 ? 'pointer' : 'not-allowed' }}
              >
                {submitting ? '練習中...' : remainingPoints > 0 ? 'このメニューで練習する（行動1消費）' : '本日の行動回数終了'}
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
