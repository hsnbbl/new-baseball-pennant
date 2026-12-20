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
  if (!user) return NextResponse.json({ error: 'ログインしてください。' }, { status: 401 });

  const { team_id } = await request.json();

  const { data: myPlayer } = await supabaseAdmin
    .from('players')
    .select('team_id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (myPlayer && myPlayer.team_id === team_id) {
    return NextResponse.json({ error: '自分の選手が所属する球団の監督にはなれません。' }, { status: 400 });
  }

  const { data: alreadyManager } = await supabaseAdmin
    .from('teams')
    .select('id')
    .eq('manager_user_id', user.id)
    .maybeSingle();

  if (alreadyManager) {
    return NextResponse.json({ error: 'すでに別の球団の監督を務めています。' }, { status: 400 });
  }

  const { data: team } = await supabaseAdmin
    .from('teams')
    .select('*')
    .eq('id', team_id)
    .single();

  if (!team) return NextResponse.json({ error: '球団が見つかりません。' }, { status: 404 });
  if (team.manager_user_id) {
    return NextResponse.json({ error: 'この球団にはすでに監督がいます。' }, { status: 400 });
  }

  const { error } = await supabaseAdmin
    .from('teams')
    .update({
      manager_user_id: user.id,
      manager_last_active_at: new Date().toISOString()
    })
    .eq('id', team_id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}

export async function PATCH(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'ログインしてください。' }, { status: 401 });

  const { team_id, batting_order, pitching_staff } = await request.json();

  const { data: team } = await supabaseAdmin
    .from('teams')
    .select('*')
    .eq('id', team_id)
    .single();

  if (!team || team.manager_user_id !== user.id) {
    return NextResponse.json({ error: 'この球団の監督権限がありません。' }, { status: 403 });
  }

  if (Array.isArray(batting_order)) {
    for (const item of batting_order) {
      await supabaseAdmin
        .from('players')
        .update({ batting_order: item.order })
        .eq('id', item.player_id)
        .eq('team_id', team_id);
    }
  }

  let firstStarterId = team.starting_pitcher_player_id;

  if (Array.isArray(pitching_staff)) {
    for (const item of pitching_staff) {
      if (!item.player_id) continue;
      if (item.role === 'starter' && item.slot === 1) {
        firstStarterId = item.player_id;
      }
      await supabaseAdmin
        .from('players')
        .update({
          pitcher_role: item.role,
          pitcher_slot: item.slot
        })
        .eq('id', item.player_id)
        .eq('team_id', team_id);
    }
  }

  await supabaseAdmin
    .from('teams')
    .update({
      starting_pitcher_player_id: firstStarterId,
      manager_last_active_at: new Date().toISOString()
    })
    .eq('id', team_id);

  return NextResponse.json({ success: true });
}
