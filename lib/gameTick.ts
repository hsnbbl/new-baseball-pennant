
import { supabaseAdmin } from './supabaseAdmin';
import { simulateGame } from './baseballEngine';

export async function runGameTick() {
  const { data: seasons, error: seasonError } =
    await supabaseAdmin
      .from('seasons')
      .select('*')
      .eq('status', 'active')
      .order('created_at', { ascending: true })
      .limit(1);

  if (seasonError) throw seasonError;

  const season = seasons?.[0];

  if (!season) {
    return { message: '進行中のシーズンがありません。' };
  }

  if (season.current_tick >= 140) {
    await supabaseAdmin
      .from('seasons')
      .update({ status: 'finished' })
      .eq('id', season.id);

    return { message: 'シーズン終了済みです。' };
  }

  const nextTick = season.current_tick + 1;

  const { error: tickError } = await supabaseAdmin
    .from('seasons')
    .update({
      current_tick: nextTick,
      status: nextTick >= 140 ? 'finished' : 'active'
    })
    .eq('id', season.id);

  if (tickError) throw tickError;

  const { data: teams, error: teamError } =
    await supabaseAdmin
      .from('teams')
      .select('*')
      .order('id');

  if (teamError) throw teamError;

  if (!teams || teams.length < 2) {
    return { message: 'チーム数が不足しています。' };
  }

  // チームをランダムに並べ替える
  const shuffled = [...teams].sort(() => Math.random() - 0.5);

  const pairs = [];

  for (let i = 0; i + 1 < shuffled.length; i += 2) {
    pairs.push([shuffled[i], shuffled[i + 1]]);
  }

  const results = [];

  for (const [home, away] of pairs) {
    const { data: players, error: playerError } =
      await supabaseAdmin
        .from('players')
        .select('*')
        .in('team_id', [home.id, away.id])
        .eq('status', 'active');

    if (playerError) throw playerError;

    const homePlayers = players?.filter(
      p => p.team_id === home.id
    ) ?? [];

    const awayPlayers = players?.filter(
      p => p.team_id === away.id
    ) ?? [];

    const homePitcher =
      homePlayers.find(
        p => p.id === home.starting_pitcher_player_id
      ) ??
      homePlayers.find(
        p => p.position === 'P' || p.position === '投手'
      );

    const awayPitcher =
      awayPlayers.find(
        p => p.id === away.starting_pitcher_player_id
      ) ??
      awayPlayers.find(
        p => p.position === 'P' || p.position === '投手'
      );

    if (!homePitcher || !awayPitcher) {
      throw new Error(
        `${home.name} または ${away.name} に投手がいません。`
      );
    }

    const homeBatters = homePlayers
      .filter(p => p.id !== homePitcher.id)
      .sort((a, b) => (a.batting_order ?? 99) - (b.batting_order ?? 99));

    const awayBatters = awayPlayers
      .filter(p => p.id !== awayPitcher.id)
      .sort((a, b) => (a.batting_order ?? 99) - (b.batting_order ?? 99));

    if (homeBatters.length < 1 || awayBatters.length < 1) {
      throw new Error('試合を実行する野手が不足しています。');
    }

    const result = simulateGame(
      {
        id: home.id,
        name: home.name,
        lineup: homeBatters,
        pitcher: homePitcher
      },
      {
        id: away.id,
        name: away.name,
        lineup: awayBatters,
        pitcher: awayPitcher
      }
    );

    const { error: gameError } = await supabaseAdmin
      .from('games')
      .insert({
        season_id: season.id,
        tick_number: nextTick,
        home_team_id: home.id,
        away_team_id: away.id,
        home_score: result.home_score,
        away_score: result.away_score,
        summary_log: result.summary_log
      });

    if (gameError) throw gameError;

    for (const team of [home, away]) {
      let wins = team.wins;
      let losses = team.losses;
      let draws = team.draws;

      if (result.is_draw) {
        draws++;
      } else if (result.winner_team_id === team.id) {
        wins++;
      } else {
        losses++;
      }

      const { error: updateError } = await supabaseAdmin
        .from('teams')
        .update({ wins, losses, draws })
        .eq('id', team.id);

      if (updateError) throw updateError;
    }

    for (const [playerId, stat] of Object.entries(result.player_stats)) {
      const { data: oldPlayer, error: oldError } =
        await supabaseAdmin
          .from('players')
          .select('*')
          .eq('id', playerId)
          .single();

      if (oldError || !oldPlayer) continue;

      const { error: updateError } = await supabaseAdmin
        .from('players')
        .update({
          career_games: oldPlayer.career_games + stat.games,
          career_at_bats: oldPlayer.career_at_bats + stat.AB,
          career_hits: oldPlayer.career_hits + stat.H,
          career_home_runs: oldPlayer.career_home_runs + stat.HR,
          career_wins: oldPlayer.career_wins + stat.wins,
          career_strikeouts:
            oldPlayer.career_strikeouts + stat.strikeouts
        })
        .eq('id', playerId);

      if (updateError) throw updateError;
    }

    results.push({
      home: home.name,
      away: away.name,
      home_score: result.home_score,
      away_score: result.away_score
    });
  }

  return {
    tick: nextTick,
    games: results,
    season_finished: nextTick >= 140
  };
}
