"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";

type Person = { id: string; name: string; avatarUrl: string | null; lastSeenAt?: string | null; bio?: string | null; lastReadAt?: string | null; lastDeliveredAt?: string | null; role?: string };
type Reaction = { id: string; messageId: string; userId: string; emoji: string };
type Message = { id: string; content: string; createdAt: string; editedAt?: string | null; deletedAt?: string | null; sender: Person; reactions?: Reaction[] };
type Conversation = { id: string; title: string | null; isGroup: boolean; members: Person[]; lastMessage: Message | null };

export default function ChatPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [active, setActive] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Person[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [groupTitle, setGroupTitle] = useState("");
  const [content, setContent] = useState("");
  const [editingId, setEditingId] = useState("");
  const [editDraft, setEditDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [currentUserId, setCurrentUserId] = useState("");
  const [friendIds, setFriendIds] = useState<string[]>([]);
  const [pendingIds, setPendingIds] = useState<string[]>([]);
  const [typingName, setTypingName] = useState("");
  const typingTimeout = useRef<ReturnType<typeof window.setTimeout> | null>(null);
  const activeConversation = conversations.find((conversation) => conversation.id === active);

  const loadConversations = useCallback(async () => {
    const response = await fetch("/api/conversations");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Chats load nahi hue");
    setConversations(data.conversations);
  }, []);

  const loadMessages = useCallback(async (conversationId: string) => {
    const response = await fetch("/api/conversations/" + conversationId + "/messages");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Messages load nahi hue");
    setMessages(data.messages);
  }, []);

  useEffect(() => {
    void fetch("/api/auth/me").then((response) => response.json()).then((data) => setCurrentUserId(data.user?.id || ""));
    loadConversations().catch((cause) => setError(cause instanceof Error ? cause.message : "Chats load nahi hue"));
    void Promise.all([fetch("/api/friends").then(r => r.json()), fetch("/api/friend-requests").then(r => r.json())]).then(([friendsData, requestsData]) => {
      setFriendIds((friendsData.friends || []).map((person: Person) => person.id));
      setPendingIds((requestsData.outgoing || []).map((row: { receiverId: string }) => row.receiverId));
    }).catch(() => undefined);
  }, [loadConversations]);

  useEffect(() => {
    setTypingName("");
    if (!active) { setMessages([]); return; }
    loadMessages(active).catch((cause) => setError(cause instanceof Error ? cause.message : "Messages load nahi hue"));
    const stream = new EventSource("/api/conversations/" + active + "/stream");
    stream.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.typing && payload.typing.userId !== currentUserId) {
          setTypingName(payload.typing.name);
          if (typingTimeout.current) window.clearTimeout(typingTimeout.current);
          typingTimeout.current = window.setTimeout(() => setTypingName(""), 2200);
        }
        if (payload.receipt) {
          void loadConversations().catch(() => undefined);
        }
        if (payload.message) {
          setMessages((current) => {
            const exists = current.some((message) => message.id === payload.message.id);
            return exists ? current.map((message) => message.id === payload.message.id ? payload.message : message) : [...current, payload.message];
          });
          void loadConversations().catch(() => undefined);
        }
      } catch { /* ignore malformed event */ }
    };
    stream.onerror = () => {
      // EventSource automatically reconnects when the connection is interrupted.
    };
    return () => stream.close();
  }, [active, currentUserId, loadMessages, loadConversations]);

  useEffect(() => {
    const heartbeat = () => { void fetch("/api/presence", { method: "POST" }).catch(() => undefined); };
    heartbeat();
    const interval = window.setInterval(heartbeat, 30000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      if (query.trim().length < 2) { setResults([]); return; }
      try {
        const response = await fetch("/api/users?q=" + encodeURIComponent(query.trim()));
        const data = await response.json();
        setResults(data.users || []);
      } catch { setResults([]); }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  async function removeGroupMember(conversationId: string, memberId: string) {\n    if (!window.confirm("Remove this member from the group?")) return;\n    const response = await fetch("/api/conversations/" + conversationId + "/members/" + memberId, { method: "DELETE" });\n    const data = await response.json();\n    if (!response.ok) { setError(data.error || "Member remove nahi hua"); return; }\n    await loadConversations();\n  }\n\n  async function sendFriendRequest(person: Person) {
    setError("");
    const response = await fetch("/api/friend-requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ recipientId: person.id }) });
    const data = await response.json();
    if (!response.ok) { setError(data.error || "Friend request send nahi hui"); return; }
    setPendingIds(ids => ids.includes(person.id) ? ids : [...ids, person.id]);
  }

  async function startChat(person: Person) {
    setError("");
    const response = await fetch("/api/conversations", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recipientId: person.id })
    });
    const data = await response.json();
    if (!response.ok) { setError(data.error || "Chat start nahi hua"); return; }
    await loadConversations();
    setActive(data.conversationId);
    setQuery(""); setResults([]); setSelectedIds([]);
  }

  async function createGroupChat() {
    setError("");
    const response = await fetch("/api/conversations", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recipientIds: selectedIds, title: groupTitle })
    });
    const data = await response.json();
    if (!response.ok) { setError(data.error || "Group chat create nahi hua"); return; }
    await loadConversations();
    setActive(data.conversationId);
    setSelectedIds([]); setGroupTitle(""); setQuery(""); setResults([]);
  }

  useEffect(() => {
    if (!active || !content.trim()) return;
    const timer = window.setTimeout(() => {
      void fetch("/api/conversations/" + active + "/typing", { method: "POST" }).catch(() => undefined);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [active, content]);

  async function saveEdit(messageId: string) {
    const response = await fetch("/api/messages/" + messageId, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: editDraft }) });
    const data = await response.json();
    if (!response.ok) { setError(data.error || "Message update nahi hua"); return; }
    setMessages(current => current.map(message => message.id === messageId ? data.message : message));
    setEditingId(""); setEditDraft("");
  }

  async function deleteMessage(messageId: string) {
    if (!window.confirm("Is message ko delete karna hai?")) return;
    const response = await fetch("/api/messages/" + messageId, { method: "DELETE" });
    const data = await response.json();
    if (!response.ok) { setError(data.error || "Message delete nahi hua"); return; }
    setMessages(current => current.map(message => message.id === messageId ? { ...message, content: "This message was deleted.", deletedAt: new Date().toISOString(), reactions: [] } : message));
  }

  async function toggleReaction(messageId: string, emoji: string) {
    const response = await fetch("/api/messages/" + messageId + "/reactions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ emoji }) });
    const data = await response.json();
    if (!response.ok) { setError(data.error || "Reaction save nahi hua"); return; }
    setMessages(current => current.map(message => message.id === messageId ? data.message : message));
  }
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!content.trim() || !active) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/conversations/" + active + "/messages", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Message send nahi hua");
      setMessages((current) => [...current, data.message]);
      setContent("");
      await loadConversations();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Message send nahi hua");
    } finally { setBusy(false); }
  }

  const conversationName = (conversation: Conversation) => conversation.isGroup
    ? (conversation.title || "Group chat")
    : (conversation.members.find((member) => member.id !== currentUserId)?.name || "Conversation");

  return (
    <main className="chat-shell">
      <header className="chat-header">
        <Link href="/dashboard" className="chat-brand">Janta<span>Net</span></Link>
        <nav><Link href="/feed">Feed</Link><Link href="/community">Groups</Link><Link href="/friends">Friends</Link><Link href="/notifications">Notifications</Link><Link href="/profile">Profile</Link></nav>
      </header>
      <section className="chat-layout">
        <aside className="chat-sidebar">
          <div className="chat-side-title"><div><small>YOUR CONNECTIONS</small><h1>Messages</h1></div><span className="chat-online-dot" /></div>
          <input className="chat-search" placeholder="Find people to chat..." value={query} onChange={(event) => setQuery(event.target.value)} />
          {results.length > 0 && (
            <>
              <div className="chat-search-results">
                {results.map((person) => (
                  <div className="chat-search-person" key={person.id}>
                    <span className="chat-avatar">{person.name.slice(0, 1).toUpperCase()}</span>
                    <span><strong>{person.name}</strong><small>JantaNet member</small></span>
                    {friendIds.includes(person.id) ? <button onClick={() => void startChat(person)}>Chat</button> : <button disabled={pendingIds.includes(person.id)} onClick={() => void sendFriendRequest(person)}>{pendingIds.includes(person.id) ? "Requested" : "Add Friend"}</button>}
                    <button className={selectedIds.includes(person.id) ? "picked" : ""} onClick={() => setSelectedIds((ids) => ids.includes(person.id) ? ids.filter((id) => id !== person.id) : [...ids, person.id])}>{selectedIds.includes(person.id) ? "Added" : "Add"}</button>
                  </div>
                ))}
              </div>
              <div className="chat-group-create">
                <input placeholder="Group name" value={groupTitle} onChange={(event) => setGroupTitle(event.target.value)} />
                <button disabled={selectedIds.length < 2 || groupTitle.trim().length < 2} onClick={() => void createGroupChat()}>Create group chat ({selectedIds.length})</button>
              </div>
            </>
          )}
          <div className="chat-list">
            {conversations.map((conversation) => (
              <button key={conversation.id} className={"chat-list-item " + (active === conversation.id ? "selected" : "")} onClick={() => setActive(conversation.id)}>
                <span className="chat-avatar">{conversationName(conversation).slice(0, 1).toUpperCase()}</span>
                <span className="chat-list-copy"><strong>{conversationName(conversation)}</strong><small>{conversation.lastMessage?.content || "Start a conversation"}</small></span>
              </button>
            ))}
            {!conversations.length && <p className="chat-empty-small">Search for a JantaNet member above to start your first chat.</p>}
          </div>
        </aside>
        <section className="chat-main">
          {activeConversation ? (
            <>
              <div className="chat-conversation-head">
                <span className="chat-avatar">{conversationName(activeConversation).slice(0, 1).toUpperCase()}</span>
                <div><strong>{conversationName(activeConversation)}</strong><small>{activeConversation.members.length} member{activeConversation.members.length === 1 ? "" : "s"}</small>{activeConversation.isGroup && <div className="chat-group-admin"><strong>Group members</strong>{activeConversation.members.map(member => <div key={member.id}><span>{member.name} {member.role === "ADMIN" ? "· Admin" : ""}</span>{activeConversation.members.some(m => m.id === currentUserId && m.role === "ADMIN") && member.id !== currentUserId && <button type="button" onClick={() => void removeGroupMember(activeConversation.id, member.id)}>Remove</button>}</div>)}</div>}{!activeConversation.isGroup && (() => { const other = activeConversation.members.find(member => member.id !== currentUserId); const seen = other?.lastSeenAt ? new Date(other.lastSeenAt).getTime() : 0; const online = seen > Date.now() - 90000; return <small>{online ? "● Online" : seen ? "Last seen " + new Date(seen).toLocaleString() : "Offline"}</small>; })()}{typingName && <small>{typingName} is typing…</small>}</div>
              </div>
              <div className="chat-messages">
                {messages.map((message) => (
                  <div key={message.id} className={"chat-message " + (message.sender.id === currentUserId ? "mine" : "")}>
                    <small>{message.sender.id === currentUserId ? "You" : message.sender.name}</small>
                    {editingId === message.id ? (
                      <div className="chat-edit-row">
                        <input value={editDraft} maxLength={4000} onChange={event => setEditDraft(event.target.value)} />
                        <button onClick={() => void saveEdit(message.id)} disabled={!editDraft.trim()}>Save</button>
                        <button onClick={() => setEditingId("")}>Cancel</button>
                      </div>
                    ) : <p>{message.content}</p>}
                    <time>{new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}{message.editedAt ? " · edited" : ""}</time>
                    {!message.deletedAt && <div className="chat-reactions">
                      {["👍", "❤️", "😂", "😮", "😢", "🔥"].map(emoji => {
                        const reactions = message.reactions || [];
                        const count = reactions.filter(reaction => reaction.emoji === emoji).length;
                        const mine = reactions.some(reaction => reaction.emoji === emoji && reaction.userId === currentUserId);
                        return <button key={emoji} className={mine ? "active" : ""} onClick={() => void toggleReaction(message.id, emoji)} aria-label={emoji + " reaction"}>{emoji}{count ? " " + count : ""}</button>;
                      })}
                    </div>}
                    {message.sender.id === currentUserId && !message.deletedAt && (
                      <div className="chat-message-tools">
                        <button onClick={() => { setEditingId(message.id); setEditDraft(message.content); }}>Edit</button>
                        <button onClick={() => void deleteMessage(message.id)}>Delete</button>
                      </div>
                    )}
                    {message.sender.id === currentUserId && activeConversation && (() => {
                      const other = activeConversation.members.find((member) => member.id !== currentUserId);
                      const deliveredAt = other?.lastDeliveredAt ? new Date(other.lastDeliveredAt).getTime() : 0;
                      const readAt = other?.lastReadAt ? new Date(other.lastReadAt).getTime() : 0;
                      const sentAt = new Date(message.createdAt).getTime();
                      return <small className="chat-receipt">{readAt >= sentAt ? "Seen" : deliveredAt >= sentAt ? "Delivered" : "Sent"}</small>;
                    })()}
                  </div>
                ))}
              </div>
              <form className="chat-compose" onSubmit={send}>
                <input value={content} onChange={(event) => setContent(event.target.value)} placeholder="Write a message..." maxLength={4000} />
                <button disabled={busy || !content.trim()}>{busy ? "Sending..." : "Send"}</button>
              </form>
            </>
          ) : (
            <div className="chat-welcome"><div className="chat-welcome-icon">✦</div><h2>Your conversations, together.</h2><p>Search for someone on JantaNet and start a private or group conversation.</p></div>
          )}
        </section>
      </section>
      {error && <p className="chat-error" role="alert">{error}</p>}
      <p className="chat-note">Friend requests must be accepted before private chats unlock. <Link href="/friends">Manage requests</Link> · Live message delivery is connected. If the network drops, chat automatically reconnects.</p>
    </main>
  );
}
