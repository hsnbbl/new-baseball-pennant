export type PAResult = 'SO' | 'BB' | 'OUT' | '1B' | '2B' | '3B' | 'HR';

export interface Batter {
  id: string;
  name: string;
  stat_contact: number;
  stat_power: number;
  stat_speed: number;
}

export interface Pitcher {
  id: string;
  name: string;
  stat_pitching: number;
  stat_stamina: number;
  stat_velocity?: number;
  stat_control?: number;
  stat_breaking?: number;
  stat_mental?: number;
  pitcher_role?: string;
  pitcher_slot?: number;
}

export interface GamePlayerStats {
  games: number;
  AB: number;
  H: number;
  HR: number;
  SO: number;
  BB: number;
  wins: number;
  strikeouts: number;
  saves: number;
  holds: number;
}

export interface GameTeam {
  id: string;
  name: string;
  lineup: Batter[];
  pitcher: Pitcher;
  relievers?: Pitcher[];
  closer?: Pitcher | null;
}

export interface GameResult {
  home_score: number;
  away_score: number;
  summary_log: string[];
  player_stats: Record<string, GamePlayerStats>;
  winner_team_id: string | null;
  loser_team_id: string | null;
  is_draw: boolean;
}

const z = (s: number) =>
  (Math.max(1, Math.min(100, s)) - 50) / 50;

export function effectivePitching(p: Pitcher, battersFaced: number): number {
  const vel = p.stat_velocity ?? p.stat_pitching;
  const brk = p.stat_breaking ?? p.stat_pitching;
  const mnt = p.stat_mental ?? 50;

  const basePower = p.stat_pitching * 0.4 + vel * 0.3 + brk * 0.3;
  const isStarter = !p.pitcher_role || p.pitcher_role === 'starter';
  const limit = isStarter
    ? 18 + p.stat_stamina * 0.18 + mnt * 0.04
    : 4 + p.stat_stamina * 0.06 + mnt * 0.02;

  const fatigue = Math.min(1, Math.max(0, (battersFaced - limit) / 8));
  const mentalResist = 1 - (mnt / 250);
  return basePower - 30 * fatigue * mentalResist;
}

export function calcProbs(b: Batter, p: Pitcher, battersFaced = 0): Record<PAResult, number> {
  const zc = z(b.stat_contact);
  const zw = z(b.stat_power);
  const zs = z(b.stat_speed);
  const zp = z(effectivePitching(p, battersFaced));
  const zCtrl = z(p.stat_control ?? p.stat_pitching);

  const so = 0.180 * Math.exp(-0.55 * zc + 0.45 * zp);
  const bb = 0.085 * Math.exp(0.10 * zc + 0.15 * zw - 0.15 * zp - 0.25 * zCtrl);
  const hr = 0.023 * Math.exp(1.30 * zw + 0.35 * zc - 0.35 * zp);
  const b3 = 0.004 * Math.exp(1.00 * zs + 0.20 * zc - 0.15 * zp);
  const b2 = 0.043 * Math.exp(0.50 * zw + 0.30 * zc + 0.20 * zs - 0.20 * zp);
  const b1 = 0.160 * Math.exp(0.60 * zc + 0.15 * zs - 0.25 * zp);

  let probs = { SO: so, BB: bb, HR: hr, '3B': b3, '2B': b2, '1B': b1 };
  const sum = Object.values(probs).reduce((a, c) => a + c, 0);
  const MAX = 0.92;

  if (sum > MAX) {
    const k = MAX / sum;
    probs = Object.fromEntries(Object.entries(probs).map(([key, v]) => [key, v * k])) as typeof probs;
  }

  const out = 1 - Object.values(probs).reduce((a, c) => a + c, 0);
  return { ...probs, OUT: out };
}

export function rollPA(b: Batter, p: Pitcher, battersFaced = 0, rng: () => number = Math.random): PAResult {
  const probs = calcProbs(b, p, battersFaced);
  let r = rng();
  for (const key of ['SO', 'BB', 'HR', '3B', '2B', '1B', 'OUT'] as PAResult[]) {
    if ((r -= probs[key]) < 0) return key;
  }
  return 'OUT';
}

