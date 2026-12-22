import type { Metadata } from "next";
import { api, type AdminUser } from "@/lib/api";
import { ago, when } from "@/lib/format";
import { createUser, resetUserPassword, setUserActive } from "@/app/actions";
import { ActionForm, Submit } from "@/components/ActionForm";

export const metadata: Metadata = { title: "Users" };

export default async function UsersPage() {
  const [users, me] = await Promise.all([
    api<AdminUser[]>("/api/admin/users"),
    api<{ user: AdminUser }>("/api/admin/auth/me"),
  ]);

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Users</h1>
          <p className="muted">
            Everyone here can sign in to this admin site and change anything in it. Five wrong passwords lock an account for 15 minutes.
          </p>
        </div>
      </header>

      <section className="panel">
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Last sign-in</th>
              <th>Status</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className={!u.isActive ? "is-hidden" : undefined}>
                <td>
                  <b>{u.displayName}</b>
                  {u.id === me.user.id && <span className="flag">You</span>}
                </td>
                <td>{u.email}</td>
                <td title={when(u.lastLoginAt)}>{ago(u.lastLoginAt)}</td>
                <td>
                  {!u.isActive ? (
                    <span className="flag">Deactivated</span>
                  ) : u.lockoutUntil ? (
                    <span className="warn small">Locked until {when(u.lockoutUntil)}</span>
                  ) : (
                    <span className="ok small">Active</span>
                  )}
                </td>
                <td className="row-actions">
                  {u.id !== me.user.id && (
                    <>
                      <details className="reset">
                        <summary className="btn btn-ghost btn-sm">Reset password</summary>
                        <ActionForm action={resetUserPassword} className="reset-form" resetOnSuccess>
                          <input type="hidden" name="id" value={u.id} />
                          <input name="newPassword" type="password" minLength={12} required placeholder="New password (12+ characters)" autoComplete="new-password" />
                          <Submit variant="secondary" pending="Saving…">
                            Set password
                          </Submit>
                        </ActionForm>
                      </details>
                      <ActionForm
                        action={setUserActive}
                        inline
                        confirm={u.isActive ? `Deactivate ${u.displayName}? They'll be signed out straight away.` : undefined}
                      >
                        <input type="hidden" name="id" value={u.id} />
                        <input type="hidden" name="isActive" value={String(!u.isActive)} />
                        <Submit variant={u.isActive ? "danger" : "secondary"} pending="…">
                          {u.isActive ? "Deactivate" : "Reactivate"}
                        </Submit>
                      </ActionForm>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Add a user</h2>
        </div>
        <ActionForm action={createUser} className="grid-form" resetOnSuccess>
          <label className="field">
            <span>Name</span>
            <input name="displayName" required maxLength={100} />
          </label>
          <label className="field">
            <span>Email</span>
            <input name="email" type="email" required maxLength={256} autoComplete="off" />
          </label>
          <label className="field">
            <span>Temporary password</span>
            <input name="password" type="password" required minLength={12} autoComplete="new-password" />
          </label>
          <div className="field field-end">
            <Submit pending="Adding…">Add user</Submit>
          </div>
        </ActionForm>
      </section>
    </>
  );
}
