// The guestbook as a React component: it reads and saves through the Python app's addresses
// (/api/entries and /entries), so the page never has to reload.

import { useEffect, useState, type FormEvent } from "react";

type Entry = { id: number; name: string; message: string; createdAt: string };

export function Guestbook({ maxName, maxMessage }: { maxName: number; maxMessage: number }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [newestId, setNewestId] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function loadEntries(): Promise<Entry[]> {
    const list: Entry[] = await (await fetch("/api/entries")).json();
    setEntries(list);
    return list;
  }

  useEffect(() => {
    void loadEntries();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const saved = await fetch("/entries", {
      method: "POST",
      body: new URLSearchParams(new FormData(form) as never),
    });
    if (!saved.ok) {
      setError(await saved.text());
      return;
    }
    setError("");
    form.reset();
    const list = await loadEntries();
    setNewestId(list[0]?.id ?? null);
  }

  return (
    <>
      <form onSubmit={save}>
        <input name="name" placeholder="Your first name" maxLength={maxName} />
        <textarea
          name="message"
          placeholder="Say hello (made-up words only, this is public)"
          maxLength={maxMessage}
          required
        />
        <button type="submit">Sign the guestbook</button>
        {error && <p role="alert">{error}</p>}
      </form>
      {entries.map((entry) => (
        <div key={entry.id} className={entry.id === newestId ? "entry is-new" : "entry"}>
          <strong>{entry.name}</strong>: {entry.message}
        </div>
      ))}
    </>
  );
}
