// The phone page: a guest picks praise, thanks or prayer, writes a few words, and sends it.

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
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
  const thanks = useRef<HTMLHeadingElement>(null);
  const messageBox = useRef<HTMLTextAreaElement>(null);
  const wasSent = useRef(false);

  // Keyboard and screen reader users: when the screen swaps, put them on the new content
  // (the "Thank you" heading, or the message box again) instead of leaving them nowhere.
  useEffect(() => {
    if (sent) thanks.current?.focus();
    else if (wasSent.current) messageBox.current?.focus();
    wasSent.current = sent;
  }, [sent]);

  // The three kinds work like radio buttons: Tab reaches the chosen one, arrow keys change it.
  function kindKey(event: KeyboardEvent<HTMLButtonElement>) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = KIND_ORDER[(KIND_ORDER.indexOf(kind) + step + KIND_ORDER.length) % KIND_ORDER.length]!;
    setKind(next);
    event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(`[data-kind="${next}"]`)?.focus();
  }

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
          <h1 ref={thanks} tabIndex={-1}>
            Thank you
          </h1>
          <p>Your ornament is on its way to the tree. Watch for it on the big screen in a moment.</p>
          <button type="button" className="primary" onClick={() => setSent(false)}>
            Add another
          </button>
          <a className="tree-link" href="/">
            See the tree
          </a>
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
                  tabIndex={kind === option ? 0 : -1}
                  data-kind={option}
                  onKeyDown={kindKey}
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
                ref={messageBox}
                aria-describedby="message-limit"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                maxLength={MAX_MESSAGE}
                rows={4}
                required
              />
              <span className="counter" aria-hidden="true">
                {message.length}/{MAX_MESSAGE}
              </span>
              <span id="message-limit" className="visually-hidden">
                Up to {MAX_MESSAGE} characters.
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
                aria-describedby="email-hint"
              />
              <span id="email-hint" className="hint">Only staff can see this. It never appears on the screen.</span>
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
