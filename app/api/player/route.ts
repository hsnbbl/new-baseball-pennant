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
  if (!lastDate || lastDate >= todayStr) return { points: current, todayStr };
  const diffDays = Math.max(1, Math.floor((new Date(todayStr).getTime() - new Date(lastDate).getTime()) / 86400000));
  return { points: Math.min(30, current + diffDays * 15), todayStr };
}

const FIELDER_KEYS = ['stat_contact', 'stat_power', 'stat_speed', 'stat_arm', 'stat_fielding', 'stat_catching'] as const;
const PITCHER_KEYS = ['stat_velocity', 'stat_control', 'stat_stamina', 'stat_breaking', 'stat_pitching', 'stat_mental'] as const;

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'ログインしてください。' }, { status: 401 });

  const body = await request.json();
  const { team_id, name, position, birthplace, appeal_point, avatar_url } = body;

  if (!team_id || !name || !position || !birthplace || !appeal_point) {
    return NextResponse.json({ error: '入力が不足しています。' }, { status: 400 });
  }

  const { data: existing } = await supabaseAdmin.from('players').select('id').eq('user_id', user.id).maybeSingle();
  if (existing) return NextResponse.json({ error: '選手は既に作成されています。' }, { status: 400 });

  const { data: team } = await supabaseAdmin.from('teams').select('id, manager_user_id').eq('id', team_id).single();
  if (!team) return NextResponse.json({ error: '球団が見つかりません。' }, { status: 404 });
  if (team.manager_user_id === user.id) {
    return NextResponse.json({ error: '監督チームには自分の選手を所属させられません。' }, { status: 400 });
  }

  const isPitcher = position === 'P' || position === '投手';
  const targetKeys = isPitcher ? PITCHER_KEYS : FIELDER_KEYS;

  // 初期能力（対象6項目すべて基本F:30〜37、アピールポイントE:41〜46、50%でもう1つE:40〜43）
  const stats: Record<string, number> = {
    stat_contact: 20, stat_power: 20, stat_speed: 20, stat_arm: 20, stat_fielding: 20, stat_catching: 20,
    stat_velocity: 20, stat_control: 20, stat_stamina: 20, stat_breaking: 20, stat_pitching: 20, stat_mental: 20
  };

  for (const key of targetKeys) {
    stats[key] = randInt(30, 37);
  }
  if ((targetKeys as readonly string[]).includes(appeal_point)) {
    stats[appeal_point] = randInt(41, 46);
  }
  if (Math.random() < 0.5) {
    const others = targetKeys.filter(k => k !== appeal_point);
    stats[others[randInt(0, others.length - 1)]] = randInt(40, 43);
  }

    const growthTypes = ['早熟', '普通', '晩成', '超晩成'];
  const growth_type = growthTypes[randInt(0, growthTypes.length - 1)];

  // 世代数をカウントアップ（1世代目、2世代目...）
  const { data: prof } = await supabaseAdmin
    .from('profiles')
    .select('generation_count')
    .eq('id', user.id)
    .maybeSingle();
  const nextGen = (prof?.generation_count ?? 0) + 1;

  await supabaseAdmin
    .from('profiles')
    .upsert({ id: user.id, username: user.email?.split('@')[0] ?? 'ユーザー', generation_count: nextGen }, { onConflict: 'id' });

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
      generation: nextGen,
      action_points: 15,
      last_point_reset_date: getTodayJST(),
      status: 'active',
      is_ai: false,
      is_auto_sub: false,
      age_seasons: 1,
      ...stats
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
  const menu = body.menu || '';

  const { data: player } = await supabaseAdmin.from('players').select('*').eq('user_id', user.id).single();
  if (!player) return NextResponse.json({ error: '選手がいません。' }, { status: 404 });

  const { points, todayStr } = calcCurrentPoints(player);
  if (points <= 0) {
    return NextResponse.json({ error: '行動回数が0回です。毎日0時に15回回復します！' }, { status: 400 });
  }

  const statNames: Record<string, string> = {
    stat_contact: 'ミート', stat_power: 'パワー', stat_speed: '走力',
    stat_arm: '肩力', stat_fielding: '守備力', stat_catching: '捕球',
    stat_velocity: '球速', stat_control: 'コントロール', stat_stamina: 'スタミナ',
    stat_breaking: '変化球', stat_pitching: '球威', stat_mental: '精神力'
  };

  const isPitcher = player.position === 'P' || player.position === '投手';
  const validKeys = isPitcher ? (PITCHER_KEYS as readonly string[]) : (FIELDER_KEYS as readonly string[]);
  const targetKey = validKeys.includes(menu) ? menu : validKeys[0];

  const roll = Math.random();
  const gain = roll < 0.15 ? 3 : roll < 0.40 ? 2 : 1;
  const resultTag = gain === 3 ? '【超大成功】' : gain === 2 ? '【好調】' : '';
  const remaining = points - 1;

  const { error } = await supabaseAdmin
    .from('players')
    .update({
      [targetKey]: Math.min(100, (player[targetKey] ?? 30) + gain),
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

// プロフィール画像の更新用
export async function PUT(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'ログインしてください。' }, { status: 401 });

  const body = await request.json();
  const { avatar_url } = body;

  const { error } = await supabaseAdmin
    .from('players')
    .update({ avatar_url })
    .eq('user_id', user.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
