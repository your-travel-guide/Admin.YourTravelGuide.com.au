import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in" };

const REASONS: Record<string, string> = {
  expired: "Your session has ended. Sign in again.",
  "signed-out": "You've been signed out.",
  "password-changed": "Password changed. Sign in with your new password.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reason?: string }> }) {
  const { next, reason } = await searchParams;
  return (
    <main className="login">
      <div className="login-card">
        <div className="brand brand-lg">
          <span className="brand-mark" aria-hidden="true">Y</span>
          <span>
            YourTravelGuide <b>Admin</b>
          </span>
        </div>
        {reason && REASONS[reason] && <p className="form-msg is-info">{REASONS[reason]}</p>}
        <LoginForm next={next ?? ""} />
      </div>
    </main>
  );
}
