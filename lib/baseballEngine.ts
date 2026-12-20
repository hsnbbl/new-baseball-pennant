export type PAResult = 'SO' | 'BB' | 'HBP' | 'OUT' | 'SAC' | 'ERR' | '1B' | '2B' | '3B' | 'HR';

export interface Batter {
  id: string;
  name: string;
  stat_contact: number;
  stat_power: number;
  stat_speed: number;
  stat_fielding?: number;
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
  doubles: number;
  triples: number;
  HR: number;
  RBI: number;
  SO: number;
  BB: number;
  wins: number;
  losses: number;
  innings_outs: number;
  strikeouts: number;
  hits_allowed: number;
  walks_allowed: number;
  earned_runs: number;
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

export interface BoxScore {
  awayInnings: number[];
  homeInnings: number[];
  awayHits: number;
  homeHits: number;
  awayErrors: number;
  homeErrors: number;
  isWalkOff: boolean;
}

export interface GameResult {
  home_score: number;
  away_score: number;
  summary_log: string[];
  box_score: BoxScore;
  player_stats: Record<string, GamePlayerStats>;
  winner_team_id: string | null;
  loser_team_id: string | null;
  is_draw: boolean;
}

const z = (s: number) => (Math.max(1, Math.min(100, s)) - 50) / 50;

export function effectivePitching(p: Pitcher, battersFaced: number): number {
  const vel = p.stat_velocity ?? p.stat_pitching;
  const brk = p.stat_breaking ?? p.stat_pitching;
  const mnt = p.stat_mental ?? 50;
  const basePower = p.stat_pitching * 0.4 + vel * 0.3 + brk * 0.3;
  const isStarter = !p.pitcher_role || p.pitcher_role === 'starter';
  const limit = isStarter ? 18 + p.stat_stamina * 0.18 + mnt * 0.04 : 4 + p.stat_stamina * 0.06 + mnt * 0.02;
  const fatigue = Math.min(1, Math.max(0, (battersFaced - limit) / 8));
  return basePower - 30 * fatigue * (1 - mnt / 250);
}

export function calcProbs(b: Batter, p: Pitcher, battersFaced = 0, hasRunner: boolean = false): Record<PAResult, number> {
  const zc = z(b.stat_contact);
  const zw = z(b.stat_power);
  const zs = z(b.stat_speed);
  const zp = z(effectivePitching(p, battersFaced));
  const zCtrl = z(p.stat_control ?? p.stat_pitching);

  const so = 0.175 * Math.exp(-0.55 * zc + 0.45 * zp);
  const bb = 0.080 * Math.exp(0.10 * zc + 0.15 * zw - 0.15 * zp - 0.25 * zCtrl);
  const hbp = 0.010 * Math.exp(-0.30 * zCtrl);
  const hr = 0.023 * Math.exp(1.30 * zw + 0.35 * zc - 0.35 * zp);
  const b3 = 0.004 * Math.exp(1.00 * zs + 0.20 * zc - 0.15 * zp);
  const b2 = 0.043 * Math.exp(0.50 * zw + 0.30 * zc + 0.20 * zs - 0.20 * zp);
  const b1 = 0.155 * Math.exp(0.60 * zc + 0.15 * zs - 0.25 * zp);
  const sac = hasRunner ? 0.025 * Math.exp(0.25 * zc - 0.30 * zw) : 0;
  const err = 0.015 * Math.exp(0.20 * zs);

  let probs = { SO: so, BB: bb, HBP: hbp, HR: hr, '3B': b3, '2B': b2, '1B': b1, SAC: sac, ERR: err };
  const sum = Object.values(probs).reduce((a, c) => a + c, 0);
  if (sum > 0.92) {
    const k = 0.92 / sum;
    probs = Object.fromEntries(Object.entries(probs).map(([key, v]) => [key, v * k])) as typeof probs;
  }
  const out = 1 - Object.values(probs).reduce((a, c) => a + c, 0);
  return { ...probs, OUT: out };
}

function rollPA(b: Batter, p: Pitcher, battersFaced: number, hasRunner: boolean, rng: () => number): PAResult {
  const probs = calcProbs(b, p, battersFaced, hasRunner);
  let r = rng();
  for (const key of ['SO', 'BB', 'HBP', 'HR', '3B', '2B', '1B', 'SAC', 'ERR', 'OUT'] as PAResult[]) {
    if ((r -= probs[key]) < 0) return key;
  }
  return 'OUT';
}

function emptyStats(): GamePlayerStats {
  return {
    games: 0, AB: 0, H: 0, doubles: 0, triples: 0, HR: 0, RBI: 0, SO: 0, BB: 0,
    wins: 0, losses: 0, innings_outs: 0, strikeouts: 0, hits_allowed: 0, walks_allowed: 0, earned_runs: 0, saves: 0, holds: 0
  };
}

const PITCH_TYPES = Array.of('ストレート', 'スライダー', 'フォーク', 'カーブ', 'チェンジアップ', 'カットボール', 'ツーシーム');
const INFIELD_DIRS = Array.of('ピッチャー', 'キャッチャー', 'ファースト', 'セカンド', 'サード', 'ショート');
const OUTFIELD_DIRS = Array.of('レフト', 'センター', 'ライト');
const ALL_DIRS = Array.of('ピッチャー', 'ファースト', 'セカンド', 'サード', 'ショート', 'レフト', 'センター', 'ライト');
const pick = (arr: string[], rng: () => number) => arr[Math.floor(rng() * arr.length)];
export function simulateGame(home: GameTeam, away: GameTeam, rng: () => number = Math.random): GameResult {
  const stats: Record<string, GamePlayerStats> = {};
  const ensureStat = (id: string) => {
    stats[id] ??= emptyStats();
    return stats[id];
  };

  for (const team of [home, away]) {
    for (const player of team.lineup) ensureStat(player.id).games = 1;
    ensureStat(team.pitcher.id).games = 1;
  }

  let homeScore = 0;
  let awayScore = 0;
  let homeHits = 0;
  let awayHits = 0;
  let homeErrors = 0;
  let awayErrors = 0;
  let isWalkOff = false;
  const homeInnings: number[] = [];
  const awayInnings: number[] = [];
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

  function getScoreTag(isHomeBatting: boolean, oldHome: number, oldAway: number, newHome: number, newAway: number): string {
    if (oldHome === 0 && oldAway === 0 && (newHome > 0 || newAway > 0)) return ' 【先制！】';
    if (newHome === newAway) return ' 【同点！】';
    if (isHomeBatting && oldHome <= oldAway && newHome > newAway) return ' 【勝ち越し！】';
    if (!isHomeBatting && oldAway <= oldHome && newAway > newHome) return ' 【勝ち越し！】';
    return '';
  }

  function maybeChangePitcher(isHomeDefending: boolean, inning: number) {
    const team = isHomeDefending ? home : away;
    const current = isHomeDefending ? homeActivePitcher : awayActivePitcher;
    const faced = isHomeDefending ? homeFaced : awayFaced;
    const used = isHomeDefending ? homeUsedIds : awayUsedIds;
    const holdSet = isHomeDefending ? homeHoldCandidates : awayHoldCandidates;
    const diff = isHomeDefending ? (homeScore - awayScore) : (awayScore - homeScore);

    const relievers = [...(team.relievers ?? [])].sort((a, b) => (a.pitcher_slot ?? 99) - (b.pitcher_slot ?? 99));
    const closer = team.closer ?? null;

    if (inning >= 9 && diff >= 1 && diff <= 3 && closer && current.id !== closer.id && !used.has(closer.id)) {
      if (isHomeDefending) { homeActivePitcher = closer; homeFaced = 0; }
      else { awayActivePitcher = closer; awayFaced = 0; }
      used.add(closer.id);
      ensureStat(closer.id).games = 1;
      log.push(`【投手交代】${team.name}：${current.name} → ${closer.name}`);
      return;
    }

    const isStarter = current.id === team.pitcher.id;
    const starterLimit = 18 + current.stat_stamina * 0.16;
    const needRelief = isStarter ? (inning >= 6 && faced >= starterLimit) || (inning >= 5 && diff <= -4) : (faced >= 5);
    if (!needRelief || relievers.length === 0) return;

    let preferredSlots: number[] = [];
    if (diff >= 1 && diff <= 4 && inning >= 7) preferredSlots = Array.of(1, 2, 3);
    else if (diff >= -1 && diff <= 4) preferredSlots = Array.of(3, 1, 2);
    else preferredSlots = Array.of(4, 5, 3);

    let nextReliever: Pitcher | null = null;
    for (const s of preferredSlots) {
      const found = relievers.find(r => (r.pitcher_slot ?? 0) === s && !used.has(r.id));
      if (found) { nextReliever = found; break; }
    }
    if (!nextReliever) nextReliever = relievers.find(r => !used.has(r.id)) ?? null;

    if (nextReliever) {
      if (isHomeDefending) { homeActivePitcher = nextReliever; homeFaced = 0; }
      else { awayActivePitcher = nextReliever; awayFaced = 0; }
      used.add(nextReliever.id);
      ensureStat(nextReliever.id).games = 1;
      if (diff >= 1 && diff <= 3 && inning >= 6) holdSet.add(nextReliever.id);
      log.push(`【投手交代】${team.name}：${current.name} → ${nextReliever.name}`);
    }
  }
  function halfInning(batting: GameTeam, defending: GameTeam, inning: number, top: boolean, battingIndex: number): { runs: number; nextIndex: number } {
    const isHomeDefending = top;
    log.push(`━━ ${inning}回${top ? '表' : '裏'}（${batting.name}の攻撃） ━━`);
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
      const hasRunner = first || second || third;
      const result = rollPA(batter, pitcher, faced, hasRunner, rng);

      if (isHomeDefending) homeFaced++;
      else awayFaced++;

      log.push(`■ ${orderNum}番 ${batter.name}（投手：${pitcher.name}）`);

      let balls = 0;
      let strikes = 0;
      const targetBalls = result === 'BB' ? 3 : Math.floor(rng() * 3);
      const targetStrikes = result === 'SO' ? 2 : Math.floor(rng() * 2);

      while (balls < targetBalls || strikes < targetStrikes) {
        const pType = pick(PITCH_TYPES, rng);
        if ((first || second || third) && rng() < 0.015) {
          let wpScore = 0;
          if (third) { wpScore = 1; third = false; }
          if (second) { third = true; second = false; }
          if (first) { second = true; first = false; }
          balls++;
          if (wpScore > 0) {
            const oldH = homeScore;
            const oldA = awayScore;
            if (top) awayScore += wpScore; else homeScore += wpScore;
            runs += wpScore;
            ensureStat(pitcher.id).earned_runs += wpScore;
            const tag = getScoreTag(!top, oldH, oldA, homeScore, awayScore);
            log.push(`  ${balls + strikes}球目：${pType} → 暴投！三塁ランナー生還！${tag}`);
            if (!top && inning >= 9 && homeScore > awayScore) { isWalkOff = true; break; }
          } else {
            log.push(`  ${balls + strikes}球目：${pType} → 暴投！ランナー進塁（${balls}-${strikes}）`);
          }
          if (balls >= 4) break;
          continue;
        }

        if (balls < targetBalls && (strikes >= targetStrikes || rng() < 0.5)) {
          balls++;
          log.push(`  ${balls + strikes}球目：${pType} → ボール（${balls}-${strikes}）`);
        } else if (strikes < targetStrikes) {
          strikes++;
          log.push(`  ${balls + strikes}球目：${pType} → ${rng() < 0.5 ? '見逃しストライク' : '空振りストライク'}（${balls}-${strikes}）`);
        } else {
          log.push(`  ${balls + strikes + 1}球目：${pType} → ファウル（${balls}-${strikes}）`);
        }
      }

      if (isWalkOff) break;

      const s = ensureStat(batter.id);
      const ps = ensureStat(pitcher.id);
      if (result !== 'BB' && result !== 'HBP' && result !== 'SAC') s.AB++;

      const finalPitch = pick(PITCH_TYPES, rng);
      const pitchNum = balls + strikes + 1;
      let runScoredThisPlay = 0;
      let playDesc = '';

      if (result === 'SO') {
        s.SO++;
        ps.strikeouts++;
        ps.innings_outs++;
        outs++;
        playDesc = `${finalPitch} → ${rng() < 0.5 ? '空振り三振' : '見逃し三振'}（${outs}アウト）`;
      } else if (result === 'BB') {
        s.BB++;
        ps.walks_allowed++;
        if (first && second && third) { runScoredThisPlay = 1; runs++; }
        third = third || (first && second);
        second = second || first;
        first = true;
        playDesc = `${finalPitch} → ボール、四球で出塁${runScoredThisPlay > 0 ? '（押し出し！）' : ''}`;
      } else if (result === 'HBP') {
        s.BB++;
        ps.walks_allowed++;
        if (first && second && third) { runScoredThisPlay = 1; runs++; }
        third = third || (first && second);
        second = second || first;
        first = true;
        playDesc = `${finalPitch} → 死球！一塁へ出塁${runScoredThisPlay > 0 ? '（押し出し！）' : ''}`;
      } else if (result === 'SAC') {
        outs++;
        ps.innings_outs++;
        if (outs < 3) {
          if (third) { runScoredThisPlay = 1; runs++; third = false; }
          if (second) { third = true; second = false; }
          if (first) { second = true; first = false; }
          const dir = pick(INFIELD_DIRS, rng);
          playDesc = `${finalPitch}を打ち、${dir}への犠打成功（${outs}アウト）`;
        } else {
          playDesc = `${finalPitch}を打ち、キャッチャーファウルフライ（3アウト）`;
        }
      } else if (result === 'ERR') {
        if (isHomeDefending) homeErrors++; else awayErrors++;
        if (third) { runScoredThisPlay = 1; runs++; third = false; }
        if (second) { third = true; second = false; }
        if (first) { second = true; }
        first = true;
        const dir = pick(INFIELD_DIRS, rng);
        playDesc = `${finalPitch}を打ち、${dir}の悪送球エラーで出塁！`;
      } else if (result === 'OUT') {
        outs++;
        ps.innings_outs++;
        if (outs < 3 && third && rng() < 0.35) {
          runScoredThisPlay = 1;
          runs++;
          third = false;
          const dir = pick(OUTFIELD_DIRS, rng);
          playDesc = `${finalPitch}を打ち、${dir}への犠牲フライ！（${outs}アウト）`;
        } else {
          const dir = pick(ALL_DIRS, rng);
          const isOutfield = OUTFIELD_DIRS.includes(dir);
          playDesc = `${finalPitch}を打ち、${dir}${isOutfield ? 'フライ' : 'ゴロ'}（${outs}アウト）`;
        }
      } else {
        s.H++;
        ps.hits_allowed++;
        if (top) awayHits++; else homeHits++;
        if (result === 'HR') {
          s.HR++;
          runScoredThisPlay = 1 + (first ? 1 : 0) + (second ? 1 : 0) + (third ? 1 : 0);
          runs += runScoredThisPlay;
          first = false; second = false; third = false;
          const dir = pick(OUTFIELD_DIRS, rng);
          playDesc = `${finalPitch}を打ち、${dir}スタンドへの${runScoredThisPlay === 4 ? '満塁' : runScoredThisPlay > 1 ? `${runScoredThisPlay}ラン` : 'ソロ'}ホームラン！`;
        } else if (result === '3B') {
          s.triples++;
          runScoredThisPlay = (first ? 1 : 0) + (second ? 1 : 0) + (third ? 1 : 0);
          runs += runScoredThisPlay;
          first = false; second = false; third = true;
          const dir = pick(Array.of('右中間', '左中間', 'ライト線'), rng);
          playDesc = `${finalPitch}を打ち、${dir}へのスリーベースヒット！`;
        } else if (result === '2B') {
          s.doubles++;
          runScoredThisPlay = (second ? 1 : 0) + (third ? 1 : 0);
          runs += runScoredThisPlay;
          third = first; second = true; first = false;
          const dir = pick(Array.of('レフト線', 'ライト線', '左中間', '右中間'), rng);
          playDesc = `${finalPitch}を打ち、${dir}へのツーベースヒット！`;
        } else {
          runScoredThisPlay = third ? 1 : 0;
          runs += runScoredThisPlay;
          third = second; second = first; first = true;
          const dir = pick(ALL_DIRS, rng);
          playDesc = `${finalPitch}を打ち、${dir}へのヒット！`;
        }
      }

      let scoreTag = '';
      if (runScoredThisPlay > 0) {
        if (result !== 'ERR') s.RBI += runScoredThisPlay;
        if (result !== 'ERR') ps.earned_runs += runScoredThisPlay;
        const oldH = homeScore;
        const oldA = awayScore;
        if (top) awayScore += runScoredThisPlay;
        else homeScore += runScoredThisPlay;
        scoreTag = getScoreTag(!top, oldH, oldA, homeScore, awayScore);
      }

      log.push(`  ${pitchNum}球目：${playDesc}${runScoredThisPlay > 0 ? `（+${runScoredThisPlay}点）` : ''}${scoreTag}`);

      if (!top && inning >= 9 && homeScore > awayScore) {
        isWalkOff = true;
        break;
      }
    }

    return { runs, nextIndex: currentBatterIdx % batting.lineup.length };
  }

