import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  Copy,
  DoorOpen,
  LogIn,
  MessageCircle,
  Pencil,
  Plus,
  Receipt,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatRupiah, formatShortDate } from '../lib/constants';
import {
  createFamilyRoom,
  deleteFamilyChatMessage,
  deleteFamilyRoom,
  joinFamilyRoomByCode,
  leaveFamilyRoom,
  renameFamilyRoom,
  sendFamilyChatMessage,
  syncOwnChatMessagesMembership,
} from '../lib/firestoreService';
import {
  BillReminder,
  ChatPresenceUser,
  FamilyChatMessage,
  FamilyChatRoom,
  TransactionItem,
} from '../types/finance';

interface FamilyChatViewProps {
  user: User;
  displayName: string;
  familyName: string;
  rooms: FamilyChatRoom[];
  selectedRoomId: string;
  onSelectRoom: (roomId: string) => void;
  transactions: TransactionItem[];
  reminders: BillReminder[];
}

function formatMessageTime(msg: FamilyChatMessage): string {
  if (!msg.createdAt || typeof msg.createdAt.toDate !== 'function') {
    return 'Baru saja';
  }
  const date = msg.createdAt.toDate();
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function formatMessageDay(msg: FamilyChatMessage): string {
  if (!msg.createdAt || typeof msg.createdAt.toDate !== 'function') {
    return 'Hari ini';
  }
  const date = msg.createdAt.toDate();
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function FamilyChatView({
  user,
  displayName,
  familyName,
  rooms,
  selectedRoomId,
  onSelectRoom,
  transactions,
  reminders,
}: FamilyChatViewProps) {
  const [newRoomName, setNewRoomName] = useState(`Obrolan ${familyName}`);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [roomBusy, setRoomBusy] = useState(false);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [roomInfo, setRoomInfo] = useState<string | null>(null);
  const [copiedRoomId, setCopiedRoomId] = useState<string | null>(null);

  const [renamingRoom, setRenamingRoom] = useState(false);
  const [renameInput, setRenameInput] = useState('');
  const [confirmRoomAction, setConfirmRoomAction] = useState<'delete' | 'leave' | null>(null);

  // Mobile toggle: show room list vs active chat stream
  const [mobileShowChat, setMobileShowChat] = useState(false);

  // Active room messages (Firestore onSnapshot)
  const [messages, setMessages] = useState<FamilyChatMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [chatText, setChatText] = useState('');
  const [sending, setSending] = useState(false);
  const [sharePickerOpen, setSharePickerOpen] = useState(false);

  // Live WebSocket presence & typing indicators
  const [wsConnected, setWsConnected] = useState(false);
  const [onlineMembers, setOnlineMembers] = useState<ChatPresenceUser[]>([]);
  const [typingPeers, setTypingPeers] = useState<Record<string, string>>({});

  const [fatalError, setFatalError] = useState<Error | null>(null);
  const [rulesPendingNotice, setRulesPendingNotice] = useState(false);
  const suppressRoomErrorRef = useRef<string | null>(null);
  const lastSyncedMembershipRef = useRef<string>('');
  const wsRef = useRef<WebSocket | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const lastTypingSentRef = useRef<boolean>(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === selectedRoomId) || rooms[0] || null,
    [rooms, selectedRoomId],
  );
  const activeRoomId = activeRoom?.id || '';

  useEffect(() => {
    if (!selectedRoomId && rooms[0]) {
      onSelectRoom(rooms[0].id);
    }
  }, [selectedRoomId, rooms, onSelectRoom]);

  // Firestore real-time messages listener (scoped to user.uid in memberUids)
  useEffect(() => {
    if (!activeRoomId) {
      setMessages([]);
      setMessagesLoading(false);
      return;
    }
    setMessagesLoading(true);
    const msgQuery = query(
      collection(db, 'familyRooms', activeRoomId, 'messages'),
      where('memberUids', 'array-contains', user.uid),
      limit(100),
    );
    const unsub = onSnapshot(
      msgQuery,
      (snap) => {
        const list: FamilyChatMessage[] = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FamilyChatMessage, 'id'>),
          }))
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
            const tb = b.createdAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
            return ta - tb;
          });
        setMessages(list);
        setMessagesLoading(false);
      },
      (error) => {
        setMessagesLoading(false);
        if (suppressRoomErrorRef.current === activeRoomId) {
          return;
        }
        const errCode = (error as { code?: string })?.code;
        if (errCode === 'permission-denied') {
          setRulesPendingNotice(true);
          return;
        }
        try {
          handleFirestoreError(error, OperationType.LIST, `familyRooms/${activeRoomId}/messages`);
        } catch (err) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );
    return unsub;
  }, [activeRoomId, user.uid]);

  // Sync memberUids on own messages when another family account joins or leaves
  useEffect(() => {
    if (!activeRoom || messages.length === 0) return;
    const targetMembers = [...activeRoom.memberUids].sort();
    const targetKey = `${activeRoom.id}:${targetMembers.join(',')}`;
    if (lastSyncedMembershipRef.current === targetKey) return;

    const outdatedIds = messages
      .filter((msg) => {
        if (msg.senderId !== user.uid) return false;
        const current = Array.isArray(msg.memberUids) ? [...msg.memberUids].sort() : [];
        return current.join(',') !== targetMembers.join(',');
      })
      .map((msg) => msg.id);

    if (outdatedIds.length === 0) {
      lastSyncedMembershipRef.current = targetKey;
      return;
    }
    lastSyncedMembershipRef.current = targetKey;
    void syncOwnChatMessagesMembership(activeRoom.id, outdatedIds).catch(() => {
      // Non-fatal background membership sync
    });
  }, [activeRoom, messages, user.uid]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, activeRoomId]);

  // WebSocket real-time presence & typing connection
  useEffect(() => {
    if (!activeRoomId) {
      setOnlineMembers([]);
      setTypingPeers({});
      setWsConnected(false);
      return;
    }

    let cancelled = false;
    let reconnectTimer: number | null = null;
    let reconnectAttempt = 0;

    async function connectSocket() {
      if (cancelled) return;
      try {
        const idToken = await user.getIdToken();
        if (cancelled) return;

        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const ws = new WebSocket(`${protocol}//${window.location.host}/ws/chat`);
        wsRef.current = ws;

        ws.onopen = () => {
          if (cancelled) {
            ws.close();
            return;
          }
          reconnectAttempt = 0;
          setWsConnected(true);
          ws.send(
            JSON.stringify({
              type: 'auth',
              idToken,
              roomId: activeRoomId,
              displayName: displayName || user.email || 'Anggota Keluarga',
            }),
          );
        };

        ws.onmessage = (event) => {
          try {
            const payload = JSON.parse(String(event.data)) as {
              type?: string;
              roomId?: string;
              members?: ChatPresenceUser[];
              uid?: string;
              displayName?: string;
              isTyping?: boolean;
            };
            if (payload.roomId && payload.roomId !== activeRoomId) return;
            if (payload.type === 'presence:state' && Array.isArray(payload.members)) {
              setOnlineMembers(payload.members);
            } else if (payload.type === 'typing:update' && payload.uid) {
              setTypingPeers((prev) => {
                const next = { ...prev };
                if (payload.isTyping) {
                  next[payload.uid as string] = payload.displayName || 'Anggota';
                } else {
                  delete next[payload.uid as string];
                }
                return next;
              });
            }
          } catch {
            // ignore malformed ws frames
          }
        };

        ws.onclose = () => {
          setWsConnected(false);
          if (wsRef.current === ws) {
            wsRef.current = null;
          }
          if (!cancelled) {
            reconnectAttempt += 1;
            const delay = Math.min(1500 * reconnectAttempt, 10_000);
            reconnectTimer = window.setTimeout(() => {
              void connectSocket();
            }, delay);
          }
        };

        ws.onerror = () => {
          // handled by onclose reconnect
        };
      } catch {
        setWsConnected(false);
      }
    }

    void connectSocket();

    return () => {
      cancelled = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setOnlineMembers([]);
      setTypingPeers({});
      setWsConnected(false);
    };
  }, [activeRoomId, displayName, user]);

  function emitTyping(isTyping: boolean) {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    if (lastTypingSentRef.current === isTyping) return;
    lastTypingSentRef.current = isTyping;
    ws.send(JSON.stringify({ type: 'typing', isTyping }));
  }

  function handleChatInputChange(val: string) {
    setChatText(val);
    if (!activeRoomId) return;
    if (val.trim().length > 0) {
      emitTyping(true);
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = window.setTimeout(() => {
        emitTyping(false);
      }, 2200);
    } else {
      emitTyping(false);
    }
  }

  async function handleCreateRoom(e: FormEvent) {
    e.preventDefault();
    if (!newRoomName.trim()) return;
    setRoomBusy(true);
    setRoomError(null);
    setRoomInfo(null);
    try {
      const createdId = await createFamilyRoom(user.uid, newRoomName.trim());
      onSelectRoom(createdId);
      setMobileShowChat(true);
      setRoomInfo(`Ruang baru dibuat. Bagikan kode ${createdId} ke akun keluarga lainnya.`);
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : 'Gagal membuat ruang obrolan.');
    } finally {
      setRoomBusy(false);
    }
  }

  async function handleJoinRoom(e: FormEvent) {
    e.preventDefault();
    const cleaned = joinCodeInput.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!cleaned) return;

    const alreadyJoined = rooms.find((r) => r.id === cleaned);
    if (alreadyJoined) {
      onSelectRoom(alreadyJoined.id);
      setJoinCodeInput('');
      setMobileShowChat(true);
      setRoomError(null);
      setRoomInfo(`Anda sudah tergabung di ruang "${alreadyJoined.name}".`);
      return;
    }

    setRoomBusy(true);
    setRoomError(null);
    setRoomInfo(null);
    try {
      const joinedId = await joinFamilyRoomByCode(user.uid, cleaned);
      onSelectRoom(joinedId);
      setJoinCodeInput('');
      setMobileShowChat(true);
      setRoomInfo(`Berhasil bergabung ke ruang ${joinedId}.`);
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : 'Gagal bergabung ke ruang obrolan.');
    } finally {
      setRoomBusy(false);
    }
  }

  async function handleCopyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedRoomId(code);
      window.setTimeout(() => setCopiedRoomId(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleRenameRoomSubmit(e: FormEvent) {
    e.preventDefault();
    if (!activeRoom || !renameInput.trim()) return;
    setRoomBusy(true);
    try {
      await renameFamilyRoom(activeRoom.id, renameInput.trim());
      setRenamingRoom(false);
    } finally {
      setRoomBusy(false);
    }
  }

  async function handleConfirmRoomAction() {
    if (!activeRoom || !confirmRoomAction) return;
    setRoomBusy(true);
    setRoomError(null);
    suppressRoomErrorRef.current = activeRoom.id;
    try {
      if (confirmRoomAction === 'delete') {
        await deleteFamilyRoom(activeRoom.id);
      } else {
        await leaveFamilyRoom(activeRoom.id, user.uid);
      }
      setConfirmRoomAction(null);
      setMobileShowChat(false);
      onSelectRoom('');
    } catch (err) {
      suppressRoomErrorRef.current = null;
      setRoomError(err instanceof Error ? err.message : 'Gagal memperbarui ruang obrolan.');
    } finally {
      setRoomBusy(false);
    }
  }

  async function handleSendTextMessage(e: FormEvent) {
    e.preventDefault();
    if (!activeRoomId || !chatText.trim() || sending) return;
    const textToSend = chatText.trim();
    setSending(true);
    setChatText('');
    setRoomError(null);
    emitTyping(false);
    try {
      await sendFamilyChatMessage({
        roomId: activeRoomId,
        senderId: user.uid,
        senderName: displayName || user.email || 'Anggota Keluarga',
        text: textToSend,
        messageType: 'text',
        memberUids: activeRoom?.memberUids,
      });
    } catch (err) {
      setChatText(textToSend);
      setRoomError(err instanceof Error ? err.message : 'Gagal mengirim pesan.');
    } finally {
      setSending(false);
    }
  }

  async function handleShareFinancialItem(item: {
    title: string;
    category: string;
    amount: number;
    kindLabel: string;
  }) {
    if (!activeRoomId || sending) return;
    setSending(true);
    setSharePickerOpen(false);
    setRoomError(null);
    try {
      await sendFamilyChatMessage({
        roomId: activeRoomId,
        senderId: user.uid,
        senderName: displayName || user.email || 'Anggota Keluarga',
        text: `${item.kindLabel}: ${item.title}`,
        messageType: 'tx_share',
        sharedAmount: item.amount,
        sharedCategory: item.category,
        memberUids: activeRoom?.memberUids,
      });
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : 'Gagal membagikan rincian ke obrolan.');
    } finally {
      setSending(false);
    }
  }

  const recentShareTransactions = useMemo(
    () =>
      [...transactions]
        .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate))
        .slice(0, 6),
    [transactions],
  );

  const activeRemindersToShare = useMemo(
    () => reminders.filter((r) => r.isActive).slice(0, 5),
    [reminders],
  );

  const typingNames = Object.values(typingPeers);
  const isOwner = activeRoom?.ownerId === user.uid;

  if (fatalError) {
    throw fatalError;
  }

  return (
    <div className="space-y-4">
      {rulesPendingNotice && (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl px-4 py-3 text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
          Sinkronisasi ruang obrolan Firestore memerlukan pembaruan aturan keamanan <code className="font-mono">firestore.rules</code> di Firebase Console proyek Anda.
        </div>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left Column: Room Selector, Create & Join */}
        <section
          className={`lg:col-span-4 bg-surface border border-line rounded-xl p-4 sm:p-5 space-y-5 ${
            mobileShowChat && activeRoom ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="space-y-1 border-b border-line-subtle pb-3.5">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-brand shrink-0" />
              <h2 className="text-base font-semibold text-ink">Ruang Obrolan Keluarga</h2>
            </div>
            <p className="text-xs text-ink-subtle leading-relaxed">
              Buat ruang dan bagikan kodenya ke akun Google anggota keluarga lain untuk diskusi anggaran dan konfirmasi tagihan secara langsung.
            </p>
          </div>

          {/* Create Room */}
          <form onSubmit={handleCreateRoom} className="space-y-2">
            <label htmlFor="chat-create-room" className="block text-xs font-medium text-ink-muted">
              Buat Ruang Obrolan Baru
            </label>
            <div className="flex gap-2">
              <input
                id="chat-create-room"
                type="text"
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                maxLength={80}
                placeholder="Nama ruang keluarga..."
                className="flex-1 min-w-0 px-3 py-2 min-h-[42px] text-xs text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/30"
              />
              <button
                type="submit"
                disabled={roomBusy || !newRoomName.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[42px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Buat</span>
              </button>
            </div>
          </form>

          {/* Join by Code */}
          <form onSubmit={handleJoinRoom} className="space-y-2 pt-3 border-t border-line-subtle">
            <label htmlFor="chat-join-code" className="block text-xs font-medium text-ink-muted">
              Gabung Ruang dengan Kode
            </label>
            <div className="flex gap-2">
              <input
                id="chat-join-code"
                type="text"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                maxLength={64}
                placeholder="Contoh: FAM-8K4M2P9X"
                className="flex-1 min-w-0 px-3 py-2 min-h-[42px] text-xs font-mono uppercase text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/30"
              />
              <button
                type="submit"
                disabled={roomBusy || !joinCodeInput.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[42px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
              >
                <LogIn className="w-3.5 h-3.5 text-brand" />
                <span>Gabung</span>
              </button>
            </div>
          </form>

          {roomInfo && (
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400" role="status">
              {roomInfo}
            </p>
          )}
          {roomError && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
              {roomError}
            </p>
          )}

          {/* Room List */}
          <div className="space-y-2 pt-3 border-t border-line-subtle">
            <p className="text-xs font-semibold text-ink-muted">
              Ruang Anda ({rooms.length})
            </p>
            {rooms.length === 0 ? (
              <p className="text-xs text-ink-subtle py-4 text-center">
                Belum ada ruang obrolan. Buat ruang baru atau masukkan kode undangan dari anggota keluarga.
              </p>
            ) : (
              <div className="space-y-1.5">
                {rooms.map((room) => {
                  const selected = room.id === activeRoomId;
                  return (
                    <div
                      key={room.id}
                      className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border transition-colors ${
                        selected
                          ? 'bg-brand-soft border-brand/30'
                          : 'bg-surface border-line-subtle hover:bg-surface-hover'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectRoom(room.id);
                          setMobileShowChat(true);
                          setConfirmRoomAction(null);
                          setRenamingRoom(false);
                        }}
                        className="flex-1 min-w-0 text-left min-h-[40px]"
                      >
                        <p
                          className={`text-sm font-semibold truncate ${
                            selected ? 'text-brand-ink' : 'text-ink'
                          }`}
                        >
                          {room.name}
                        </p>
                        <p className="text-[11px] font-mono text-ink-subtle truncate">
                          {room.roomId} · {room.memberUids.length} akun
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyCode(room.roomId)}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-ink-subtle hover:text-ink hover:bg-surface transition-colors shrink-0"
                        aria-label={`Salin kode ${room.roomId}`}
                        title="Salin kode ruang"
                      >
                        {copiedRoomId === room.roomId ? (
                          <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Right Column: Live Chat Room */}
        <section
          className={`lg:col-span-8 bg-surface border border-line rounded-xl flex flex-col min-h-[540px] max-h-[76vh] overflow-hidden ${
            !mobileShowChat && activeRoom ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {!activeRoom ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
              <MessageCircle className="w-10 h-10 text-ink-subtle" />
              <div className="space-y-1 max-w-md">
                <h3 className="text-base font-semibold text-ink">
                  Mulai Obrolan Keluarga Lintas Akun
                </h3>
                <p className="text-xs sm:text-sm text-ink-subtle leading-relaxed">
                  Buat ruang obrolan baru di sebelah kiri lalu bagikan kode ruang ke pasangan atau anggota keluarga lain yang login dengan akun Google berbeda.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Room Header */}
              <div className="px-4 sm:px-5 py-3.5 border-b border-line flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowChat(false)}
                    className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-ink-muted hover:bg-surface-hover"
                    aria-label="Kembali ke daftar ruang"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="min-w-0">
                    {renamingRoom ? (
                      <form onSubmit={handleRenameRoomSubmit} className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={renameInput}
                          onChange={(e) => setRenameInput(e.target.value)}
                          maxLength={80}
                          className="px-2.5 py-1 text-sm text-ink bg-surface border border-line rounded-md"
                          autoFocus
                        />
                        <button
                          type="submit"
                          disabled={roomBusy}
                          className="px-2.5 py-1 text-xs font-medium text-white bg-brand rounded-md"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingRoom(false)}
                          className="px-2 py-1 text-xs text-ink-subtle hover:text-ink"
                        >
                          Batal
                        </button>
                      </form>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-sm sm:text-base font-semibold text-ink truncate">
                          {activeRoom.name}
                        </h3>
                        {isOwner && (
                          <button
                            type="button"
                            onClick={() => {
                              setRenameInput(activeRoom.name);
                              setRenamingRoom(true);
                            }}
                            className="p-1 text-ink-subtle hover:text-ink rounded"
                            aria-label="Ubah nama ruang"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-subtle">
                      <span className="font-mono">{activeRoom.roomId}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeRoom.memberUids.length} akun tergabung</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3 h-3 text-brand" />
                        {wsConnected
                          ? `${Math.max(onlineMembers.length, 1)} online`
                          : 'Menghubungkan live status...'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopyCode(activeRoom.roomId)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg"
                  >
                    {copiedRoomId === activeRoom.roomId ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Kode Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Salin Kode</span>
                      </>
                    )}
                  </button>

                  {isOwner ? (
                    <button
                      type="button"
                      onClick={() => setConfirmRoomAction('delete')}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-ink-subtle hover:text-red-600 dark:hover:text-red-400 hover:bg-surface-hover"
                      aria-label="Hapus ruang obrolan"
                      title="Hapus ruang obrolan"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRoomAction('leave')}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-ink-subtle hover:text-red-600 dark:hover:text-red-400 hover:bg-surface-hover"
                      aria-label="Keluar dari ruang"
                      title="Keluar dari ruang"
                    >
                      <DoorOpen className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Inline Confirmation Bar for Room Delete/Leave */}
              {confirmRoomAction && (
                <div className="px-4 sm:px-5 py-2.5 bg-surface-hover border-b border-line flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-ink font-medium">
                    {confirmRoomAction === 'delete'
                      ? 'Hapus ruang obrolan ini secara permanen?'
                      : 'Keluar dari ruang obrolan ini?'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmRoomAction(null)}
                      className="px-3 py-1.5 rounded-md border border-line bg-surface text-ink"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={roomBusy}
                      onClick={handleConfirmRoomAction}
                      className="px-3 py-1.5 rounded-md bg-red-600 text-white font-medium hover:bg-red-700"
                    >
                      {confirmRoomAction === 'delete' ? 'Ya, Hapus Ruang' : 'Ya, Keluar'}
                    </button>
                  </div>
                </div>
              )}

              {/* Online Members Strip */}
              {onlineMembers.length > 0 && (
                <div className="px-4 sm:px-5 py-2 border-b border-line-subtle bg-surface-hover/50 text-[11px] text-ink-subtle flex flex-wrap items-center gap-2">
                  <span className="font-medium text-ink-muted">Aktif di ruang:</span>
                  <span>
                    {onlineMembers
                      .map((m) => (m.uid === user.uid ? `${m.displayName} (Anda)` : m.displayName))
                      .join(' · ')}
                  </span>
                </div>
              )}

              {/* Message Feed */}
              <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-3">
                {messagesLoading ? (
                  <div className="space-y-3">
                    <div className="h-14 w-2/3 bg-surface-muted rounded-xl" />
                    <div className="h-14 w-1/2 ml-auto bg-surface-muted rounded-xl" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="py-12 text-center space-y-2">
                    <p className="text-sm font-medium text-ink">Belum ada pesan di ruang ini.</p>
                    <p className="text-xs text-ink-subtle max-w-md mx-auto">
                      Kirim sapaan pertama atau bagikan rincian tagihan & pengeluaran keluarga untuk dibahas bersama.
                    </p>
                  </div>
                ) : (
                  messages.map((msg, idx) => {
                    const isMine = msg.senderId === user.uid;
                    const prevMsg = idx > 0 ? messages[idx - 1] : null;
                    const dayLabel = formatMessageDay(msg);
                    const prevDayLabel = prevMsg ? formatMessageDay(prevMsg) : '';
                    const showDaySeparator = idx === 0 || dayLabel !== prevDayLabel;
                    const canDelete = isMine || isOwner;

                    return (
                      <div key={msg.id} className="space-y-2">
                        {showDaySeparator && (
                          <div className="text-center py-1">
                            <span className="text-[11px] text-ink-subtle">{dayLabel}</span>
                          </div>
                        )}

                        <div
                          className={`flex flex-col ${
                            isMine ? 'items-end' : 'items-start'
                          } gap-1`}
                        >
                          <div className="flex items-center gap-2 text-[11px] text-ink-subtle px-1">
                            <span className="font-medium text-ink-muted">
                              {isMine ? 'Anda' : msg.senderName}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatMessageTime(msg)}
                            </span>
                          </div>

                          <div
                            className={`group relative max-w-[85%] sm:max-w-[72%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                              isMine
                                ? 'bg-brand text-white'
                                : 'bg-surface-hover border border-line text-ink'
                            }`}
                          >
                            {msg.messageType === 'tx_share' && (
                              <div
                                className={`mb-1.5 pb-1.5 border-b ${
                                  isMine ? 'border-white/25' : 'border-line'
                                } flex items-center justify-between gap-4 text-xs`}
                              >
                                <span className="font-medium opacity-90">
                                  {msg.sharedCategory}
                                </span>
                                <span className="font-mono font-bold tabular-nums">
                                  {formatRupiah(msg.sharedAmount)}
                                </span>
                              </div>
                            )}
                            <p className="whitespace-pre-wrap break-words">{msg.text}</p>

                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => {
                                  void deleteFamilyChatMessage(activeRoom.id, msg.id).catch((err) => {
                                    setRoomError(
                                      err instanceof Error ? err.message : 'Gagal menghapus pesan.',
                                    );
                                  });
                                }}
                                className={`mt-1 inline-flex items-center gap-1 text-[10px] opacity-75 hover:opacity-100 ${
                                  isMine ? 'text-white/90' : 'text-ink-subtle hover:text-red-600 dark:hover:text-red-400'
                                }`}
                                aria-label="Hapus pesan"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Hapus</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Typing Indicator */}
              {typingNames.length > 0 && (
                <div className="px-4 sm:px-5 py-1.5 text-xs text-ink-subtle border-t border-line-subtle bg-surface-hover/40">
                  {typingNames.join(', ')} sedang mengetik...
                </div>
              )}

              {/* Quick Share Financial Item Drawer */}
              {sharePickerOpen && (
                <div className="px-4 sm:px-5 py-3 border-t border-line bg-surface-hover space-y-2.5 max-h-52 overflow-y-auto">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-ink">
                      Pilih Transaksi atau Pengingat Tagihan untuk Dibagikan
                    </p>
                    <button
                      type="button"
                      onClick={() => setSharePickerOpen(false)}
                      className="text-xs text-ink-subtle hover:text-ink"
                    >
                      Tutup
                    </button>
                  </div>

                  {recentShareTransactions.length === 0 && activeRemindersToShare.length === 0 ? (
                    <p className="text-xs text-ink-subtle">
                      Belum ada transaksi atau pengingat tagihan untuk dibagikan.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {activeRemindersToShare.map((rem) => (
                        <button
                          key={`rem-${rem.id}`}
                          type="button"
                          onClick={() =>
                            handleShareFinancialItem({
                              title: `${rem.title} (Tgl ${rem.dueDay})`,
                              category: rem.category,
                              amount: rem.amount,
                              kindLabel: 'Tagihan Rutin',
                            })
                          }
                          className="p-2.5 text-left rounded-lg border border-line bg-surface hover:bg-brand-soft/40 transition-colors"
                        >
                          <p className="text-xs font-semibold text-ink truncate">
                            Tagihan: {rem.title}
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-ink-subtle">
                            {rem.category} · {formatRupiah(rem.amount)}
                          </p>
                        </button>
                      ))}
                      {recentShareTransactions.map((tx) => (
                        <button
                          key={`tx-${tx.id}`}
                          type="button"
                          onClick={() =>
                            handleShareFinancialItem({
                              title: `${tx.description} (${formatShortDate(tx.transactionDate)})`,
                              category: tx.category,
                              amount: tx.amount,
                              kindLabel: tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
                            })
                          }
                          className="p-2.5 text-left rounded-lg border border-line bg-surface hover:bg-brand-soft/40 transition-colors"
                        >
                          <p className="text-xs font-semibold text-ink truncate">
                            {tx.description}
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-ink-subtle">
                            {tx.category} · {formatRupiah(tx.amount)}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Message Composer */}
              <form
                onSubmit={handleSendTextMessage}
                className="p-3 sm:p-4 border-t border-line flex items-center gap-2 bg-surface"
              >
                <button
                  type="button"
                  onClick={() => setSharePickerOpen((prev) => !prev)}
                  className={`min-h-[44px] min-w-[44px] px-3 flex items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition-colors shrink-0 ${
                    sharePickerOpen
                      ? 'bg-brand-soft border-brand/30 text-brand-ink'
                      : 'bg-surface border-line text-ink-muted hover:bg-surface-hover'
                  }`}
                  aria-label="Bagikan transaksi atau tagihan ke obrolan"
                  title="Bagikan transaksi atau tagihan"
                >
                  <Receipt className="w-4 h-4" />
                  <span className="hidden sm:inline">Bagikan Kas</span>
                </button>

                <input
                  type="text"
                  value={chatText}
                  onChange={(e) => handleChatInputChange(e.target.value)}
                  maxLength={800}
                  placeholder="Tulis pesan untuk keluarga..."
                  className="flex-1 min-w-0 px-3.5 py-2.5 min-h-[44px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/30"
                />

                <button
                  type="submit"
                  disabled={sending || !chatText.trim()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">Kirim</span>
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
