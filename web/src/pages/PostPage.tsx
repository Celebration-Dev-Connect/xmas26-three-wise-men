// The phone page: a guest picks praise, thanks or prayer, writes a few words, and sends it.

import { useState, type FormEvent } from "react";
import { api, MAX_MESSAGE, MAX_NAME, type Kind } from "../api.ts";
import { KIND_ORDER, KINDS } from "../kinds.ts";

export function PostPage() {
  const [kind, setKind] = useState<Kind>("thanks");
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function send(event: FormEvent) {
    event.preventDefault();
    setSending(true);
    setError("");
    try {
      await api.createPost({ kind, message, name });
      setSent(true);
      setMessage("");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "That didn't send. Please try again.");
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <main className="post-page">
        <div className="sent">
          <div className="sent-ornament" style={{ background: KINDS[kind].color }} />
          <h1>Thank you!</h1>
          <p>Your ornament will appear on the tree in the lobby in a moment.</p>
          <button type="button" className="primary" onClick={() => setSent(false)}>
            Add another
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="post-page">
      <h1>⭐ Light the Tree</h1>
      <p className="lead">Add an ornament to the tree in the lobby.</p>

      <form onSubmit={send}>
        <div className="kind-picker" role="radiogroup" aria-label="What kind of ornament?">
          {KIND_ORDER.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={kind === option}
              className={kind === option ? "kind is-chosen" : "kind"}
              style={{ "--kind-color": KINDS[option].color } as React.CSSProperties}
              onClick={() => setKind(option)}
            >
              <span aria-hidden="true">{KINDS[option].emoji}</span>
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
          Your first name (optional)
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={MAX_NAME} />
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
    </main>
  );
}