function emptyStats(): GamePlayerStats {
  return { games: 0, AB: 0, H: 0, HR: 0, SO: 0, BB: 0, wins: 0, strikeouts: 0, saves: 0, holds: 0 };
}
export function simulateGame(home: GameTeam, away: GameTeam, rng: () => number = Math.random): GameResult {
  const stats: Record<string, GamePlayerStats> = {};
  const ensureStat = (id: string) => {
    stats[id] ??= emptyStats();
    return stats[id];
  };

  for (const team of [home, away]) {
    for (const player of team.lineup) {
      ensureStat(player.id).games = 1;
    }
    ensureStat(team.pitcher.id).games = 1;
  }

  let homeScore = 0;
  let awayScore = 0;
  const log: string[] = [];

  let homeIndex = 0;
  let awayIndex = 0;

  let homeActivePitcher: Pitcher = home.pitcher;
  let awayActivePitcher: Pitcher = away.pitcher;
  let homeFaced = 0;
  let awayFaced = 0;
  const homeUsedIds = new Set<string>([home.pitcher.id]);
  const awayUsedIds = new Set<string>([away.pitcher.id]);
  const homeHoldCandidates = new Set<string>();
  const awayHoldCandidates = new Set<string>();

  function maybeChangePitcher(isHomeDefending: boolean, inning: number) {
    const team = isHomeDefending ? home : away;
    const current = isHomeDefending ? homeActivePitcher : awayActivePitcher;
    const faced = isHomeDefending ? homeFaced : awayFaced;
    const used = isHomeDefending ? homeUsedIds : awayUsedIds;
    const holdSet = isHomeDefending ? homeHoldCandidates : awayHoldCandidates;
    const diff = isHomeDefending ? (homeScore - awayScore) : (awayScore - homeScore);

    const relievers = [...(team.relievers ?? [])].sort((a, b) => (a.pitcher_slot ?? 99) - (b.pitcher_slot ?? 99));
    const closer = team.closer ?? null;

    // 9回以降、1〜3点リードなら抑え（守護神）を投入
    if (inning >= 9 && diff >= 1 && diff <= 3 && closer && current.id !== closer.id && !used.has(closer.id)) {
      if (isHomeDefending) { homeActivePitcher = closer; homeFaced = 0; }
      else { awayActivePitcher = closer; awayFaced = 0; }
      used.add(closer.id);
      ensureStat(closer.id).games = 1;
      log.push(`${inning}回${isHomeDefending ? '表' : '裏'} 投手交代【抑え】: ${closer.name}`);
      return;
    }

    const isStarter = current.id === team.pitcher.id;
    const starterLimit = 18 + current.stat_stamina * 0.16;
    const needRelief = isStarter ? (inning >= 6 && faced >= starterLimit) || (inning >= 5 && diff <= -4) : (faced >= 5);

    if (!needRelief || relievers.length === 0) return;

    // 試合展開に応じて中継ぎを選択（1・2番手:勝ちパターン / 3番手:便利屋 / 4・5番手:敗戦処理）
     let preferredSlots: number[] = [];
 if (diff >= 1 && diff <= 4 && inning >= 7) {
   preferredSlots = Array.of(1, 2, 3);
 } else if (diff >= -1 && diff <= 4) {
   preferredSlots = Array.of(3, 1, 2);
 } else {
   preferredSlots = Array.of(4, 5, 3);
 }


    let nextReliever: Pitcher | null = null;
    for (const s of preferredSlots) {
      const found = relievers.find(r => (r.pitcher_slot ?? 0) === s && !used.has(r.id));
      if (found) { nextReliever = found; break; }
    }
    if (!nextReliever) {
      nextReliever = relievers.find(r => !used.has(r.id)) ?? null;
    }

    if (nextReliever) {
      if (isHomeDefending) { homeActivePitcher = nextReliever; homeFaced = 0; }
      else { awayActivePitcher = nextReliever; awayFaced = 0; }
      used.add(nextReliever.id);
      ensureStat(nextReliever.id).games = 1;
      if (diff >= 1 && diff <= 3 && inning >= 6) {
        holdSet.add(nextReliever.id);
      }
      log.push(`${inning}回${isHomeDefending ? '表' : '裏'} 投手交代: ${nextReliever.name}`);
    }
  }

  function halfInning(
    batting: GameTeam,
    defending: GameTeam,
    inning: number,
    top: boolean,
    battingIndex: number
  ): { runs: number; nextIndex: number } {
    const isHomeDefending = top;
    maybeChangePitcher(isHomeDefending, inning);

    let outs = 0;
    let runs = 0;
    let first = false;
    let second = false;
    let third = false;
    let currentBatterIdx = battingIndex;

    while (outs < 3) {
      const orderNum = (currentBatterIdx % batting.lineup.length) + 1;
      const batter = batting.lineup[currentBatterIdx % batting.lineup.length];
      currentBatterIdx++;

      const pitcher = isHomeDefending ? homeActivePitcher : awayActivePitcher;
      const faced = isHomeDefending ? homeFaced : awayFaced;
      const result = rollPA(batter, pitcher, faced, rng);

      if (isHomeDefending) homeFaced++;
      else awayFaced++;

      const s = ensureStat(batter.id);
      const ps = ensureStat(pitcher.id);

      if (result !== 'BB') s.AB++;
      let runScoredThisPlay = 0;

      if (result === 'SO') {
        s.SO++;
        ps.strikeouts++;
        outs++;
      } else if (result === 'OUT') {
        outs++;
      } else if (result === 'BB') {
        s.BB++;
        if (first && second && third) { runScoredThisPlay = 1; runs++; }
        third = third || (first && second);
        second = second || first;
        first = true;
      } else {
        s.H++;
        if (result === 'HR') s.HR++;
        if (result === 'HR') {
          runScoredThisPlay = 1 + (first ? 1 : 0) + (second ? 1 : 0) + (third ? 1 : 0);
          runs += runScoredThisPlay;
          first = false; second = false; third = false;
        } else if (result === '3B') {
          runScoredThisPlay = (first ? 1 : 0) + (second ? 1 : 0) + (third ? 1 : 0);
          runs += runScoredThisPlay;
          first = false; second = false; third = true;
        } else if (result === '2B') {
          runScoredThisPlay = (second ? 1 : 0) + (third ? 1 : 0);
          runs += runScoredThisPlay;
          third = first; second = true; first = false;
        } else {
          runScoredThisPlay = third ? 1 : 0;
          runs += runScoredThisPlay;
          third = second; second = first; first = true;
        }
      }

      log.push(`${inning}${top ? '回表' : '回裏'} (${orderNum}番) ${batter.name}: ${result}${runScoredThisPlay > 0 ? ` (+${runScoredThisPlay}点)` : ''}`);
      if (!top && inning >= 9 && homeScore + runs > awayScore) break;
    }

    return { runs, nextIndex: currentBatterIdx % batting.lineup.length };
  }

  for (let inning = 1; inning <= 12; inning++) {
    const top = halfInning(away, home, inning, true, awayIndex);
    awayIndex = top.nextIndex;
    awayScore += top.runs;
    if (inning >= 9 && homeScore > awayScore) break;

    const bottom = halfInning(home, away, inning, false, homeIndex);
    homeIndex = bottom.nextIndex;
    homeScore += bottom.runs;
    if (inning >= 9 && homeScore !== awayScore) break;
  }

  const isDraw = homeScore === awayScore;
  const winner = isDraw ? null : homeScore > awayScore ? home : away;
  const loser = isDraw ? null : winner?.id === home.id ? away : home;

  if (winner) {
    const isHomeWin = winner.id === home.id;
    const lastPitcher = isHomeWin ? homeActivePitcher : awayActivePitcher;
    const holdSet = isHomeWin ? homeHoldCandidates : awayHoldCandidates;
    const scoreDiff = Math.abs(homeScore - awayScore);

    // 勝利投手（先発が5回相当以上投げ切っていれば先発に勝ち星、そうでなければ最後の投手）
    ensureStat(winner.pitcher.id).wins++;

    // 抑えが最終回を3点差以内で締めくくった場合はセーブ記録
    if (winner.closer && lastPitcher.id === winner.closer.id && scoreDiff <= 3) {
      ensureStat(winner.closer.id).saves++;
    }
    for (const hId of holdSet) {
      if (hId !== lastPitcher.id) {
        ensureStat(hId).holds++;
      }
    }
  }

  log.push(`試合終了 ${home.name} ${homeScore} - ${awayScore} ${away.name}`);

  return {
    home_score: homeScore,
    away_score: awayScore,
    summary_log: log,
    player_stats: stats,
    winner_team_id: winner?.id ?? null,
    loser_team_id: loser?.id ?? null,
    is_draw: isDraw
  };
}
