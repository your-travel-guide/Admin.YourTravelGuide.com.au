import type { Metadata } from "next";
import { api, type AdminUser } from "@/lib/api";
import { when } from "@/lib/format";
import { changePassword, signOutEverywhere } from "@/app/actions";
import { ActionForm, Submit } from "@/components/ActionForm";

export const metadata: Metadata = { title: "My account" };

export default async function AccountPage() {
  const { user } = await api<{ user: AdminUser }>("/api/admin/auth/me");
  return (
    <>
      <header className="page-head">
        <div>
          <h1>My account</h1>
          <p className="muted">
            {user.displayName} · {user.email} · account created {when(user.createdAt)}
          </p>
        </div>
      </header>

      <section className="panel narrow">
        <div className="panel-head">
          <h2>Change password</h2>
        </div>
        <ActionForm action={changePassword} className="stack">
          <label className="field">
            <span>Current password</span>
            <input name="currentPassword" type="password" required autoComplete="current-password" />
          </label>
          <label className="field">
            <span>New password</span>
            <input name="newPassword" type="password" required minLength={12} autoComplete="new-password" />
            <small className="muted">At least 12 characters. A short sentence is easier to remember than symbols.</small>
          </label>
          <label className="field">
            <span>Confirm new password</span>
            <input name="confirmPassword" type="password" required minLength={12} autoComplete="new-password" />
          </label>
          <div>
            <Submit pending="Changing…">Change password</Submit>
          </div>
          <p className="muted small">This signs you out on every device; sign in again with the new password.</p>
        </ActionForm>
      </section>

      <section className="panel narrow">
        <div className="panel-head">
          <h2>Sign out everywhere</h2>
        </div>
        <p className="muted">Ends every session for your account, on every browser and device, including this one.</p>
        <form action={signOutEverywhere}>
          <button type="submit" className="btn btn-danger">
            Sign out everywhere
          </button>
        </form>
      </section>
    </>
  );
}
