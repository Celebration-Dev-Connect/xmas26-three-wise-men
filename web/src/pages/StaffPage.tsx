// The staff page: sign in with Planning Center, then read each new post and put it on the
// tree or remove it.

import { useEffect, useState } from "react";
import { api, type Post, type Status } from "../api.ts";
import { BaubleIcon } from "../components/Bauble.tsx";
import { Snow } from "../components/Snow.tsx";
import { KINDS } from "../kinds.ts";
import { currentStaff, signIn, signOut, type StaffMember } from "../staffAuth.ts";
import { usePolling } from "../usePolling.ts";

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/** What a screen reader says for a button, so "Remove" says which post it removes. */
const about = (action: string, post: Post) => `${action}: ${KINDS[post.kind].label} from ${post.name || "no name"}, “${post.message}”`;

const DONE: Record<Status, string> = {
  approved: "Put on the tree.",
  rejected: "Removed.",
  pending: "Moved back to waiting.",
};

function PostCard({ post, children }: { post: Post; children: React.ReactNode }) {
  return (
    <li className="staff-card" data-post-id={post.id}>
      <BaubleIcon kind={post.kind} size={26} />
      <div className="words">
        <p>{post.message}</p>
        <span className="meta">
          {KINDS[post.kind].label} · {post.name || "No name"} · {time(post.createdAt)}
          {post.email && ` · ${post.email}`}
        </span>
      </div>
      <div className="actions">{children}</div>
    </li>
  );
}

function SignIn({ onSignedIn }: { onSignedIn: (member: StaffMember) => void }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      onSignedIn(await signIn(email));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Couldn't sign in. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="post-page staff-signin">
      <Snow />
      <header>
        <p className="eyebrow">Staff</p>
        <h1>Sign in</h1>
        <p className="lead">Use the email on your Planning Center profile.</p>
      </header>
      <form onSubmit={submit} noValidate>
        <label>
          Email
          <input
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="primary" disabled={busy || !email.trim()}>
          {busy ? "Checking…" : "Sign in"}
        </button>
        <p className="note">Only staff in Planning Center can review posts.</p>
      </form>
    </main>
  );
}

export function StaffPage() {
  // undefined = still checking, null = not signed in
  const [member, setMember] = useState<StaffMember | null | undefined>(undefined);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    currentStaff()
      .then(setMember)
      .catch((error: Error) => setProblem(error.message));
  }, []);

  if (problem) return <main className="staff-page">{problem}</main>;
  if (member === undefined) return <main className="staff-page">Loading…</main>;
  if (member === null) return <SignIn onSignedIn={setMember} />;
  return (
    <Review
      member={member}
      onSignOut={async () => {
        await signOut();
        setMember(null);
      }}
    />
  );
}

function Review({ member, onSignOut }: { member: StaffMember; onSignOut: () => void }) {
  const { data: posts, refresh } = usePolling(() => api.listAll());
  const [busyId, setBusyId] = useState<number | null>(null);
  const [said, setSaid] = useState(""); // read out by screen readers after each action

  async function change(post: Post, status: Status, button: HTMLElement) {
    // The card is about to move to another list, taking the pressed button with it. Remember
    // its neighbour, so a keyboard user carries on from the same spot.
    const card = button.closest("li");
    const neighbour = (card?.nextElementSibling ?? card?.previousElementSibling)?.getAttribute("data-post-id");
    const heading = card?.closest("section, details")?.querySelector<HTMLElement>("h2, summary");
    setBusyId(post.id);
    try {
      await api.setStatus(post.id, status);
      await refresh();
      setSaid(`${DONE[status]} ${post.message}`);
      requestAnimationFrame(() => {
        const next = neighbour && document.querySelector<HTMLElement>(`[data-post-id="${neighbour}"] button`);
        (next || heading)?.focus();
      });
    } finally {
      setBusyId(null);
    }
  }

  if (!posts) return <main className="staff-page">Loading…</main>;

  const waiting = posts.filter((p) => p.status === "pending").reverse(); // oldest first
  const onTree = posts.filter((p) => p.status === "approved");
  const removed = posts.filter((p) => p.status === "rejected");

  return (
    <main className="staff-page">
      <header>
        <div>
          <p className="eyebrow">Staff · {member.name}</p>
          <h1>Light the Tree</h1>
        </div>
        <nav aria-label="Staff">
          <a href="/">Big screen</a>
          <a href="/add">Phone page</a>
          <button type="button" onClick={onSignOut}>
            Sign out
          </button>
        </nav>
      </header>

      <p className="visually-hidden" role="status">
        {said}
      </p>

      <dl className="stats">
        <div>
          <dt>Waiting</dt>
          <dd>{waiting.length}</dd>
        </div>
        <div>
          <dt>On the tree</dt>
          <dd>{onTree.length}</dd>
        </div>
        <div>
          <dt>Removed</dt>
          <dd>{removed.length}</dd>
        </div>
      </dl>

      <section>
        <h2 tabIndex={-1}>Waiting for you</h2>
        {waiting.length === 0 && <p className="empty">Nothing waiting. New posts show up here on their own.</p>}
        <ul>
          {waiting.map((post) => (
            <PostCard key={post.id} post={post}>
              <button
                className="approve"
                aria-label={about("Put on tree", post)}
                disabled={busyId === post.id}
                onClick={(event) => change(post, "approved", event.currentTarget)}
              >
                Put on tree
              </button>
              <button
                aria-label={about("Remove", post)}
                disabled={busyId === post.id}
                onClick={(event) => change(post, "rejected", event.currentTarget)}
              >
                Remove
              </button>
            </PostCard>
          ))}
        </ul>
      </section>

      <section>
        <h2 tabIndex={-1}>On the tree</h2>
        <ul>
          {onTree.map((post) => (
            <PostCard key={post.id} post={post}>
              <button
                aria-label={about("Take down", post)}
                disabled={busyId === post.id}
                onClick={(event) => change(post, "rejected", event.currentTarget)}
              >
                Take down
              </button>
            </PostCard>
          ))}
        </ul>
      </section>

      {removed.length > 0 && (
        <details>
          <summary>Removed ({removed.length})</summary>
          <ul>
            {removed.map((post) => (
              <PostCard key={post.id} post={post}>
                <button
                aria-label={about("Move back to waiting", post)}
                disabled={busyId === post.id}
                onClick={(event) => change(post, "pending", event.currentTarget)}
              >
                  Move back to waiting
                </button>
              </PostCard>
            ))}
          </ul>
        </details>
      )}
    </main>
  );
}
