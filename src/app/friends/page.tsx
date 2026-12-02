"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
type Person = { id: string; name: string; avatarUrl: string | null; bio?: string | null };
type RequestRow = { id: string; sender: Person; receiver: Person; createdAt: string };
export default function FriendsPage() {
  const [incoming,setIncoming]=useState<RequestRow[]>([]);
  const [outgoing,setOutgoing]=useState<RequestRow[]>([]);
  const [friends,setFriends]=useState<Person[]>([]);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState("");
  const load=useCallback(async()=>{
    const [requestsResponse,friendsResponse]=await Promise.all([fetch("/api/friend-requests"),fetch("/api/friends")]);
    const [requestsData,friendsData]=await Promise.all([requestsResponse.json(),friendsResponse.json()]);
    if(!requestsResponse.ok||!friendsResponse.ok) throw new Error(requestsData.error||friendsData.error||"Could not load connections");
    setIncoming(requestsData.incoming||[]); setOutgoing(requestsData.outgoing||[]); setFriends(friendsData.friends||[]);
  },[]);
  useEffect(()=>{void load().catch(e=>setError(e.message||"Could not load connections"));},[load]);
  async function respond(id:string,action:"accept"|"reject"){
    setBusy(id);setError("");
    try { const response=await fetch("/api/friend-requests/"+id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({action})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Request failed");await load(); }
    catch(e){setError(e instanceof Error?e.message:"Request failed");}finally{setBusy("");}
  }
  return <main className="chat-shell"><header className="chat-header"><Link href="/dashboard" className="chat-brand">Janta<span>Net</span></Link><nav><Link href="/feed">Feed</Link><Link href="/chat">Messages</Link><Link href="/notifications">Notifications</Link><Link href="/profile">Profile</Link></nav></header>
    <section className="chat-layout"><aside className="chat-sidebar"><div className="chat-side-title"><div><small>YOUR COMMUNITY</small><h1>Friends</h1></div></div><p className="chat-empty-small">Friend requests must be accepted before private messaging becomes available.</p><Link href="/chat" className="chat-list-item">Find people</Link></aside>
    <section className="chat-main"><div className="chat-conversation-head"><div><strong>Friend requests</strong><small>{incoming.length} waiting for your response</small></div></div>
      <div className="chat-messages">{incoming.map(row=><div className="chat-search-person" key={row.id}><span className="chat-avatar">{row.sender.name.slice(0,1).toUpperCase()}</span><span><strong>{row.sender.name}</strong><small>Wants to connect with you</small></span><button disabled={busy===row.id} onClick={()=>void respond(row.id,"accept")}>Accept</button><button disabled={busy===row.id} onClick={()=>void respond(row.id,"reject")}>Decline</button></div>)}{!incoming.length&&<p className="chat-empty-small">No pending friend requests.</p>}</div>
      <div className="chat-conversation-head"><div><strong>Sent requests</strong><small>Waiting for acceptance</small></div></div><div className="chat-messages">{outgoing.map(row=><div className="chat-search-person" key={row.id}><span className="chat-avatar">{row.receiver.name.slice(0,1).toUpperCase()}</span><span><strong>{row.receiver.name}</strong><small>Request sent</small></span></div>)}{!outgoing.length&&<p className="chat-empty-small">No outgoing requests.</p>}</div>
      <div className="chat-conversation-head"><div><strong>Your friends</strong><small>{friends.length} connections</small></div></div><div className="chat-messages">{friends.map(person=><div className="chat-search-person" key={person.id}><span className="chat-avatar">{person.name.slice(0,1).toUpperCase()}</span><span><strong>{person.name}</strong><small>{person.bio||"JantaNet friend"}</small></span><Link href="/chat">Message</Link></div>)}{!friends.length&&<p className="chat-empty-small">Your accepted friends will appear here.</p>}</div>
    </section></section>{error&&<p className="chat-error" role="alert">{error}</p>}</main>;
}
