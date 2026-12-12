// The big lobby screen: the tree, one message at a time beside it, and a QR code to join in.

import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef, useState } from "react";
import { api } from "../api.ts";
import { Tree } from "../components/Tree.tsx";
import { KINDS } from "../kinds.ts";
import { usePolling } from "../usePolling.ts";

const SHOW_EACH_MS = 7000;

export function TreePage() {
  const { data } = usePolling(() => api.listApproved());
  const posts = data ?? [];
  const [featuredId, setFeaturedId] = useState<number | null>(null);
  const seenIds = useRef<Set<number> | null>(null);

  // A newly approved ornament jumps the queue, so its author sees it right away.
  useEffect(() => {
    if (!data) return;
    const ids = new Set(data.map((p) => p.id));
    const fresh = seenIds.current ? data.filter((p) => !seenIds.current!.has(p.id)) : [];
    seenIds.current = ids;
    if (fresh.length > 0) setFeaturedId(fresh[fresh.length - 1]!.id);
    else if (featuredId === null || !ids.has(featuredId)) setFeaturedId(data[0]?.id ?? null);
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Otherwise, move to the next ornament every few seconds.
  useEffect(() => {
    if (posts.length < 2) return;
    const timer = setTimeout(() => {
      const at = posts.findIndex((p) => p.id === featuredId);
      setFeaturedId(posts[(at + 1) % posts.length]!.id);
    }, SHOW_EACH_MS);
    return () => clearTimeout(timer);
  }, [featuredId, posts]);

  const featured = posts.find((p) => p.id === featuredId) ?? null;
  const postUrl = `${window.location.origin}/add`;

  return (
    <main className="tree-page">
      <div className="tree-wrap">
        <Tree posts={posts} featuredId={featuredId} />
      </div>

      <aside>
        <h1>Light the Tree</h1>
        <p className="count">
          {posts.length} {posts.length === 1 ? "ornament" : "ornaments"} of praise, thanks and prayer
        </p>

        {featured ? (
          <blockquote key={featured.id} className="featured" style={{ borderColor: KINDS[featured.kind].color }}>
            <span className="badge" style={{ background: KINDS[featured.kind].color }}>
              {KINDS[featured.kind].label}
            </span>
            <p>{featured.message}</p>
            {featured.name && <footer>{featured.name}</footer>}
          </blockquote>
        ) : (
          <p className="featured-empty">Be the first to hang an ornament.</p>
        )}

        <div className="join">
          <div className="qr">
            <QRCodeSVG value={postUrl} size={168} marginSize={2} />
          </div>
          <div>
            <strong>Add yours</strong>
            <p>Point your phone's camera here.</p>
          </div>
        </div>
      </aside>
    </main>
  );
}
