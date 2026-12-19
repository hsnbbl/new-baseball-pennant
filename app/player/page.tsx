
'use client';

import { useEffect, useState } from 'react';
import { createSupabaseBrowser } from '@/lib/supabaseBrowser';

type Team = {
  id: string;
  name: string;
};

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
    const { data: teamsData } = await supabase
      .from('teams')
      .select('id, name');

    setTeams(teamsData ?? []);

    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      setMessage('ログインしてください。');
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
      body: JSON.stringify({
        team_id: teamId,
        name,
        position
      })
    });

    const data = await response.json();

    setMessage(data.error ?? '選手を作成しました！');

    if (data.success) load();
  }

  async function practice() {
    const response = await fetch('/api/player', {
      method: 'PATCH'
    });

    const data = await response.json();

    setMessage(data.error ?? data.message);

    load();
  }

  return (
    <main style={{ maxWidth: 800, margin: '40px auto', padding: 20 }}>
      <h1>選手画面</h1>

      {message && <p>{message}</p>}

      {!player ? (
        <section>
          <h2>選手を作成</h2>

          <p>初回のみ選手を作成できます。</p>

          <input
            placeholder="選手名"
            value={name}
            onChange={e => setName(e.target.value)}
          />

          <br /><br />

          <select
            value={teamId}
            onChange={e => setTeamId(e.target.value)}
          >
            <option value="">入団する球団を選択</option>

            {teams.map(team => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>

          <br /><br />

          <select
            value={position}
            onChange={e => setPosition(e.target.value)}
          >
            <option value="P">投手</option>
            <option value="C">捕手</option>
            <option value="1B">一塁手</option>
            <option value="2B">二塁手</option>
            <option value="3B">三塁手</option>
            <option value="SS">遊撃手</option>
            <option value="LF">左翼手</option>
            <option value="CF">中堅手</option>
            <option value="RF">右翼手</option>
          </select>

          <br /><br />

          <button onClick={createPlayer}>
            選手を作成して入団
          </button>
        </section>
      ) : (
        <section>
          <h2>{player.name}</h2>

          <p>ポジション：{player.position}</p>

          <h3>能力</h3>

          <ul>
            <li>ミート：{rank(player.stat_contact)}</li>
            <li>パワー：{rank(player.stat_power)}</li>
            <li>走力：{rank(player.stat_speed)}</li>
            <li>守備：{rank(player.stat_fielding)}</li>
            <li>球威：{rank(player.stat_pitching)}</li>
            <li>スタミナ：{rank(player.stat_stamina)}</li>
          </ul>

          <h3>通算成績</h3>

          <ul>
            <li>試合：{player.career_games}</li>
            <li>打数：{player.career_at_bats}</li>
            <li>安打：{player.career_hits}</li>
            <li>本塁打：{player.career_home_runs}</li>
            <li>勝利：{player.career_wins}</li>
            <li>奪三振：{player.career_strikeouts}</li>
          </ul>

          <button onClick={practice}>
            今日の練習をする
          </button>
        </section>
      )}
    </main>
  );
}
