// The staff page: sign in with Planning Center, then read each new post and put it on the
// tree or remove it.

import { useEffect, useState } from "react";
import { api, type AiFilter, type Post, type StaffQuery, type Status } from "../api.ts";
import { BaubleIcon } from "../components/Bauble.tsx";
import { setSnow, Snow, useSnowSwitch } from "../components/Snow.tsx";
import { KINDS } from "../kinds.ts";
import { currentStaff, signIn, signOut, type StaffMember } from "../staffAuth.ts";
import { usePolling } from "../usePolling.ts";

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/** What a screen reader says for a button, so "Remove" says which post it removes. */
const about = (action: string, post: Post) =>
  `${action}: ${KINDS[post.kind].label} from ${post.name || "no name"}, “${post.message}”${post.review?.flag ? ". Flagged by the AI helper" : ""}`;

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
        {/* The AI helper's advice (app/moderation.py). Staff still decide. */}
        {post.review &&
          (post.review.flag ? (
            <span className="ai-note is-flagged">AI helper: take a closer look. {post.review.reason}</span>
          ) : (
            <span className="ai-note">AI helper: looks fine</span>
          ))}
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

// The three lists staff move between, in the order they are used.
const TABS: Array<{ status: Status; label: string; heading: string; empty: string }> = [
  { status: "pending", label: "Waiting", heading: "Waiting for you", empty: "Nothing waiting. New posts show up here on their own." },
  { status: "approved", label: "On the tree", heading: "On the tree", empty: "Nothing on the tree yet." },
  { status: "rejected", label: "Removed", heading: "Removed", empty: "Nothing has been removed." },
];
const AI_FILTERS: Array<{ value: AiFilter | ""; label: string }> = [
  { value: "", label: "All" },
  { value: "flagged", label: "AI flagged" },
  { value: "passed", label: "AI passed" },
  { value: "unchecked", label: "Not checked" },
];

/** Where staff were (tab, page, search), kept in the address so a refresh or a shared link returns there. */
function queryFromAddress(): StaffQuery {
  const params = new URLSearchParams(window.location.search);
  const status = TABS.find((tab) => tab.status === params.get("tab"))?.status ?? "pending";
  const ai = AI_FILTERS.find((filter) => filter.value === params.get("ai"))?.value ?? "";
  return { status, page: Math.max(1, Number(params.get("page")) || 1), search: params.get("search") ?? "", ai };
}

function saveToAddress({ status, page, search, ai }: StaffQuery) {
  const params = new URLSearchParams();
  if (status !== "pending") params.set("tab", status);
  if (page > 1) params.set("page", String(page));
  if (search) params.set("search", search);
  if (ai) params.set("ai", ai);
  const text = params.toString();
  window.history.replaceState(null, "", text ? `?${text}` : window.location.pathname);
}

