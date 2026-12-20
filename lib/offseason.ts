import { supabaseAdmin } from './supabaseAdmin';

const randInt = (min: number, max: number) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

const FIELDER_KEYS = ['stat_contact', 'stat_power', 'stat_speed', 'stat_arm', 'stat_fielding', 'stat_catching'] as const;
const PITCHER_KEYS = ['stat_velocity', 'stat_control', 'stat_stamina', 'stat_breaking', 'stat_pitching', 'stat_mental'] as const;

// 年齢と成長型から能力変動幅を決定
function getGrowthDelta(age: number, growthType: string): number {
  if (growthType === '早熟') {
    if (age <= 21) return randInt(2, 4);
    if (age <= 25) return randInt(0, 2);
    return randInt(-4, -1);
  }
  if (growthType === '晩成') {
    if (age <= 23) return randInt(0, 1);
    if (age <= 30) return randInt(2, 4);
    if (age <= 33) return randInt(0, 1);
    return randInt(-3, -1);
  }
  if (growthType === '超晩成') {
    if (age <= 26) return randInt(0, 1);
    if (age <= 34) return randInt(2, 4);
    if (age <= 36) return randInt(0, 1);
    return randInt(-3, -1);
  }
  // 普通
  if (age <= 19) return randInt(1, 2);
  if (age <= 25) return randInt(2, 4);
  if (age <= 29) return randInt(0, 1);
  return randInt(-3, -1);
}

export async function processOffseason(finishedSeasonId: string) {
  // 1. 終了したシーズンをfinishedに確定
  await supabaseAdmin
    .from('seasons')
    .update({ status: 'finished', ended_at: new Date().toISOString() })
    .eq('id', finishedSeasonId);

  // 2. 全現役選手を取得して加齢・成長・衰え・AI引退処理
  const { data: players } = await supabaseAdmin
    .from('players')
    .select('*')
    .eq('status', 'active');

  const { data: teams } = await supabaseAdmin
    .from('teams')
    .select('*');

  const teamMap = new Map((teams ?? []).map(t => [t.id, t]));

  for (const p of players ?? []) {
    const nextAge = (p.real_age ?? 18) + 1;
    const gType = p.growth_type ?? '普通';
    const isPitcher = p.position === 'P' || p.position === '投手';
    const targetKeys = isPitcher ? PITCHER_KEYS : FIELDER_KEYS;

    // AI選手の引退判定（30歳以上から年齢に応じて引退確率上昇、38歳で必ず引退）
    if (p.is_ai && nextAge >= 30) {
      const retireChance = nextAge >= 38 ? 1.0 : (nextAge - 29) * 0.12;
      if (Math.random() < retireChance) {
        await supabaseAdmin
          .from('players')
          .update({ status: 'retired', real_age: nextAge })
          .eq('id', p.id);

        // 代わりに18歳のAI新人を同じ球団・同じポジションで補充
        const team = teamMap.get(p.team_id);
        const growthTypes = ['早熟', '普通', '晩成', '超晩成'];
        const newGrowth = growthTypes[randInt(0, 3)];
        const newStats: Record<string, number> = {
          stat_contact: 20, stat_power: 20, stat_speed: 20, stat_arm: 20, stat_fielding: 20, stat_catching: 20,
          stat_velocity: 20, stat_control: 20, stat_stamina: 20, stat_breaking: 20, stat_pitching: 20, stat_mental: 20
        };
        for (const k of targetKeys) newStats[k] = randInt(35, 50);

        await supabaseAdmin.from('players').insert({
          team_id: p.team_id,
          name: `${team?.name ?? '球団'} 新人${randInt(10, 99)}`,
          is_ai: true,
          is_auto_sub: true,
          status: 'active',
          position: p.position,
          batting_order: p.batting_order,
          age_seasons: 1,
          real_age: 18,
          growth_type: newGrowth,
          ...newStats
        });
        continue;
      }
    }

    // 能力値の変動（各項目ごとに成長型に応じた増減を適用）
    const updates: Record<string, any> = {
      real_age: nextAge,
      age_seasons: (p.age_seasons ?? 1) + 1
    };

    for (const key of targetKeys) {
      const delta = getGrowthDelta(nextAge, gType);
      const currentVal = p[key] ?? 35;
      updates[key] = Math.max(15, Math.min(100, currentVal + delta));
    }

    await supabaseAdmin
      .from('players')
      .update(updates)
      .eq('id', p.id);
  }

  // 3. 全チームの勝敗をリセットしてシーズン番号を+1
  for (const t of teams ?? []) {
    await supabaseAdmin
      .from('teams')
      .update({
        wins: 0,
        losses: 0,
        draws: 0,
        season_number: (t.season_number ?? 1) + 1
      })
      .eq('id', t.id);
  }

  // 4. 新しいシーズンをactiveで自動開幕！
  await supabaseAdmin
    .from('seasons')
    .insert({
      status: 'active',
      current_tick: 0,
      started_at: new Date().toISOString()
    });
}
