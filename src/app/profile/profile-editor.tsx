"use client";

import { FormEvent, useState } from "react";

export default function ProfileEditor({ initialName, initialBio }: { initialName: string; initialBio: string | null }) {
  const [name, setName] = useState(initialName);
  const [bio, setBio] = useState(initialBio || "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, bio: bio.trim() || null })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Profile save nahi hua.");
      setName(data.user.name);
      setBio(data.user.bio || "");
      setMessage("Profile successfully updated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Profile save nahi hua.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="profile-editor" onSubmit={save}>
    <h2>Edit your profile</h2>
    <label htmlFor="profile-name">Display name</label>
    <input id="profile-name" value={name} onChange={event => setName(event.target.value)} minLength={2} maxLength={60} required />
    <label htmlFor="profile-bio">About you</label>
    <textarea id="profile-bio" value={bio} onChange={event => setBio(event.target.value)} maxLength={280} placeholder="Write a short introduction..." />
    <div className="profile-editor-footer"><small>{bio.length}/280</small><button className="btn btn-primary" disabled={busy}>{busy ? "Saving..." : "Save profile"}</button></div>
    {message && <p className="profile-save-message" role="status">{message}</p>}
  </form>;
}
