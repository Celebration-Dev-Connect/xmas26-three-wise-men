// The staff page: read each new post, then put it on the tree or remove it.

import { useState } from "react";
import { api, type Post, type Status } from "../api.ts";
import { BaubleIcon } from "../components/Bauble.tsx";
import { KINDS } from "../kinds.ts";
import { usePolling } from "../usePolling.ts";

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

function PostCard({ post, children }: { post: Post; children: React.ReactNode }) {
  return (
    <li className="staff-card">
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

export function StaffPage() {
  const { data: posts, refresh } = usePolling(() => api.listAll());
  const [busyId, setBusyId] = useState<number | null>(null);

  async function change(post: Post, status: Status) {
    setBusyId(post.id);
    try {
      await api.setStatus(post.id, status);
      await refresh();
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
          <p className="eyebrow">Staff</p>
          <h1>Light the Tree</h1>
        </div>
        <nav>
          <a href="/">Big screen</a>
          <a href="/add">Phone page</a>
        </nav>
      </header>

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
        <h2>Waiting for you</h2>
        {waiting.length === 0 && <p className="empty">Nothing waiting. New posts show up here on their own.</p>}
        <ul>
          {waiting.map((post) => (
            <PostCard key={post.id} post={post}>
              <button className="approve" disabled={busyId === post.id} onClick={() => change(post, "approved")}>
                Put on tree
              </button>
              <button disabled={busyId === post.id} onClick={() => change(post, "rejected")}>
                Remove
              </button>
            </PostCard>
          ))}
        </ul>
      </section>

      <section>
        <h2>On the tree</h2>
        <ul>
          {onTree.map((post) => (
            <PostCard key={post.id} post={post}>
              <button disabled={busyId === post.id} onClick={() => change(post, "rejected")}>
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
                <button disabled={busyId === post.id} onClick={() => change(post, "pending")}>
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
