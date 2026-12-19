
'use client';

import { useEffect, useState } from 'react';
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
};

export default function ManagerPage() {
  const supabase = createSupabaseBrowser();

  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [myTeam, setMyTeam] = useState<Team | null>(null);
  const [message, setMessage] = useState('');

  async function load() {
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      setMessage('ログインしてください。');
      return;
    }

    const { data: teamData } = await supabase
      .from('teams')
      .select('*');

    const { data: playerData } = await supabase
      .from('players')
      .select('*');

    setTeams(teamData ?? []);
    setPlayers(playerData ?? []);

    const mine = teamData?.find(
      t => t.manager_user_id === user.id
    );

    setMyTeam(mine ?? null);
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

    setMessage(data.error ?? '監督に就任しました！');

    load();
  }

  async function saveSettings() {
    if (!myTeam) return;

    const lineup = players
      .filter(p => p.team_id === myTeam.id && p.position !== 'P' && p.position !== '投手')
      .map((p, index) => ({
        player_id: p.id,
        order: index + 1
      }));

    const pitchers = players.filter(
      p => p.team_id === myTeam.id &&
        (p.position === 'P' || p.position === '投手')
    );

    const response = await fetch('/api/manager', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        team_id: myTeam.id,
        batting_order: lineup,
        pitcher_id: pitchers[0]?.id
      })
    });

    const data = await response.json();

    setMessage(data.error ?? '設定を保存しました。');
    load();
  }

  return (
    <main style={{ maxWidth: 800, margin: '40px auto', padding: 20 }}>
      <h1>監督画面</h1>

      {message && <p>{message}</p>}

      {!myTeam ? (
        <section>
          <h2>監督募集中の球団</h2>

          {teams
            .filter(t => !t.manager_user_id)
            .map(team => (
              <div key={team.id} style={{ marginBottom: 20 }}>
                <span>{team.name}</span>

                <button
                  style={{ marginLeft: 20 }}
                  onClick={() => becomeManager(team.id)}
                >
                  監督に就任する
                </button>
              </div>
            ))}

          <p>
            ※自分の選手が所属している球団の監督には就任できません。
          </p>
        </section>
      ) : (
        <section>
          <h2>{myTeam.name} 監督</h2>

          <h3>打順</h3>

          {players
            .filter(p => p.team_id === myTeam.id)
            .map(player => (
              <div key={player.id}>
                {player.name}（{player.position}）
              </div>
            ))}

          <h3>先発投手</h3>

          <p>
            {players.find(
              p => p.id === myTeam.starting_pitcher_player_id
            )?.name ?? '未指定'}
          </p>

          <button onClick={saveSettings}>
            打順・先発設定を保存
          </button>

          <p>
            ※現在の簡易画面では、野手は表示順に打順1〜9、
            投手は先頭の投手が指定されます。
          </p>
        </section>
      )}
    </main>
  );
}