  for (let inning = 1; inning <= 12; inning++) {
    const top = halfInning(away, home, inning, true, awayIndex);
    awayIndex = top.nextIndex;
    awayInnings.push(top.runs);

    if (inning >= 9 && homeScore > awayScore) {
      homeInnings.push(-1);
      break;
    }

    const bottom = halfInning(home, away, inning, false, homeIndex);
    homeIndex = bottom.nextIndex;
    homeInnings.push(bottom.runs);

    if (inning >= 9 && homeScore !== awayScore) break;
  }

  const isDraw = homeScore === awayScore;
  const winner = isDraw ? null : homeScore > awayScore ? home : away;
  const loser = isDraw ? null : winner?.id === home.id ? away : home;

  if (winner && loser) {
    const isHomeWin = winner.id === home.id;
    const lastPitcher = isHomeWin ? homeActivePitcher : awayActivePitcher;
    const holdSet = isHomeWin ? homeHoldCandidates : awayHoldCandidates;
    const scoreDiff = Math.abs(homeScore - awayScore);

    ensureStat(winner.pitcher.id).wins++;
    ensureStat(loser.pitcher.id).losses++;

    if (winner.closer && lastPitcher.id === winner.closer.id && scoreDiff <= 3) {
      ensureStat(winner.closer.id).saves++;
    }
    for (const hId of holdSet) {
      if (hId !== lastPitcher.id) ensureStat(hId).holds++;
    }
  }

  if (isWalkOff) {
    log.push(`★ 劇的サヨナラ勝ち！ ${home.name} ${homeScore} - ${awayScore} ${away.name}`);
  } else {
    log.push(`試合終了 ${home.name} ${homeScore} - ${awayScore} ${away.name}`);
  }

  return {
    home_score: homeScore,
    away_score: awayScore,
    summary_log: log,
    box_score: { awayInnings, homeInnings, awayHits, homeHits, awayErrors, homeErrors, isWalkOff },
    player_stats: stats,
    winner_team_id: winner?.id ?? null,
    loser_team_id: loser?.id ?? null,
    is_draw: isDraw
  };
}
