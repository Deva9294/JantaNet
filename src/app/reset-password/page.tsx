import type { Metadata } from "next";
import Link from "next/link";
import ResetPasswordForm from "./reset-password-form";

export const metadata: Metadata = {
  title: "Reset password",
  description: "Choose a new password for your JantaNet account."
};

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  return (
    <main className="auth-page">
      <div className="auth-shell">
        <Link className="brand auth-brand" href="/"><span className="brand-mark">J</span><span>Janta<span className="gradient-text">Net</span></span></Link>
        <div className="auth-card">
          <h1>Choose a new password</h1>
          <p className="auth-subtitle">Your reset link is valid for 30 minutes and can only be used once.</p>
          <ResetPasswordForm token={token} />
        </div>
        <Link className="auth-back" href="/login">← Back to sign in</Link>
      </div>
    </main>
  );
}
