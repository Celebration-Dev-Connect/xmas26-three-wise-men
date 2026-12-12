// The big lobby screen. The tree is the centrepiece, with the QR code wrapped as a gift at its
// base; one message at a time shows on its right.

import { useEffect, useRef, useState } from "react";
import { api } from "../api.ts";
import { Backdrop } from "../components/Backdrop.tsx";
import { BaubleIcon } from "../components/Bauble.tsx";
import { Snow } from "../components/Snow.tsx";
import { Tree } from "../components/Tree.tsx";
import { KINDS } from "../kinds.ts";
import { usePolling } from "../usePolling.ts";

const SHOW_EACH_MS = 8000; // how long each message stays up
const PAUSE_MS = 2500; // the quiet gap before the next one

export function TreePage() {
  const { data } = usePolling(() => api.listApproved());
  const posts = data ?? [];
  const [featuredId, setFeaturedId] = useState<number | null>(null);
  const [pausing, setPausing] = useState(false); // true during the gap between two messages
  const [stopped, setStopped] = useState(false); // someone asked the messages to stop changing
  const seenIds = useRef<Set<number> | null>(null);

  // A newly approved ornament jumps the queue, so its author sees it right away.
  useEffect(() => {
    if (!data) return;
    const ids = new Set(data.map((p) => p.id));
    const fresh = seenIds.current ? data.filter((p) => !seenIds.current!.has(p.id)) : [];
    seenIds.current = ids;
    if (fresh.length > 0) {
      setFeaturedId(fresh[fresh.length - 1]!.id);
      setPausing(false);
    }
    else if (featuredId === null || !ids.has(featuredId)) setFeaturedId(data[0]?.id ?? null);
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Otherwise: show a message for a while, pause with nothing lit, then show the next one.
  useEffect(() => {
    if (posts.length < 2 || stopped) return;
    const timer = pausing
      ? setTimeout(() => {
          const at = posts.findIndex((p) => p.id === featuredId);
          setFeaturedId(posts[(at + 1) % posts.length]!.id);
          setPausing(false);
        }, PAUSE_MS)
      : setTimeout(() => setPausing(true), SHOW_EACH_MS);
    return () => clearTimeout(timer);
  }, [featuredId, pausing, posts.length, stopped]); // eslint-disable-line react-hooks/exhaustive-deps

  const featured = posts.find((p) => p.id === featuredId) ?? null;
  const postUrl = `${window.location.origin}/add`;

  return (
    <main className="tree-page">
      <Backdrop />
      <Snow flakes={90} />

      <h1 className="visually-hidden">Light the Tree</h1>

      <aside className="about">
        {/* A phone has nothing to scan with, and a keyboard can't scan either, so both get a plain
            link. On a big screen it stays out of sight until someone tabs to it. */}
        <a className="primary add-link" href="/add">
          Add your ornament
        </a>
        {posts.length > 1 && (
          <button type="button" className="pause-button" aria-pressed={stopped} onClick={() => setStopped(!stopped)}>
            {stopped ? "Play messages" : "Pause messages"}
          </button>
        )}
      </aside>

      <div className="tree-wrap">
        <Tree posts={posts} featuredId={pausing ? null : featuredId} qrUrl={postUrl} />
      </div>

      {/* For screen readers: every message at once, instead of one card that keeps changing. */}
      <section className="visually-hidden" aria-label="Messages on the tree">
        {posts.length === 0 ? (
          <p>No ornaments yet. Be the first to hang one.</p>
        ) : (
          <ul>
            {posts.map((post) => (
              <li key={post.id}>
                {KINDS[post.kind].label}: {post.message}
                {post.name && ` — ${post.name}`}
              </li>
            ))}
          </ul>
        )}
      </section>

      <aside className="now-showing" aria-hidden="true">
        {featured ? (
          <blockquote key={featured.id} className={pausing ? "featured is-leaving" : "featured"} style={{ "--kind": KINDS[featured.kind].color } as React.CSSProperties}>
            <span className="kind-tag">
              <BaubleIcon kind={featured.kind} size={20} />
              {KINDS[featured.kind].label}
            </span>
            <p>{featured.message}</p>
            {featured.name && <footer>{featured.name}</footer>}
            {posts.length > 1 && <i className="timer" style={{ animationDuration: `${SHOW_EACH_MS}ms` }} />}
          </blockquote>
        ) : (
          <div className="featured is-empty">
            <p>Be the first to hang an ornament.</p>
          </div>
        )}
      </aside>
    </main>
  );
}
