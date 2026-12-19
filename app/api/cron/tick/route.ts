
import { NextResponse } from 'next/server';
import { runGameTick } from '@/lib/gameTick';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = request.headers.get('authorization');

  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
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
