import { supabaseAdmin } from './supabaseAdmin';
import { simulateGame } from './baseballEngine';
import { processOffseason } from './offseason';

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
  if (!season) return { message: '進行中のシーズンがありません。' };

  if (season.current_tick >= 140) {
    await processOffseason(season.id);
    return { message: 'オフシーズン処理が完了し、新シーズンが開幕しました！' };
  }

  const nextTick = season.current_tick + 1;

  const { error: tickError } = await supabaseAdmin
    .from('seasons')
    .update({ current_tick: nextTick, status: nextTick >= 140 ? 'finished' : 'active' })
    .eq('id', season.id);

  if (tickError) throw tickError;

  const { data: teams, error: teamError } =
    await supabaseAdmin.from('teams').select('*').order('created_at', { ascending: true });

  if (teamError) throw teamError;
  if (!teams || teams.length < 2) return { message: 'チーム数が不足しています。' };

  const n = teams.length;
  const fixed = teams[0];
  const rotating = teams.slice(1);
  const shift = (nextTick - 1) % rotating.length;
  const rotated = [...rotating.slice(shift), ...rotating.slice(0, shift)];
  const ordered = [fixed, ...rotated];

  const pairs = [];
  for (let i = 0; i < Math.floor(n / 2); i++) {
    const t1 = ordered[i];
    const t2 = ordered[n - 1 - i];
    if (nextTick % 2 === 1) pairs.push([t1, t2]);
    else pairs.push([t2, t1]);
  }

  const results = [];

  for (const [home, away] of pairs) {
    const { data: players, error: playerError } =
      await supabaseAdmin
        .from('players')
        .select('*')
        .in('team_id', [home.id, away.id])
        .eq('status', 'active')
        .order('created_at', { ascending: true });

    if (playerError) throw playerError;

    const homePlayers = players?.filter(p => p.team_id === home.id) ?? [];
    const awayPlayers = players?.filter(p => p.team_id === away.id) ?? [];

    const buildPitchingStaff = (teamPlayers: any[]) => {
      const pitchers = teamPlayers.filter(p => p.position === 'P' || p.position === '投手');
      const starters = pitchers
        .filter(p => (p.pitcher_role ?? 'starter') === 'starter')
        .sort((a, b) => (a.pitcher_slot ?? 99) - (b.pitcher_slot ?? 99));
      const relievers = pitchers
        .filter(p => p.pitcher_role === 'reliever')
        .sort((a, b) => (a.pitcher_slot ?? 99) - (b.pitcher_slot ?? 99));
      const closer = pitchers.find(p => p.pitcher_role === 'closer') ?? null;

      const rotationPool = starters.length > 0 ? starters : pitchers;
      const starter = rotationPool[(nextTick - 1) % rotationPool.length] ?? null;

      return { starter, relievers, closer };
    };

    const homeStaff = buildPitchingStaff(homePlayers);
    const awayStaff = buildPitchingStaff(awayPlayers);

    if (!homeStaff.starter || !awayStaff.starter) {
      throw new Error(`${home.name} または ${away.name} に投手がいません。`);
    }

    const selectLineup = (team: any, teamPlayers: any[]) => {
      const fielders = teamPlayers.filter(p => p.position !== 'P' && p.position !== '投手');
      if (team.manager_user_id) {
        return fielders.sort((a, b) => (a.batting_order ?? 99) - (b.batting_order ?? 99)).slice(0, 9);
      }
      const sorted = [...fielders].sort((a, b) => {
        if (a.is_ai !== b.is_ai) return a.is_ai ? 1 : -1;
        return (a.batting_order ?? 99) - (b.batting_order ?? 99);
      });
      return sorted.slice(0, 9);
    };

    const homeBatters = selectLineup(home, homePlayers);
    const awayBatters = selectLineup(away, awayPlayers);

    const result = simulateGame(
      { id: home.id, name: home.name, lineup: homeBatters, pitcher: homeStaff.starter, relievers: homeStaff.relievers, closer: homeStaff.closer },
      { id: away.id, name: away.name, lineup: awayBatters, pitcher: awayStaff.starter, relievers: awayStaff.relievers, closer: awayStaff.closer }
    );

    const { error: gameError } = await supabaseAdmin.from('games').insert({
      season_id: season.id,
      tick_number: nextTick,
      home_team_id: home.id,
      away_team_id: away.id,
      home_score: result.home_score,
      away_score: result.away_score,
      summary_log: result.summary_log,
      box_score: result.box_score
    });
    if (gameError) throw gameError;

    for (const team of [home, away]) {
      let wins = team.wins;
      let losses = team.losses;
      let draws = team.draws;
      if (result.is_draw) draws++;
      else if (result.winner_team_id === team.id) wins++;
      else losses++;

      const { error: updateError } = await supabaseAdmin
        .from('teams')
        .update({ wins, losses, draws })
        .eq('id', team.id);
      if (updateError) throw updateError;
    }

        for (const [playerId, stat] of Object.entries(result.player_stats)) {
      const { data: oldPlayer, error: oldError } =
        await supabaseAdmin.from('players').select('*').eq('id', playerId).single();
      if (oldError || !oldPlayer) continue;

      const tName = teams.find(t => t.id === oldPlayer.team_id)?.name ?? '';
      const yr = oldPlayer.age_seasons ?? 1;

      await supabaseAdmin.from('players').update({
        career_games: (oldPlayer.career_games ?? 0) + stat.games,
        career_at_bats: (oldPlayer.career_at_bats ?? 0) + stat.AB,
        career_hits: (oldPlayer.career_hits ?? 0) + stat.H,
        career_doubles: (oldPlayer.career_doubles ?? 0) + stat.doubles,
        career_triples: (oldPlayer.career_triples ?? 0) + stat.triples,
        career_home_runs: (oldPlayer.career_home_runs ?? 0) + stat.HR,
        career_rbi: (oldPlayer.career_rbi ?? 0) + stat.RBI,
        career_walks: (oldPlayer.career_walks ?? 0) + stat.BB,
        career_strikeouts_batting: (oldPlayer.career_strikeouts_batting ?? 0) + stat.SO,
        career_wins: (oldPlayer.career_wins ?? 0) + stat.wins,
        career_losses: (oldPlayer.career_losses ?? 0) + stat.losses,
        career_innings_outs: (oldPlayer.career_innings_outs ?? 0) + stat.innings_outs,
        career_strikeouts: (oldPlayer.career_strikeouts ?? 0) + stat.strikeouts,
        career_hits_allowed: (oldPlayer.career_hits_allowed ?? 0) + stat.hits_allowed,
        career_walks_allowed: (oldPlayer.career_walks_allowed ?? 0) + stat.walks_allowed,
        career_earned_runs: (oldPlayer.career_earned_runs ?? 0) + stat.earned_runs,
        career_saves: (oldPlayer.career_saves ?? 0) + stat.saves,
        career_holds: (oldPlayer.career_holds ?? 0) + stat.holds
      }).eq('id', playerId);

      // 年度別成績テーブルにも同じ数字を加算
      const { data: oldSeason } = await supabaseAdmin
        .from('player_season_stats')
        .select('*')
        .eq('player_id', playerId)
        .eq('season_year', yr)
        .maybeSingle();

      await supabaseAdmin.from('player_season_stats').upsert({
        player_id: playerId,
        season_year: yr,
        real_age: oldPlayer.real_age ?? 18,
        team_name: tName,
        games: (oldSeason?.games ?? 0) + stat.games,
        at_bats: (oldSeason?.at_bats ?? 0) + stat.AB,
        hits: (oldSeason?.hits ?? 0) + stat.H,
        doubles: (oldSeason?.doubles ?? 0) + stat.doubles,
        triples: (oldSeason?.triples ?? 0) + stat.triples,
        home_runs: (oldSeason?.home_runs ?? 0) + stat.HR,
        rbi: (oldSeason?.rbi ?? 0) + stat.RBI,
        walks: (oldSeason?.walks ?? 0) + stat.BB,
        strikeouts_batting: (oldSeason?.strikeouts_batting ?? 0) + stat.SO,
        wins: (oldSeason?.wins ?? 0) + stat.wins,
        losses: (oldSeason?.losses ?? 0) + stat.losses,
        innings_outs: (oldSeason?.innings_outs ?? 0) + stat.innings_outs,
        strikeouts: (oldSeason?.strikeouts ?? 0) + stat.strikeouts,
        hits_allowed: (oldSeason?.hits_allowed ?? 0) + stat.hits_allowed,
        walks_allowed: (oldSeason?.walks_allowed ?? 0) + stat.walks_allowed,
        earned_runs: (oldSeason?.earned_runs ?? 0) + stat.earned_runs,
        saves: (oldSeason?.saves ?? 0) + stat.saves,
        holds: (oldSeason?.holds ?? 0) + stat.holds
      }, { onConflict: 'player_id,season_year' });
    }


    results.push({ home: home.name, away: away.name, home_score: result.home_score, away_score: result.away_score });
  }

  if (nextTick >= 140) {
    await processOffseason(season.id);
    return { tick: nextTick, games: results, season_finished: true, message: '第140節が終了し、新シーズンが開幕しました！' };
  }

  return { tick: nextTick, games: results, season_finished: false };
}
