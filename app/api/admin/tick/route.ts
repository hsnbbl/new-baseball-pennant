
import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { runGameTick } from '@/lib/gameTick';

export const runtime = 'nodejs';

export async function POST() {
  const cookieStore = await cookies();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        }
      }
    }
  );

  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: 'ログインしてください。' },
      { status: 401 }
    );
  }

  const adminIds = (process.env.ADMIN_USER_IDS ?? '')
    .split(',')
    .map(id => id.trim());

  if (!adminIds.includes(user.id)) {
    return NextResponse.json(
      { error: '管理者のみ実行できます。' },
      { status: 403 }
    );
  }

  try {
    const result = await runGameTick();

    return NextResponse.json({
      success: true,
      result
    });
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      { error: '試合進行に失敗しました。' },
      { status: 500 }
    );
  }
}
