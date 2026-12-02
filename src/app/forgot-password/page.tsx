import type { Metadata } from "next";
import Link from "next/link";
import ForgotPasswordForm from "./forgot-password-form";

export const metadata: Metadata = {
  title: "Forgot password",
  description: "Request a secure JantaNet password reset link."
};

export default function ForgotPasswordPage() {
  return (
    <main className="auth-page">
      <div className="auth-shell">
        <Link className="brand auth-brand" href="/"><span className="brand-mark">J</span><span>Janta<span className="gradient-text">Net</span></span></Link>
        <div className="auth-card">
          <h1>Forgot your password?</h1>
          <p className="auth-subtitle">Enter your account email and we’ll send a secure reset link if an account exists.</p>
          <ForgotPasswordForm />
        </div>
        <Link className="auth-back" href="/login">← Back to sign in</Link>
      </div>
    </main>
  );
}
