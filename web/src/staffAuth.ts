// Staff sign-in. Unlike the posts (still pretend, see api.ts), this talks to the real Python
// routes in app/staff.py, which check the email with Planning Center.
//
//   GET  /api/staff/me       → { name } when signed in, 401 when not
//   POST /api/staff/login    { email } → { name }, and the browser gets a sign-in cookie
//   POST /api/staff/logout   → signs out

export type StaffMember = { name: string };

/** Who is signed in, or null. */
export async function currentStaff(): Promise<StaffMember | null> {
  const res = await fetch("/api/staff/me", { credentials: "same-origin" });
  if (res.status === 401) return null;
  if (!res.ok) throw new Error("Couldn't check who is signed in. Try again.");
  return res.json();
}

/** Sign in with a staff email. Throws an Error with words to show the person. */
export async function signIn(email: string): Promise<StaffMember> {
  const res = await fetch("/api/staff/login", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim() }),
  });
  if (res.ok) return res.json();
  const body = await res.json().catch(() => null);
  const detail = body && typeof body.detail === "string" ? body.detail : "";
  throw new Error(detail || "Couldn't sign in. Try again.");
}

export async function signOut(): Promise<void> {
  await fetch("/api/staff/logout", { method: "POST", credentials: "same-origin" });
}
