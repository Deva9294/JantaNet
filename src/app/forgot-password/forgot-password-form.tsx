"use client";

import { FormEvent, useState } from "react";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to request a reset link.");
      setMessage(data.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to request a reset link.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <label>Email address<input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required maxLength={254} placeholder="you@example.com" /></label>
      {message && <p role="status">{message}</p>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      <button className="btn btn-primary auth-submit" type="submit" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</button>
    </form>
  );
}
