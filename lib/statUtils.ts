export function getRankInfo(stat: number): { rank: string; color: string } {
  if (stat >= 90) return { rank: 'S', color: '#b45309' }; // ゴールド
  if (stat >= 80) return { rank: 'A', color: '#dc2626' }; // レッド
  if (stat >= 70) return { rank: 'B', color: '#ea580c' }; // オレンジ
  if (stat >= 60) return { rank: 'C', color: '#16a34a' }; // グリーン
  if (stat >= 50) return { rank: 'D', color: '#0284c7' }; // スカイブルー
  if (stat >= 40) return { rank: 'E', color: '#2563eb' }; // ブルー
  if (stat >= 30) return { rank: 'F', color: '#64748b' }; // スレート
  return { rank: 'G', color: '#94a3b8' };                 // グレー
}

export function calcVelocityKmh(statVelocity: number): number {
  return Math.round(125 + statVelocity * 0.38);
}

export const FIELDER_STATS = [
  { key: 'stat_contact', label: 'ミート', appeal: 'ミートセンス（安打製造機候補）', menu: '打撃マシン打ち込み' },
  { key: 'stat_power', label: 'パワー', appeal: '長打力自慢（大砲候補）', menu: 'ウェイトトレーニング' },
  { key: 'stat_speed', label: '走力', appeal: '俊足・韋駄天（スピードスター）', menu: 'ベースランニング' },
  { key: 'stat_arm', label: '肩力', appeal: '強肩自慢（レーザービーム）', menu: '遠投・送球練習' },
  { key: 'stat_fielding', label: '守備力', appeal: '鉄壁のグラブさばき（守備職人）', menu: '特守ノック' },
  { key: 'stat_catching', label: '捕球', appeal: '確実なキャッチング（堅実派）', menu: 'ゴロ・フライ捕球特訓' }
] as const;

export const PITCHER_STATS = [
  { key: 'stat_velocity', label: '球速', appeal: '剛速球自慢（本格派右腕・左腕）', menu: 'スピード強化トレーニング' },
  { key: 'stat_control', label: 'コントロール', appeal: '精密機械の制球力', menu: '的当てピッチング' },
  { key: 'stat_stamina', label: 'スタミナ', appeal: '無尽蔵のスタミナ（鉄腕候補）', menu: '長距離ランニング' },
  { key: 'stat_breaking', label: '変化球', appeal: '多彩でキレのある変化球', menu: '変化球握り込み・研究' },
  { key: 'stat_pitching', label: '球威', appeal: '打者を押し込む重い球質', menu: 'ブルペン投げ込み' },
  { key: 'stat_mental', label: '精神力', appeal: 'ピンチに動じない強心臓', menu: 'メンタルトレーニング' }
] as const;

export const PREFECTURES = [
  '北海道','青森県','岩手県','宮城県','秋田県','山形県','福島県',
  '茨城県','栃木県','群馬県','埼玉県','千葉県','東京都','神奈川県',
  '新潟県','富山県','石川県','福井県','山梨県','長野県','岐阜県','静岡県','愛知県',
  '三重県','滋賀県','京都府','大阪府','兵庫県','奈良県','和歌山県',
  '鳥取県','島根県','岡山県','広島県','山口県','徳島県','香川県','愛媛県','高知県',
  '福岡県','佐賀県','長崎県','熊本県','大分県','宮崎県','鹿児島県','沖縄県'
];
export function formatAvg(hits: number, atBats: number): string {
  if (!atBats || atBats <= 0) return '.000';
  return (hits / atBats).toFixed(3).replace(/^0/, '');
}

export function formatOps(stats: {
  at_bats?: number;
  hits?: number;
  doubles?: number;
  triples?: number;
  home_runs?: number;
  walks?: number;
}): string {
  const ab = stats.at_bats ?? 0;
  const h = stats.hits ?? 0;
  const d = stats.doubles ?? 0;
  const t = stats.triples ?? 0;
  const hr = stats.home_runs ?? 0;
  const bb = stats.walks ?? 0;

  const obpDenom = ab + bb;
  const obp = obpDenom > 0 ? (h + bb) / obpDenom : 0;

  const singles = Math.max(0, h - d - t - hr);
  const totalBases = singles + d * 2 + t * 3 + hr * 4;
  const slg = ab > 0 ? totalBases / ab : 0;

  return (obp + slg).toFixed(3).replace(/^0/, '');
}

export function formatInnings(outs: number): string {
  const safeOuts = outs ?? 0;
  const full = Math.floor(safeOuts / 3);
  const rem = safeOuts % 3;
  return `${full}.${rem}`;
}

export function formatWhip(hitsAllowed: number, walksAllowed: number, outs: number): string {
  if (!outs || outs <= 0) return '0.00';
  const innings = outs / 3;
  return (((hitsAllowed ?? 0) + (walksAllowed ?? 0)) / innings).toFixed(2);
}

export function formatEra(earnedRuns: number, outs: number): string {
  if (!outs || outs <= 0) return '0.00';
  const innings = outs / 3;
  return (((earnedRuns ?? 0) * 9) / innings).toFixed(2);
}
