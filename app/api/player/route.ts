import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

async function getUser() {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (items) => items.forEach(({ name, value, options }) => {
          cookieStore.set(name, value, options);
        })
      }
    }
  );
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

const randInt = (min: number, max: number) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: 'ログインしてください。' }, { status: 401 });
  }

  const body = await request.json();
  const { team_id, name, position, birthplace, appeal_point, avatar_url } = body;

  if (!team_id || !name || !position || !birthplace || !appeal_point) {
    return NextResponse.json({ error: '入力が不足しています。' }, { status: 400 });
  }

  const { data: existing } = await supabaseAdmin
    .from('players')
    .select('id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ error: '選手は既に作成されています。' }, { status: 400 });
  }

  const { data: team } = await supabaseAdmin
    .from('teams')
    .select('id, manager_user_id')
    .eq('id', team_id)
    .single();

  if (!team) {
    return NextResponse.json({ error: '球団が見つかりません。' }, { status: 404 });
  }

  if (team.manager_user_id === user.id) {
    return NextResponse.json({ error: '監督チームには自分の選手を所属させられません。' }, { status: 400 });
  }

  // 初期能力ガチャ（基本F: 30〜37、アピールポイントE: 41〜46、50%で他1つE: 40〜43）
  const statKeys = [
    'stat_contact',
    'stat_power',
    'stat_speed',
    'stat_fielding',
    'stat_pitching',
    'stat_stamina'
  ] as const;

  const stats: Record<string, number> = {};
  for (const key of statKeys) {
    stats[key] = randInt(30, 37);
  }

  // アピールポイントをEランクに設定
  if (statKeys.includes(appeal_point)) {
    stats[appeal_point] = randInt(41, 46);
  }

  // 50%の確率でもう1つだけ別の能力がEランクになる（合計Eは最大2つまで）
  if (Math.random() < 0.5) {
    const others = statKeys.filter(k => k !== appeal_point);
    const bonusKey = others[randInt(0, others.length - 1)];
    stats[bonusKey] = randInt(40, 43);
  }

  // 成長型をランダム決定
  const growthTypes = ['早熟', '普通', '晩成', '超晩成'];
  const growth_type = growthTypes[randInt(0, growthTypes.length - 1)];

  const { data: player, error } = await supabaseAdmin
    .from('players')
    .insert({
      user_id: user.id,
      team_id,
      name,
      position,
      birthplace,
      appeal_point,
      avatar_url: avatar_url || null,
      real_age: 18,
      growth_type,
      status: 'active',
      is_ai: false,
      is_auto_sub: false,
      age_seasons: 1,
      stat_contact: stats.stat_contact,
      stat_power: stats.stat_power,
      stat_speed: stats.stat_speed,
      stat_fielding: stats.stat_fielding,
      stat_pitching: stats.stat_pitching,
      stat_stamina: stats.stat_stamina
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, player });
}

export async function PATCH(request: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: 'ログインしてください。' }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const menu = body.menu || 'batting';

  const { data: player } = await supabaseAdmin
    .from('players')
    .select('*')
    .eq('user_id', user.id)
    .single();

  if (!player) {
    return NextResponse.json({ error: '選手がいません。' }, { status: 404 });
  }

  const now = new Date();
  if (player.last_practice_at) {
    const last = new Date(player.last_practice_at);
    if (
      last.getUTCFullYear() === now.getUTCFullYear() &&
      last.getUTCMonth() === now.getUTCMonth() &&
      last.getUTCDate() === now.getUTCDate()
    ) {
      return NextResponse.json({ error: '練習は1日1回までです。明日また取り組みましょう。' }, { status: 400 });
    }
  }

  // 練習メニューごとの上昇対象とラベル
  const menuMap: Record<string, { keys: string[]; label: string }> = {
    batting: { keys: ['stat_contact'], label: 'ミート' },
    weight: { keys: ['stat_power'], label: 'パワー' },
    sprint: { keys: ['stat_speed'], label: '走力' },
    fielding: { keys: ['stat_fielding'], label: '守備' },
    pitching: { keys: ['stat_pitching'], label: '球威' },
    stamina: { keys: ['stat_stamina'], label: 'スタミナ' },
    camp: {
      keys: ['stat_contact', 'stat_power', 'stat_speed', 'stat_fielding', 'stat_pitching', 'stat_stamina'],
      label: '総合強化'
    }
  };

  const selected = menuMap[menu] ?? menuMap.batting;
  const targetKey = selected.keys[randInt(0, selected.keys.length - 1)];

  const statNames: Record<string, string> = {
    stat_contact: 'ミート',
    stat_power: 'パワー',
    stat_speed: '走力',
    stat_fielding: '守備',
    stat_pitching: '球威',
    stat_stamina: 'スタミナ'
  };

  // 大成功判定（15%で+3、25%で+2、60%で+1）
  const roll = Math.random();
  const gain = roll < 0.15 ? 3 : roll < 0.40 ? 2 : 1;
  const resultTag = gain === 3 ? '【超大成功】' : gain === 2 ? '【好調】' : '';

  const { error } = await supabaseAdmin
    .from('players')
    .update({
      [targetKey]: Math.min(100, player[targetKey] + gain),
      last_practice_at: now.toISOString()
    })
    .eq('id', player.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    message: `${resultTag}${statNames[targetKey]} が ${gain} 上がりました！`
  });
}
