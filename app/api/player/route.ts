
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

export async function POST(request: Request) {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: 'ログインしてください。' }, { status: 401 });
  }

  const body = await request.json();

  const { team_id, name, position } = body;

  if (!team_id || !name || !position) {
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

  const { data: player, error } = await supabaseAdmin
    .from('players')
    .insert({
      user_id: user.id,
      team_id,
      name,
      position,
      status: 'active',
      is_ai: false,
      is_auto_sub: false,
      age_seasons: 1,
      stat_contact: 50,
      stat_power: 50,
      stat_speed: 50,
      stat_fielding: 50,
      stat_pitching: position === 'P' ? 60 : 20,
      stat_stamina: position === 'P' ? 60 : 30
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, player });
}

export async function PATCH() {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: 'ログインしてください。' }, { status: 401 });
  }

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
      return NextResponse.json({ error: '練習は1日1回までです。' }, { status: 400 });
    }
  }

  const stats = [
    'stat_contact',
    'stat_power',
    'stat_speed',
    'stat_fielding',
    ...(player.position === 'P' || player.position === '投手'
      ? ['stat_pitching', 'stat_stamina']
      : [])
  ];

  const target = stats[Math.floor(Math.random() * stats.length)];

  const { error } = await supabaseAdmin
    .from('players')
    .update({
      [target]: Math.min(100, player[target] + 1),
      last_practice_at: now.toISOString()
    })
    .eq('id', player.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    message: `${target} が1上がりました！`
  });
}
