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

function getTodayJST(): string {
  const jst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return jst.toISOString().slice(0, 10);
}

function calcCurrentPoints(player: any): { points: number; todayStr: string } {
  const todayStr = getTodayJST();
  const current = player.action_points ?? 15;
  const lastDate = player.last_point_reset_date;

  if (!lastDate || lastDate >= todayStr) {
    return { points: current, todayStr };
  }

  const diffMs = new Date(todayStr).getTime() - new Date(lastDate).getTime();
  const diffDays = Math.max(1, Math.floor(diffMs / 86400000));
  return { points: Math.min(30, current + diffDays * 15), todayStr };
}

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'ログインしてください。' }, { status: 401 });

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

  if (existing) return NextResponse.json({ error: '選手は既に作成されています。' }, { status: 400 });

  const { data: team } = await supabaseAdmin
    .from('teams')
    .select('id, manager_user_id')
    .eq('id', team_id)
    .single();

  if (!team) return NextResponse.json({ error: '球団が見つかりません。' }, { status: 404 });
  if (team.manager_user_id === user.id) {
    return NextResponse.json({ error: '監督チームには自分の選手を所属させられません。' }, { status: 400 });
  }

  const statKeys = ['stat_contact', 'stat_power', 'stat_speed', 'stat_fielding', 'stat_pitching', 'stat_stamina'] as const;
  const stats: Record<string, number> = {};
  for (const key of statKeys) stats[key] = randInt(30, 37);

  if (statKeys.includes(appeal_point)) stats[appeal_point] = randInt(41, 46);

  if (Math.random() < 0.5) {
    const others = statKeys.filter(k => k !== appeal_point);
    stats[others[randInt(0, others.length - 1)]] = randInt(40, 43);
  }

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
      action_points: 15,
      last_point_reset_date: getTodayJST(),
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

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true, player });
}

export async function PATCH(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'ログインしてください。' }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const menu = body.menu || 'batting';

  const { data: player } = await supabaseAdmin
    .from('players')
    .select('*')
    .eq('user_id', user.id)
    .single();

  if (!player) return NextResponse.json({ error: '選手がいません。' }, { status: 404 });

  const { points, todayStr } = calcCurrentPoints(player);
  if (points <= 0) {
    return NextResponse.json({ error: '行動回数が0回です。毎日0時に15回回復します！' }, { status: 400 });
  }

  const menuMap: Record<string, string> = {
    batting: 'stat_contact',
    weight: 'stat_power',
    sprint: 'stat_speed',
    fielding: 'stat_fielding',
    pitching: 'stat_pitching',
    stamina: 'stat_stamina'
  };

  const targetKey = menuMap[menu] ?? 'stat_contact';
  const statNames: Record<string, string> = {
    stat_contact: 'ミート',
    stat_power: 'パワー',
    stat_speed: '走力',
    stat_fielding: '守備',
    stat_pitching: '球威',
    stat_stamina: 'スタミナ'
  };

  const roll = Math.random();
  const gain = roll < 0.15 ? 3 : roll < 0.40 ? 2 : 1;
  const resultTag = gain === 3 ? '【超大成功】' : gain === 2 ? '【好調】' : '';
  const remaining = points - 1;

  const { error } = await supabaseAdmin
    .from('players')
    .update({
      [targetKey]: Math.min(100, player[targetKey] + gain),
      action_points: remaining,
      last_point_reset_date: todayStr,
      last_practice_at: new Date().toISOString()
    })
    .eq('id', player.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({
    success: true,
    message: `${resultTag}${statNames[targetKey]} が ${gain} 上がりました！（残り行動回数：${remaining}回）`
  });
}
