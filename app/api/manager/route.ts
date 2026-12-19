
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
        setAll: items => items.forEach(({ name, value, options }) => {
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

  const { team_id } = body;

  const { data: player } = await supabaseAdmin
    .from('players')
    .select('id, team_id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (player && player.team_id === team_id) {
    return NextResponse.json({
      error: '自分が選手として所属する球団の監督にはなれません。'
    }, { status: 400 });
  }

  const { data: team } = await supabaseAdmin
    .from('teams')
    .select('*')
    .eq('id', team_id)
    .single();

  if (!team) {
    return NextResponse.json({ error: '球団が見つかりません。' }, { status: 404 });
  }

  if (team.manager_user_id) {
    return NextResponse.json({ error: 'この球団には監督がいます。' }, { status: 400 });
  }

  const { error } = await supabaseAdmin
    .from('teams')
    .update({
      manager_user_id: user.id,
      manager_last_active_at: new Date().toISOString()
    })
    .eq('id', team_id)
    .is('manager_user_id', null);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}

export async function PATCH(request: Request) {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: 'ログインしてください。' }, { status: 401 });
  }

  const body = await request.json();

  const { team_id, batting_order, pitcher_id } = body;

  const { data: team } = await supabaseAdmin
    .from('teams')
    .select('*')
    .eq('id', team_id)
    .eq('manager_user_id', user.id)
    .single();

  if (!team) {
    return NextResponse.json({ error: '監督権限がありません。' }, { status: 403 });
  }

  if (pitcher_id) {
    const { data: pitcher } = await supabaseAdmin
      .from('players')
      .select('id, position, team_id')
      .eq('id', pitcher_id)
      .single();

    if (
      !pitcher ||
      pitcher.team_id !== team_id ||
      !['P', '投手'].includes(pitcher.position)
    ) {
      return NextResponse.json({ error: '先発投手の指定が不正です。' }, { status: 400 });
    }

    const { error } = await supabaseAdmin
      .from('teams')
      .update({ starting_pitcher_player_id: pitcher_id })
      .eq('id', team_id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
  }

  if (Array.isArray(batting_order)) {
    for (const item of batting_order) {
      const { player_id, order } = item;

      const { error } = await supabaseAdmin
        .from('players')
        .update({ batting_order: order })
        .eq('id', player_id)
        .eq('team_id', team_id);

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    }
  }

  return NextResponse.json({ success: true });
}
