"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
type NotificationItem = { id: string; type: string; title: string; body: string; link: string | null; readAt: string | null; createdAt: string };
export default function NotificationsPage() {
  const [items,setItems]=useState<NotificationItem[]>([]);
  const [unread,setUnread]=useState(0);
  const [error,setError]=useState("");
  const load=useCallback(async()=>{
    const response=await fetch("/api/notifications");
    const data=await response.json();
    if(!response.ok) throw new Error(data.error||"Notifications could not be loaded");
    setItems(data.notifications||[]);setUnread(data.unreadCount||0);
  },[]);
  useEffect(()=>{void load().catch(e=>setError(e instanceof Error?e.message:"Could not load notifications"));},[load]);
  async function markAllRead(){
    const response=await fetch("/api/notifications",{method:"PATCH"});
    const data=await response.json();
    if(!response.ok){setError(data.error||"Could not mark notifications read");return;}
    await load();
  }
  return <main className="chat-shell"><header className="chat-header"><Link href="/dashboard" className="chat-brand">Janta<span>Net</span></Link><nav><Link href="/feed">Feed</Link><Link href="/friends">Friends</Link><Link href="/chat">Messages</Link><Link href="/profile">Profile</Link></nav></header>
    <section className="chat-layout"><aside className="chat-sidebar"><div className="chat-side-title"><div><small>YOUR UPDATES</small><h1>Notifications</h1></div></div><p className="chat-empty-small">{unread} unread notifications</p><button onClick={()=>void markAllRead()} disabled={!unread}>Mark all as read</button></aside>
    <section className="chat-main"><div className="chat-conversation-head"><div><strong>Recent activity</strong><small>Friend requests and social updates</small></div></div><div className="chat-messages">{items.map(item=><article className="chat-search-person" key={item.id}><span className="chat-avatar">{item.title.slice(0,1).toUpperCase()}</span><span><strong>{item.title}</strong><small>{item.body}</small><small>{new Date(item.createdAt).toLocaleString()}</small></span>{item.link&&<Link href={item.link}>Open</Link>}{!item.readAt&&<span aria-label="Unread">●</span>}</article>)}{!items.length&&<p className="chat-empty-small">You are all caught up.</p>}</div></section></section>{error&&<p className="chat-error" role="alert">{error}</p>}</main>;
}
