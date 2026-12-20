'use client';

export default function GameDetailView({
  game,
  teams,
  onSelectTeam,
  onBack
}: {
  game: any;
  teams: any[];
  onSelectTeam: (teamId: string) => void;
  onBack: () => void;
}) {
  if (!game) {
    return (
      <div style={{ background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, padding: 20 }}>
        <button onClick={onBack} style={{ background: 'none', border: 'none', color: '#2c3e50', cursor: 'pointer', padding: 0, marginBottom: 12, fontSize: '0.88rem' }}>← 戻る</button>
        <p>試合データが見つかりませんでした。</p>
      </div>
    );
  }

  const homeName = teams.find(t => t.id === game.home_team_id)?.name ?? 'ホーム';
  const awayName = teams.find(t => t.id === game.away_team_id)?.name ?? 'ビジター';
  const box = game.box_score ?? null;

  const totalInnings = box?.awayInnings?.length ? Math.max(9, box.awayInnings.length) : 9;
  const inningCols = Array.from({ length: totalInnings }, (_, i) => i + 1);

  return (
    <div style={{ background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, padding: 20 }}>
      <div style={{ marginBottom: 14 }}>
        <button onClick={onBack} style={{ background: 'none', border: 'none', color: '#2c3e50', cursor: 'pointer', padding: 0, fontSize: '0.88rem', fontWeight: 600 }}>
          ← 試合結果一覧へ戻る
        </button>
      </div>

      {/* 試合ヘッダー */}
      <div style={{ borderBottom: '2px solid #2c3e50', paddingBottom: 12, marginBottom: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <span style={{ fontSize: '0.78rem', background: '#efefec', color: '#444', padding: '3px 8px', borderRadius: 4, fontWeight: 700, marginRight: 8 }}>
            第{game.tick_number}節
          </span>
          {box?.isWalkOff && (
            <span style={{ fontSize: '0.78rem', background: '#dc2626', color: '#fff', padding: '3px 8px', borderRadius: 4, fontWeight: 700 }}>
              劇的サヨナラ勝ち！
            </span>
          )}
        </div>
        <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#1a252f' }}>
          <button onClick={() => onSelectTeam(game.home_team_id)} style={{ background: 'none', border: 'none', padding: 0, fontSize: '1.15rem', fontWeight: 700, textDecoration: 'underline', cursor: 'pointer', color: '#1a252f' }}>
            {homeName}
          </button>
          <span style={{ margin: '0 12px', fontFamily: 'monospace', fontSize: '1.3rem' }}>
            {game.home_score} - {game.away_score}
          </span>
          <button onClick={() => onSelectTeam(game.away_team_id)} style={{ background: 'none', border: 'none', padding: 0, fontSize: '1.15rem', fontWeight: 700, textDecoration: 'underline', cursor: 'pointer', color: '#1a252f' }}>
            {awayName}
          </button>
        </div>
      </div>

      {/* 典型的なプロ野球スコアボード（イニング表） */}
      <div style={{ marginBottom: 24, overflowX: 'auto' }}>
        <div style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: 6, color: '#444' }}>スコアボード</div>
        {box ? (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem', fontFamily: 'monospace', textAlign: 'center', background: '#1e293b', color: '#f8fafc', borderRadius: 6, overflow: 'hidden' }}>
            <thead>
              <tr style={{ background: '#0f172a', color: '#94a3b8', fontSize: '0.78rem', borderBottom: '1px solid #334155' }}>
                <th style={{ padding: '8px 12px', textAlign: 'left', fontFamily: 'sans-serif', minWidth: 120 }}>チーム</th>
                {inningCols.map(num => (
                  <th key={num} style={{ padding: '8px 6px', minWidth: 26 }}>{num}</th>
                ))}
                <th style={{ padding: '8px 8px', background: '#1e293b', color: '#fbbf24', borderLeft: '1px solid #334155', minWidth: 32 }}>R</th>
                <th style={{ padding: '8px 8px', background: '#1e293b', color: '#e2e8f0', minWidth: 32 }}>H</th>
                <th style={{ padding: '8px 8px', background: '#1e293b', color: '#e2e8f0', minWidth: 32 }}>E</th>
              </tr>
            </thead>
            <tbody>
              {/* 先攻（ビジター：表の攻撃） */}
              <tr style={{ borderBottom: '1px solid #334155' }}>
                <td style={{ padding: '10px 12px', textAlign: 'left', fontFamily: 'sans-serif', fontWeight: 700, whiteSpace: 'nowrap' }}>
                  {awayName} <span style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 400 }}>(先攻)</span>
                </td>
                {inningCols.map((num, idx) => {
                  const val = box.awayInnings?.[idx];
                  const scored = typeof val === 'number' && val > 0;
                  return (
                    <td key={num} style={{ padding: '10px 6px', fontWeight: scored ? 700 : 400, background: scored ? 'rgba(251, 191, 36, 0.22)' : 'transparent', color: scored ? '#fde047' : '#e2e8f0' }}>
                      {val !== undefined ? val : '-'}
                    </td>
                  );
                })}
                <td style={{ padding: '10px 8px', fontWeight: 700, fontSize: '0.98rem', color: '#fbbf24', borderLeft: '1px solid #334155' }}>{game.away_score}</td>
                <td style={{ padding: '10px 8px' }}>{box.awayHits ?? '-'}</td>
                <td style={{ padding: '10px 8px' }}>{box.awayErrors ?? 0}</td>
              </tr>

              {/* 後攻（ホーム：裏の攻撃） */}
              <tr>
                <td style={{ padding: '10px 12px', textAlign: 'left', fontFamily: 'sans-serif', fontWeight: 700, whiteSpace: 'nowrap' }}>
                  {homeName} <span style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 400 }}>(後攻)</span>
                </td>
                {inningCols.map((num, idx) => {
                  const val = box.homeInnings?.[idx];
                  const isX = val === -1;
                  const scored = typeof val === 'number' && val > 0;
                  return (
                    <td key={num} style={{ padding: '10px 6px', fontWeight: scored ? 700 : 400, background: scored ? 'rgba(251, 191, 36, 0.22)' : 'transparent', color: scored ? '#fde047' : '#e2e8f0' }}>
                      {isX ? (box.isWalkOff ? `${game.home_score - (box.homeInnings.slice(0, idx).reduce((a: number, b: number) => a + Math.max(0, b), 0))}x` : 'X') : val !== undefined ? val : '-'}
                    </td>
                  );
                })}
                <td style={{ padding: '10px 8px', fontWeight: 700, fontSize: '0.98rem', color: '#fbbf24', borderLeft: '1px solid #334155' }}>{game.home_score}</td>
                <td style={{ padding: '10px 8px' }}>{box.homeHits ?? '-'}</td>
                <td style={{ padding: '10px 8px' }}>{box.homeErrors ?? 0}</td>
              </tr>
            </tbody>
          </table>
        ) : (
          <div style={{ padding: 12, background: '#fafaf8', border: '1px solid #e6e6e2', borderRadius: 4, fontSize: '0.84rem', color: '#666' }}>
            ※この試合はスコアボード機能導入前の過去試合データです。新しい試合からスコアボードと1球速報が表示されます。
          </div>
        )}
      </div>

      {/* 1球ごとの詳細実況ログ */}
      <div>
        <div style={{ fontSize: '0.88rem', fontWeight: 700, marginBottom: 8, color: '#333' }}>一球速報・詳細ログ</div>
        <div style={{ background: '#fafaf8', border: '1px solid #e6e6e2', borderRadius: 6, padding: 14, maxHeight: 520, overflowY: 'auto', fontSize: '0.84rem', lineHeight: 1.75 }}>
          {Array.isArray(game.summary_log) && game.summary_log.map((line: string, i: number) => {
            const isInningHeader = line.startsWith('━━');
            const isBatterHeader = line.startsWith('■');
            const isPitcherChange = line.startsWith('【投手交代】');
            const isWalkOffLine = line.startsWith('★');
            const hasScoreEvent = line.includes('【先制！】') || line.includes('【同点！】') || line.includes('【勝ち越し！】') || line.includes('ホームラン');

            if (isInningHeader) {
              return (
                <div key={i} style={{ marginTop: i > 0 ? 16 : 0, marginBottom: 6, padding: '4px 10px', background: '#2c3e50', color: '#fff', fontWeight: 700, borderRadius: 4, fontSize: '0.82rem' }}>
                  {line}
                </div>
              );
            }
            if (isPitcherChange) {
              return (
                <div key={i} style={{ margin: '6px 0', padding: '4px 10px', background: '#e0f2fe', color: '#0369a1', fontWeight: 700, borderRadius: 4, fontSize: '0.82rem' }}>
                  {line}
                </div>
              );
            }
            if (isBatterHeader) {
              return (
                <div key={i} style={{ marginTop: 8, fontWeight: 700, color: '#1e293b', borderBottom: '1px dashed #dcdcd8', paddingBottom: 2 }}>
                  {line}
                </div>
              );
            }
            if (isWalkOffLine) {
              return (
                <div key={i} style={{ marginTop: 14, padding: '10px 14px', background: '#fef2f2', border: '2px solid #dc2626', color: '#dc2626', fontWeight: 700, borderRadius: 6, fontSize: '0.96rem', textAlign: 'center' }}>
                  {line}
                </div>
              );
            }
            return (
              <div
                key={i}
                style={{
                  paddingLeft: 10,
                  color: hasScoreEvent ? '#dc2626' : '#374151',
                  fontWeight: hasScoreEvent ? 700 : 400
                }}
              >
                {line}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
