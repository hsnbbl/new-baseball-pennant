'use client';

import { useEffect, useState } from 'react';
import { createSupabaseBrowser } from '@/lib/supabaseBrowser';

export default function CommunityView({
  mode,
  user,
  myPlayer,
  teams,
  players
}: {
  mode: 'tweets' | 'rooms' | 'dm';
  user: any;
  myPlayer: any;
  teams: any[];
  players: any[];
}) {
  const supabase = createSupabaseBrowser();

  // 表示名・球団名・アイコンの決定
  const myTeam = teams.find(t => t.manager_user_id === user.id || t.id === myPlayer?.team_id);
  const myDisplayName = myPlayer
    ? myPlayer.name
    : myTeam
    ? `${myTeam.name} 監督`
    : user.email?.split('@')[0] ?? '名無し';
  const myTeamLabel = myPlayer ? (myTeam?.name ?? '') : myTeam ? '監督' : '観戦者';
  const myAvatar = myPlayer?.avatar_url ?? null;

  // つぶやき用
  const [tweets, setTweets] = useState<any[]>([]);
  const [tweetText, setTweetText] = useState('');

  // パブリックルーム用
  const [rooms, setRooms] = useState<any[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<any | null>(null);
  const [roomMessages, setRoomMessages] = useState<any[]>([]);
  const [newRoomTitle, setNewRoomTitle] = useState('');
  const [newRoomDesc, setNewRoomDesc] = useState('');
  const [showCreateRoom, setShowCreateRoom] = useState(false);
  const [roomMsgText, setRoomMsgText] = useState('');

  // プライベートチャット用
  const [targetUserId, setTargetUserId] = useState('');
  const [dmList, setDmList] = useState<any[]>([]);
  const [dmText, setDmText] = useState('');

  // 送信可能な他のユーザー一覧（人間選手と人間監督）
  const otherUsers: { userId: string; label: string }[] = [];
  const seenIds = new Set<string>([user.id]);
  for (const p of players) {
    if (!p.is_ai && p.user_id && !seenIds.has(p.user_id)) {
      seenIds.add(p.user_id);
      const tName = teams.find(t => t.id === p.team_id)?.name ?? '';
      otherUsers.push({ userId: p.user_id, label: `${p.name}（${tName}・選手）` });
    }
  }
  for (const t of teams) {
    if (t.manager_user_id && !seenIds.has(t.manager_user_id)) {
      seenIds.add(t.manager_user_id);
      otherUsers.push({ userId: t.manager_user_id, label: `${t.name} 監督` });
    }
  }

  async function loadTweets() {
    const { data } = await supabase.from('tweets').select('*').order('created_at', { ascending: false }).limit(50);
    setTweets(data ?? []);
  }

  async function loadRooms() {
    const { data } = await supabase.from('public_rooms').select('*').order('created_at', { ascending: true });
    setRooms(data ?? []);
    if (data && data.length > 0 && !selectedRoom) {
      setSelectedRoom(data[0]);
    }
  }

  async function loadRoomMessages(roomId: string) {
    const { data } = await supabase
      .from('room_messages')
      .select('*')
      .eq('room_id', roomId)
      .order('created_at', { ascending: true })
      .limit(100);
    setRoomMessages(data ?? []);
  }

  async function loadDMs() {
    const { data } = await supabase
      .from('direct_messages')
      .select('*')
      .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
      .order('created_at', { ascending: true })
      .limit(200);
    setDmList(data ?? []);
  }

  useEffect(() => {
    if (mode === 'tweets') loadTweets();
    if (mode === 'rooms') loadRooms();
    if (mode === 'dm') {
      loadDMs();
      if (!targetUserId && otherUsers.length > 0) {
        setTargetUserId(otherUsers[0].userId);
      }
    }
  }, [mode]);

  useEffect(() => {
    if (mode === 'rooms' && selectedRoom) {
      loadRoomMessages(selectedRoom.id);
    }
  }, [selectedRoom?.id, mode]);

  async function postTweet() {
    if (!tweetText.trim()) return;
    await supabase.from('tweets').insert({
      user_id: user.id,
      author_name: myDisplayName,
      team_name: myTeamLabel,
      avatar_url: myAvatar,
      content: tweetText.trim()
    });
    setTweetText('');
    loadTweets();
  }

  async function createRoom() {
    if (!newRoomTitle.trim()) return;
    const { data } = await supabase
      .from('public_rooms')
      .insert({
        title: newRoomTitle.trim(),
        description: newRoomDesc.trim(),
        created_by: user.id
      })
      .select()
      .single();
    setNewRoomTitle('');
    setNewRoomDesc('');
    setShowCreateRoom(false);
    await loadRooms();
    if (data) setSelectedRoom(data);
  }

  async function postRoomMessage() {
    if (!roomMsgText.trim() || !selectedRoom) return;
    await supabase.from('room_messages').insert({
      room_id: selectedRoom.id,
      user_id: user.id,
      author_name: myDisplayName,
      avatar_url: myAvatar,
      content: roomMsgText.trim()
    });
    setRoomMsgText('');
    loadRoomMessages(selectedRoom.id);
  }

  async function sendDM() {
    if (!dmText.trim() || !targetUserId) return;
    await supabase.from('direct_messages').insert({
      sender_id: user.id,
      receiver_id: targetUserId,
      sender_name: myDisplayName,
      content: dmText.trim()
    });
    setDmText('');
    loadDMs();
  }
  const fmtTime = (iso: string) => {
    const d = new Date(iso);
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  if (mode === 'tweets') {
    return (
      <div style={{ background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, overflow: 'hidden' }}>
        <div style={{ padding: '10px 16px', background: '#efefec', borderBottom: '1px solid #dcdcd8', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.9rem', fontWeight: 700 }}>選手・監督つぶやき</span>
          <button onClick={loadTweets} style={{ padding: '3px 10px', fontSize: '0.76rem', background: '#fff', border: '1px solid #ccc', borderRadius: 4, cursor: 'pointer' }}>更新</button>
        </div>

        <div style={{ padding: 14, borderBottom: '1px solid #e6e6e2', background: '#fafaf8' }}>
          <textarea
            rows={2}
            placeholder={`${myDisplayName} としてつぶやく...`}
            value={tweetText}
            onChange={e => setTweetText(e.target.value)}
            style={{ width: '100%', padding: 8, borderRadius: 4, border: '1px solid #ccc', boxSizing: 'border-box', fontSize: '0.88rem', resize: 'vertical' }}
          />
          <div style={{ textAlign: 'right', marginTop: 6 }}>
            <button onClick={postTweet} style={{ padding: '6px 16px', background: '#2c3e50', color: '#fff', border: 'none', borderRadius: 4, fontSize: '0.84rem', fontWeight: 600, cursor: 'pointer' }}>
              投稿する
            </button>
          </div>
        </div>

        <div>
          {tweets.length === 0 ? (
            <p style={{ padding: 20, color: '#999', fontSize: '0.86rem', textAlign: 'center' }}>まだつぶやきがありません。最初の投稿をしてみましょう！</p>
          ) : tweets.map((tw, idx) => (
            <div key={tw.id} style={{ padding: '12px 16px', borderTop: idx > 0 ? '1px solid #f0f0ec' : 'none', display: 'flex', gap: 12 }}>
              {tw.avatar_url ? (
                <img src={tw.avatar_url} alt="" style={{ width: 38, height: 38, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
              ) : (
                <div style={{ width: 38, height: 38, borderRadius: '50%', background: '#efefec', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', color: '#777', flexShrink: 0 }}>
                  {tw.author_name?.slice(0, 1)}
                </div>
              )}
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                  <div>
                    <strong style={{ fontSize: '0.88rem' }}>{tw.author_name}</strong>
                    {tw.team_name && <span style={{ marginLeft: 6, fontSize: '0.75rem', color: '#666' }}>({tw.team_name})</span>}
                  </div>
                  <span style={{ fontSize: '0.74rem', color: '#999' }}>{fmtTime(tw.created_at)}</span>
                </div>
                <p style={{ margin: '5px 0 0 0', fontSize: '0.88rem', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{tw.content}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'rooms') {
    return (
      <div style={{ background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, overflow: 'hidden' }}>
        <div style={{ padding: '10px 16px', background: '#efefec', borderBottom: '1px solid #dcdcd8', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <span style={{ fontSize: '0.9rem', fontWeight: 700 }}>パブリックルーム（雑談・自由掲示板）</span>
          <button onClick={() => setShowCreateRoom(!showCreateRoom)} style={{ padding: '4px 12px', background: '#2e6f40', color: '#fff', border: 'none', borderRadius: 4, fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer' }}>
            {showCreateRoom ? '閉じる' : '＋ 新しい部屋を作る'}
          </button>
        </div>

        {showCreateRoom && (
          <div style={{ padding: 14, background: '#fafaf8', borderBottom: '1px solid #e6e6e2' }}>
            <div style={{ fontWeight: 700, fontSize: '0.85rem', marginBottom: 8 }}>新規ルーム作成（野球以外の話題もOK）</div>
            <input
              placeholder="ルーム名（例：アニメ・ゲーム雑談部屋、夜更かし組など）"
              value={newRoomTitle}
              onChange={e => setNewRoomTitle(e.target.value)}
              style={{ width: '100%', padding: 8, borderRadius: 4, border: '1px solid #ccc', boxSizing: 'border-box', marginBottom: 8, fontSize: '0.86rem' }}
            />
            <input
              placeholder="説明文（任意）"
              value={newRoomDesc}
              onChange={e => setNewRoomDesc(e.target.value)}
              style={{ width: '100%', padding: 8, borderRadius: 4, border: '1px solid #ccc', boxSizing: 'border-box', marginBottom: 8, fontSize: '0.86rem' }}
            />
            <button onClick={createRoom} style={{ padding: '7px 16px', background: '#2c3e50', color: '#fff', border: 'none', borderRadius: 4, fontSize: '0.84rem', cursor: 'pointer' }}>
              ルームを作成する
            </button>
          </div>
        )}

        <div style={{ display: 'flex', gap: 6, padding: '10px 14px', borderBottom: '1px solid #e6e6e2', overflowX: 'auto', background: '#fafaf8' }}>
          {rooms.map(r => (
            <button
              key={r.id}
              onClick={() => setSelectedRoom(r)}
              style={{
                padding: '6px 12px',
                borderRadius: 16,
                border: selectedRoom?.id === r.id ? '1px solid #2c3e50' : '1px solid #ccc',
                background: selectedRoom?.id === r.id ? '#2c3e50' : '#fff',
                color: selectedRoom?.id === r.id ? '#fff' : '#333',
                fontSize: '0.8rem',
                fontWeight: 600,
                whiteSpace: 'nowrap',
                cursor: 'pointer'
              }}
            >
              {r.title}
            </button>
          ))}
        </div>

        {selectedRoom && (
          <div>
            <div style={{ padding: '8px 16px', background: '#f8fafc', borderBottom: '1px solid #eee', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', color: '#555' }}>{selectedRoom.description || selectedRoom.title}</span>
              <button onClick={() => loadRoomMessages(selectedRoom.id)} style={{ padding: '2px 8px', fontSize: '0.74rem', background: '#fff', border: '1px solid #ccc', borderRadius: 4, cursor: 'pointer' }}>更新</button>
            </div>

            <div style={{ padding: 14, maxHeight: 340, overflowY: 'auto' }}>
              {roomMessages.length === 0 ? (
                <p style={{ color: '#999', fontSize: '0.84rem', textAlign: 'center' }}>まだメッセージがありません。</p>
              ) : roomMessages.map(m => (
                <div key={m.id} style={{ marginBottom: 12, paddingBottom: 10, borderBottom: '1px solid #f4f4f0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: '#666', marginBottom: 3 }}>
                    <strong style={{ color: m.user_id === user.id ? '#2e6f40' : '#222' }}>{m.author_name}</strong>
                    <span>{fmtTime(m.created_at)}</span>
                  </div>
                  <div style={{ fontSize: '0.88rem', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{m.content}</div>
                </div>
              ))}
            </div>

            <div style={{ padding: 12, borderTop: '1px solid #e6e6e2', display: 'flex', gap: 8, background: '#fafaf8' }}>
              <input
                placeholder="メッセージを入力..."
                value={roomMsgText}
                onChange={e => setRoomMsgText(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') postRoomMessage(); }}
                style={{ flex: 1, padding: '8px 10px', border: '1px solid #ccc', borderRadius: 4, fontSize: '0.88rem' }}
              />
              <button onClick={postRoomMessage} style={{ padding: '8px 16px', background: '#2c3e50', color: '#fff', border: 'none', borderRadius: 4, fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer' }}>
                送信
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }
  const activeChatMessages = dmList.filter(
    m =>
      (m.sender_id === user.id && m.receiver_id === targetUserId) ||
      (m.sender_id === targetUserId && m.receiver_id === user.id)
  );

  return (
    <div style={{ background: '#fff', border: '1px solid #dcdcd8', borderRadius: 6, overflow: 'hidden' }}>
      <div style={{ padding: '10px 16px', background: '#efefec', borderBottom: '1px solid #dcdcd8', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '0.9rem', fontWeight: 700 }}>プライベートチャット（1対1）</span>
        <button onClick={loadDMs} style={{ padding: '3px 10px', fontSize: '0.76rem', background: '#fff', border: '1px solid #ccc', borderRadius: 4, cursor: 'pointer' }}>更新</button>
      </div>

      {otherUsers.length === 0 ? (
        <p style={{ padding: 20, color: '#777', fontSize: '0.86rem' }}>
          まだ他に登録しているプレイヤー・監督がいません。他の人が参加すると相手を選んで個別に会話できます。
        </p>
      ) : (
        <div>
          <div style={{ padding: 12, background: '#fafaf8', borderBottom: '1px solid #e6e6e2' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 700, display: 'block', marginBottom: 4 }}>送信相手を選択</label>
            <select
              value={targetUserId}
              onChange={e => setTargetUserId(e.target.value)}
              style={{ width: '100%', padding: 8, borderRadius: 4, border: '1px solid #ccc', fontSize: '0.88rem' }}
            >
              {otherUsers.map(u => (
                <option key={u.userId} value={u.userId}>{u.label}</option>
              ))}
            </select>
          </div>

          <div style={{ padding: 14, maxHeight: 320, overflowY: 'auto' }}>
            {activeChatMessages.length === 0 ? (
              <p style={{ color: '#999', fontSize: '0.84rem', textAlign: 'center' }}>まだメッセージ履歴がありません。</p>
            ) : activeChatMessages.map(m => {
              const isMine = m.sender_id === user.id;
              return (
                <div key={m.id} style={{ marginBottom: 10, textAlign: isMine ? 'right' : 'left' }}>
                  <div style={{ fontSize: '0.74rem', color: '#777', marginBottom: 2 }}>
                    {isMine ? '自分' : m.sender_name} ・ {fmtTime(m.created_at)}
                  </div>
                  <div style={{ display: 'inline-block', padding: '8px 12px', borderRadius: 8, background: isMine ? '#2c3e50' : '#f0f0ec', color: isMine ? '#fff' : '#222', fontSize: '0.88rem', textAlign: 'left', maxWidth: '80%', whiteSpace: 'pre-wrap' }}>
                    {m.content}
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ padding: 12, borderTop: '1px solid #e6e6e2', display: 'flex', gap: 8, background: '#fafaf8' }}>
            <input
              placeholder="プライベートメッセージを入力..."
              value={dmText}
              onChange={e => setDmText(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') sendDM(); }}
              style={{ flex: 1, padding: '8px 10px', border: '1px solid #ccc', borderRadius: 4, fontSize: '0.88rem' }}
            />
            <button onClick={sendDM} style={{ padding: '8px 16px', background: '#2c3e50', color: '#fff', border: 'none', borderRadius: 4, fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer' }}>
              送信
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
