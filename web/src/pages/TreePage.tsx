// The big lobby screen. The tree is the centrepiece, with the QR code wrapped as a gift at its
// base; one message at a time shows on its right.

import { useEffect, useRef, useState } from "react";
import { api } from "../api.ts";
import { BaubleIcon } from "../components/Bauble.tsx";
import { Snow } from "../components/Snow.tsx";
import { Tree } from "../components/Tree.tsx";
import { KIND_ORDER, KINDS } from "../kinds.ts";
import { usePolling } from "../usePolling.ts";

const SHOW_EACH_MS = 8000; // how long each message stays up
const PAUSE_MS = 2500; // the quiet gap before the next one

export function TreePage() {
  const { data } = usePolling(() => api.listApproved());
  const posts = data ?? [];
  const [featuredId, setFeaturedId] = useState<number | null>(null);
  const [pausing, setPausing] = useState(false); // true during the gap between two messages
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
    if (posts.length < 2) return;
    const timer = pausing
      ? setTimeout(() => {
          const at = posts.findIndex((p) => p.id === featuredId);
          setFeaturedId(posts[(at + 1) % posts.length]!.id);
          setPausing(false);
        }, PAUSE_MS)
      : setTimeout(() => setPausing(true), SHOW_EACH_MS);
    return () => clearTimeout(timer);
  }, [featuredId, pausing, posts.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const featured = posts.find((p) => p.id === featuredId) ?? null;
  const postUrl = `${window.location.origin}/add`;

  return (
    <main className="tree-page">
      <Snow flakes={70} />

      <h1 className="visually-hidden">Light the Tree</h1>

      <aside className="about">
        <ul className="tally">
          {KIND_ORDER.map((kind) => (
            <li key={kind}>
              <BaubleIcon kind={kind} size={22} />
              <strong>{posts.filter((p) => p.kind === kind).length}</strong> {KINDS[kind].label.toLowerCase()}
            </li>
          ))}
        </ul>
        {/* On a phone there is nothing to scan with, so offer a plain link instead of the QR gift. */}
        <a className="primary add-link" href="/add">
          Add your ornament
        </a>
      </aside>

      <div className="tree-wrap">
        <Tree posts={posts} featuredId={pausing ? null : featuredId} qrUrl={postUrl} />
      </div>

      <aside className="now-showing" aria-live="polite">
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
