// Talks to the Python routes in app/main.py (the posts are saved by app/posts.py).

import type { Api, Post, StaffList } from "./api.ts";
import { checkPost } from "./validation.ts";

async function ask<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    credentials: "same-origin", // sends the staff sign-in cookie
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.ok) return res.json();
  if (res.status === 401 && path.startsWith("/api/staff/")) {
    // The staff sign-in ran out. Loading the page again shows the sign-in form.
    window.location.reload();
  }
  if (res.status === 429) throw new Error("Lots of people are posting right now. Try again in a minute.");
  throw new Error("That didn't work. Please try again.");
}

export const realApi: Api = {
  async createPost(input) {
    // Checked here too, so the guest gets a clear sentence instead of a server error.
    const checked = checkPost(input);
    if (!checked.ok) throw new Error(checked.error);
    return ask<Post>("/api/posts", checked.post);
  },
  listApproved: () => ask<Post[]>("/api/posts"),
  listForStaff({ status, page, search, ai }) {
    const query = new URLSearchParams({ status, page: String(page) });
    if (search) query.set("search", search);
    if (ai) query.set("ai", ai);
    return ask<StaffList>(`/api/staff/posts?${query}`);
  },
  setStatus: (id, status) => ask<Post>(`/api/staff/posts/${id}/status`, { status }),
  approvePassed: (ids) => ask<{ approved: number[] }>("/api/staff/posts/approve-passed", { ids }),
};
