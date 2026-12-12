// The phone page: a guest picks praise, thanks or prayer, writes a few words, and sends it.

import { useState, type FormEvent } from "react";
import { api, MAX_EMAIL, MAX_MESSAGE, MAX_NAME, type Kind } from "../api.ts";
import { BaubleIcon } from "../components/Bauble.tsx";
import { Snow } from "../components/Snow.tsx";
import { KIND_ORDER, KINDS } from "../kinds.ts";
import { checkPost } from "../validation.ts";

export function PostPage() {
  const [kind, setKind] = useState<Kind>("thanks");
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function send(event: FormEvent) {
    event.preventDefault();
    // Check it here first, so a guest sees what to fix without waiting for the server.
    const checked = checkPost({ kind, message, name, email });
    if (!checked.ok) {
      setError(checked.error);
      return;
    }
    setSending(true);
    setError("");
    try {
      await api.createPost(checked.post);
      setSent(true);
      setMessage("");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "That didn't send. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="post-page">
      <Snow flakes={26} />

      <div className="hanger" aria-hidden="true">
        <i />
        <BaubleIcon kind={kind} size={sent ? 84 : 58} />
      </div>

      {sent ? (
        <div className="sent">
          <h1>Thank you</h1>
          <p>Your ornament is on its way to the tree. Watch for it on the big screen in a moment.</p>
          <button type="button" className="primary" onClick={() => setSent(false)}>
            Add another
          </button>
        </div>
      ) : (
        <>
          <header>
            <p className="eyebrow">Christmas Eve</p>
            <h1>Light the Tree</h1>
            <p className="lead">Hang an ornament on the tree in the lobby.</p>
          </header>

          <form onSubmit={send}>
            <div className="kind-picker" role="radiogroup" aria-label="What kind of ornament?">
              {KIND_ORDER.map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={kind === option}
                  className={kind === option ? "kind is-chosen" : "kind"}
                  style={{ "--kind": KINDS[option].color } as React.CSSProperties}
                  onClick={() => setKind(option)}
                >
                  <BaubleIcon kind={option} size={30} />
                  {KINDS[option].label}
                </button>
              ))}
            </div>

            <label>
              {KINDS[kind].prompt}
              <textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                maxLength={MAX_MESSAGE}
                rows={4}
                required
              />
              <span className="counter">
                {message.length}/{MAX_MESSAGE}
              </span>
            </label>

            <label>
              <span>
                Your first name <em>(optional)</em>
              </span>
              <input value={name} onChange={(event) => setName(event.target.value)} maxLength={MAX_NAME} autoComplete="given-name" />
            </label>

            <label>
              <span>
                Your email <em>(optional)</em>
              </span>
              <input
                type="email"
                inputMode="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                maxLength={MAX_EMAIL}
                autoComplete="email"
              />
              <span className="hint">Only staff can see this. It never appears on the screen.</span>
            </label>

            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="primary" disabled={sending || !message.trim()}>
              {sending ? "Sending…" : "Hang my ornament"}
            </button>
            <p className="note">A staff member reads each one before it goes on the screen.</p>
          </form>
        </>
      )}
    </main>
  );
}
