// Shown for any address that doesn't exist: a quiet snowy night, a fallen ornament, and the
// two places a visitor most likely wanted.

import { Backdrop } from "../components/Backdrop.tsx";
import { BaubleIcon } from "../components/Bauble.tsx";
import { Snow } from "../components/Snow.tsx";

export function NotFoundPage() {
  return (
    <main className="not-found-page">
      <Backdrop />
      <Snow flakes={60} />

      <section>
        <div className="fallen" aria-hidden="true">
          <BaubleIcon kind="praise" size={54} />
          <i />
        </div>
        <p className="eyebrow">Page not found</p>
        <h1>404</h1>
        <p className="lead">This ornament seems to have fallen off the tree.</p>
        <p>There's nothing at this address, but the tree is still lit.</p>
        <nav>
          <a className="primary" href="/">
            See the tree
          </a>
          <a className="ghost" href="/add">
            Add your ornament
          </a>
        </nav>
      </section>
    </main>
  );
}