function Review({ member, onSignOut }: { member: StaffMember; onSignOut: () => void }) {
  const [query, setQuery] = useState<StaffQuery>(queryFromAddress);
  const [typed, setTyped] = useState(query.search); // what is in the search box right now
  // Each answer remembers which question it was for: an answer to an older question (say the
  // page we just left) can arrive late and must not be mistaken for the current one.
  const { data, refresh } = usePolling(async () => ({ list: await api.listForStaff(query), asked: query }));
  const list = data?.list;
  const upToDate = data?.asked === query;
  const [busyId, setBusyId] = useState<number | null>(null);
  const [busyAll, setBusyAll] = useState(false);
  const [said, setSaid] = useState(""); // read out by screen readers after each action
  const [snowOn, setSnowOn] = useSnowSwitch();

  // Ask again as soon as the tab, page, search or filter changes (not only every few seconds).
  useEffect(() => {
    saveToAddress(query);
    void refresh();
  }, [query, refresh]);

  // Search a moment after typing stops, so we don't ask on every letter.
  useEffect(() => {
    const timer = setTimeout(() => {
      const search = typed.trim();
      setQuery((old) => (old.search === search ? old : { ...old, search, page: 1 }));
    }, 300);
    return () => clearTimeout(timer);
  }, [typed]);

  // If the page we were on is gone (its last post was just approved), follow the server to
  // the last page that exists.
  useEffect(() => {
    if (list && upToDate && list.page !== query.page) setQuery((old) => ({ ...old, page: list.page }));
  }, [list, upToDate, query.page]);

  const show = (change: Partial<StaffQuery>) => setQuery((old) => ({ ...old, page: 1, ...change }));

  // The snow switch: on every screen, snow falls while it is on and stops when it is off.
  async function toggleSnow() {
    const next = !snowOn;
    setSnowOn(next); // show the change at once; put it back if the server says no
    try {
      setSnowOn(await setSnow(next));
      setSaid(next ? "Snow is on." : "Snow is off.");
    } catch {
      setSnowOn(!next);
      setSaid("Couldn't change the snow. Try again.");
    }
  }

  async function change(post: Post, status: Status, button: HTMLElement) {
    // The card is about to leave this list, taking the pressed button with it. Remember its
    // neighbour, so a keyboard user carries on from the same spot.
    const card = button.closest("li");
    const neighbour = (card?.nextElementSibling ?? card?.previousElementSibling)?.getAttribute("data-post-id");
    setBusyId(post.id);
    try {
      await api.setStatus(post.id, status);
      await refresh();
      setSaid(`${DONE[status]} ${post.message}`);
      requestAnimationFrame(() => {
        const next = neighbour && document.querySelector<HTMLElement>(`[data-post-id="${neighbour}"] button`);
        (next || document.getElementById("list-heading"))?.focus();
      });
    } finally {
      setBusyId(null);
    }
  }

  // One press for every post on this page that the AI helper read and did not flag. Flagged
  // posts, and posts the AI never read, stay in the list for a person to decide.
  async function approvePassed(ids: number[]) {
    const many = ids.length === 1 ? "the 1 post" : `the ${ids.length} posts`;
    if (!window.confirm(`Put ${many} on this page that the AI helper passed on the tree? They will show on the big screen.`)) return;
    setBusyAll(true);
    try {
      const { approved } = await api.approvePassed(ids);
      await refresh();
      setSaid(approved.length === 1 ? "Put 1 post on the tree." : `Put ${approved.length} posts on the tree.`);
      document.getElementById("list-heading")?.focus();
    } finally {
      setBusyAll(false);
    }
  }

  if (!list) return <main className="staff-page">Loading…</main>;

  const tab = TABS.find((item) => item.status === query.status)!;
  const posts = list.posts;
  const passed = query.status === "pending" ? posts.filter((p) => p.review && !p.review.flag).map((p) => p.id) : [];
  const filtering = query.search !== "" || query.ai !== "";
  const from = list.total === 0 ? 0 : (list.page - 1) * list.perPage + 1;
  const to = from === 0 ? 0 : from + posts.length - 1;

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
          <button type="button" className="switch" role="switch" aria-checked={snowOn} onClick={toggleSnow}>
            Snow
            <i aria-hidden="true" />
            <span>{snowOn ? "On" : "Off"}</span>
          </button>
          <button type="button" onClick={onSignOut}>
            Sign out
          </button>
        </nav>
      </header>

      <p className="visually-hidden" role="status">
        {said}
      </p>

      {/* The three lists. The numbers are the whole totals, whatever the search. */}
      <div className="stats" role="navigation" aria-label="Lists of posts">
        {TABS.map((item) => (
          <button
            key={item.status}
            type="button"
            aria-current={item.status === query.status ? "page" : undefined}
            onClick={() => show({ status: item.status, ai: "" })}
          >
            <span>{item.label}</span>
            <strong>{list.counts[item.status]}</strong>
          </button>
        ))}
      </div>

      <section aria-labelledby="list-heading" aria-busy={!upToDate}>
        <div className="section-head">
          <h2 id="list-heading" tabIndex={-1}>
            {tab.heading}
          </h2>
          {query.status === "pending" && posts.length > 0 && (
            <button
              type="button"
              className="approve-all"
              disabled={busyAll || passed.length === 0}
              title={
                passed.length === 0
                  ? "No post on this page has an “AI helper: looks fine” note yet"
                  : "Put every post on this page that the AI helper passed on the tree"
              }
              onClick={() => approvePassed(passed)}
            >
              {busyAll ? "Working…" : `Approve AI-passed (${passed.length})`}
            </button>
          )}
        </div>

        <div className="list-tools">
          <label className="search">
            <span className="visually-hidden">Search these posts</span>
            <input
              type="search"
              placeholder="Search words or a name"
              value={typed}
              maxLength={100}
              onChange={(event) => setTyped(event.target.value)}
            />
          </label>
          <div className="chips" role="group" aria-label="Show posts by what the AI helper said">
            {AI_FILTERS.map((filter) => (
              <button key={filter.value} type="button" aria-pressed={query.ai === filter.value} onClick={() => show({ ai: filter.value })}>
                {filter.label}
              </button>
            ))}
          </div>
        </div>

        {posts.length === 0 && (
          <p className="empty">
            {filtering ? "No posts match. " : tab.empty}
            {filtering && (
              <button
                type="button"
                className="link"
                onClick={() => {
                  setTyped("");
                  show({ search: "", ai: "" });
                }}
              >
                Clear the search
              </button>
            )}
          </p>
        )}

        <ul>
          {posts.map((post) => (
            <PostCard key={post.id} post={post}>
              {post.status === "pending" && (
                <button
                  className="approve"
                  aria-label={about("Put on tree", post)}
                  disabled={busyId === post.id}
                  onClick={(event) => change(post, "approved", event.currentTarget)}
                >
                  Put on tree
                </button>
              )}
              {post.status !== "rejected" && (
                <button
                  aria-label={about(post.status === "approved" ? "Take down" : "Remove", post)}
                  disabled={busyId === post.id}
                  onClick={(event) => change(post, "rejected", event.currentTarget)}
                >
                  {post.status === "approved" ? "Take down" : "Remove"}
                </button>
              )}
              {post.status === "rejected" && (
                <button
                  aria-label={about("Move back to waiting", post)}
                  disabled={busyId === post.id}
                  onClick={(event) => change(post, "pending", event.currentTarget)}
                >
                  Move back to waiting
                </button>
              )}
            </PostCard>
          ))}
        </ul>

        {list.total > 0 && (
          <div className="pager" role="navigation" aria-label="Pages">
            <span>
              Showing {from}–{to} of {list.total}
            </span>
            {list.pages > 1 && (
              <div className="pager-buttons">
                <button type="button" disabled={list.page <= 1} onClick={() => show({ page: list.page - 1 })}>
                  Previous
                </button>
                <span aria-current="page">
                  Page {list.page} of {list.pages}
                </span>
                <button type="button" disabled={list.page >= list.pages} onClick={() => show({ page: list.page + 1 })}>
                  Next
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
