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
}

export interface GameTeam {
  id: string;
  name: string;
  lineup: Batter[];
  pitcher: Pitcher;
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

export function effectivePitching(
  p: Pitcher,
  battersFaced: number
): number {
  const vel = p.stat_velocity ?? p.stat_pitching;
  const brk = p.stat_breaking ?? p.stat_pitching;
  const mnt = p.stat_mental ?? 50;

  // 球威・球速・変化球の総合力で基本投球力を算出
  const basePower = p.stat_pitching * 0.4 + vel * 0.3 + brk * 0.3;

  // スタミナと精神力でスタミナ切れ限界と疲労耐性を決定
  const limit = 18 + p.stat_stamina * 0.18 + mnt * 0.04;
  const fatigue = Math.min(
    1,
    Math.max(0, (battersFaced - limit) / 10)
  );
  const mentalResist = 1 - (mnt / 250);
  return basePower - 30 * fatigue * mentalResist;
}

export function calcProbs(
  b: Batter,
  p: Pitcher,
  battersFaced = 0
): Record<PAResult, number> {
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
    probs = Object.fromEntries(
      Object.entries(probs).map(([key, v]) => [key, v * k])
    ) as typeof probs;
  }

  const out = 1 - Object.values(probs).reduce((a, c) => a + c, 0);
  return { ...probs, OUT: out };
}

export function rollPA(
  b: Batter,
  p: Pitcher,
  battersFaced = 0,
  rng: () => number = Math.random
): PAResult {
  const probs = calcProbs(b, p, battersFaced);
  let r = rng();

  for (const key of [
    'SO', 'BB', 'HR', '3B', '2B', '1B', 'OUT'
  ] as PAResult[]) {
    if ((r -= probs[key]) < 0) return key;
  }
  return 'OUT';
}

function emptyStats(): GamePlayerStats {
  return {
    games: 0,
    AB: 0,
    H: 0,
    HR: 0,
    SO: 0,
    BB: 0,
    wins: 0,
    strikeouts: 0
  };
}

export function simulateGame(
  home: GameTeam,
  away: GameTeam,
  rng: () => number = Math.random
): GameResult {
  const stats: Record<string, GamePlayerStats> = {};

  for (const team of [home, away]) {
    for (const player of team.lineup) {
      stats[player.id] ??= emptyStats();
      stats[player.id].games = 1;
    }
    stats[team.pitcher.id] ??= emptyStats();
    stats[team.pitcher.id].games = 1;
  }

  const homeScore =;
  const awayScore =;
  const log: string[] = [];

  let homeIndex = 0;
  let awayIndex = 0;
  let homePitcherFaced = 0;
  let awayPitcherFaced = 0;

  function halfInning(
    batting: GameTeam,
    defending: GameTeam,
    inning: number,
    top: boolean,
    battingIndex: number
  ): { runs: number; nextIndex: number } {
    let outs = 0;
    let runs = 0;
    let bases = [false, false, false];
    let currentBatterIdx = battingIndex;

    while (outs < 3) {
      const orderNum = (currentBatterIdx % batting.lineup.length) + 1;
      const batter = batting.lineup[currentBatterIdx % batting.lineup.length];
      currentBatterIdx++;

      const pitcher = defending.pitcher;
      const faced = top ? homePitcherFaced : awayPitcherFaced;
      const result = rollPA(batter, pitcher, faced, rng);

      if (top) {
        homePitcherFaced++;
      } else {
        awayPitcherFaced++;
      }

      const s = stats[batter.id];
      const ps = stats[pitcher.id];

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
        if (bases[0] && bases[1] && bases[2]) {
          runScoredThisPlay = 1;
          runs++;
        }
        bases = [
          true,
          bases[0] || bases[1],
          bases[2] || (bases[0] && bases[1])
        ];
      } else {
        s.H++;
        if (result === 'HR') s.HR++;

        const advance =
          result === '1B' ? 1 :
          result === '2B' ? 2 :
          result === '3B' ? 3 : 4;

        if (result === 'HR') {
          runScoredThisPlay = 1 + bases.filter(Boolean).length;
          runs += runScoredThisPlay;
          bases = [false, false, false];
        } else {
          const newBases = [false, false, false];
          for (let i = 2; i >= 0; i--) {
            if (bases[i]) {
              const target = i + advance;
              if (target >= 3) {
                runScoredThisPlay++;
                runs++;
              } else {
                newBases[target] = true;
              }
            }
          }
          newBases[advance - 1] = true;
          bases = newBases;
        }
      }

      log.push(
        `${inning}${top ? '回表' : '回裏'} [${orderNum}番] ${batter.name}: ${result}${runScoredThisPlay > 0 ? ` (+${runScoredThisPlay}点)` : ''}`
      );

      if (!top && inning >= 9 && homeScore[0] + runs > awayScore[0]) {
        break;
      }
    }

    return {
      runs,
      nextIndex: currentBatterIdx % batting.lineup.length
    };
  }

  for (let inning = 1; inning <= 12; inning++) {
    const top = halfInning(away, home, inning, true, awayIndex);
    awayIndex = top.nextIndex;
    awayScore[0] += top.runs;

    if (inning >= 9 && homeScore[0] > awayScore[0]) {
      break;
    }

    const bottom = halfInning(home, away, inning, false, homeIndex);
    homeIndex = bottom.nextIndex;
    homeScore[0] += bottom.runs;

    if (inning >= 9 && homeScore[0] !== awayScore[0]) {
      break;
    }
  }

  const isDraw = homeScore[0] === awayScore[0];
  const winner = isDraw ? null : homeScore[0] > awayScore[0] ? home : away;
  const loser = isDraw ? null : winner?.id === home.id ? away : home;

  if (winner) {
    stats[winner.pitcher.id].wins++;
  }

  log.push(
    `試合終了 ${home.name} ${homeScore[0]} - ${awayScore[0]} ${away.name}`
  );

  return {
    home_score: homeScore[0],
    away_score: awayScore[0],
    summary_log: log,
    player_stats: stats,
    winner_team_id: winner?.id ?? null,
    loser_team_id: loser?.id ?? null,
    is_draw: isDraw
  };
}
