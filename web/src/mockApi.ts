// A pretend backend so the screens can be built before the real one exists.
// Posts are kept in this browser's localStorage, so they are shared between tabs in the same
// browser (open /, /add and /staff side by side) but NOT between different devices.
// Every name and message here is made up.

import { MAX_EMAIL, MAX_MESSAGE, MAX_NAME, type Api, type Post, type Status } from "./api.ts";

const STORAGE_KEY = "light-the-tree-mock-v1";

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

function samplePosts(): Post[] {
  const approved: Array<[Post["kind"], string, string]> = [
    ["thanks", "Thankful for my grandkids being home this year.", "Marge"],
    ["praise", "God carried us through a hard year. He is faithful!", "The Okafors"],
    ["prayer", "Praying for my brother to find work in the new year.", ""],
    ["thanks", "For the volunteers who served hot chocolate tonight.", "Dev"],
    ["praise", "Our baby girl arrived healthy in November.", "Sam & Priya"],
    ["prayer", "Peace for everyone spending Christmas alone.", "Lena"],
    ["thanks", "Grateful for a church that feels like family.", "Tomás"],
    ["praise", "One year sober this week.", ""],
    ["prayer", "Healing for my mom after her surgery.", "Josie"],
    ["thanks", "For snow, lights, and loud carols.", "Ben, age 7"],
  ];
  const pending: Array<[Post["kind"], string, string]> = [
    ["thanks", "Thankful for my small group this year.", "Andre"],
    ["prayer", "Pray for our neighbours who just moved here.", "Mei"],
    ["praise", "I got baptized this fall!", "Caleb"],
  ];
  const make = (rows: typeof approved, status: Status, startId: number, startMinutes: number) =>
    rows.map(([kind, message, name], i) => ({
      id: startId + i,
      kind,
      message,
      name,
      status,
      createdAt: minutesAgo(startMinutes - i * 3),
    }));
  return [...make(approved, "approved", 1, 60), ...make(pending, "pending", 11, 8)];
}

function read(): Post[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved) as Post[];
  } catch {
    // Unreadable or blocked storage: fall through to the samples.
  }
  const posts = samplePosts();
  write(posts);
  return posts;
}

function write(posts: Post[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
  } catch {
    // Storage full or blocked: the mock just won't remember.
  }
}

// A short wait so the screens show their "working…" states, like a real network would.
const pause = () => new Promise((resolve) => setTimeout(resolve, 250));

export const mockApi: Api = {
  async createPost(input) {
    await pause();
    const message = input.message.trim().slice(0, MAX_MESSAGE);
    if (!message) throw new Error("Write a few words first.");
    const email = input.email.trim().slice(0, MAX_EMAIL);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("That email address doesn't look right.");
    const posts = read();
    const post: Post = {
      id: Math.max(0, ...posts.map((p) => p.id)) + 1,
      kind: input.kind,
      message,
      name: input.name.trim().slice(0, MAX_NAME),
      ...(email ? { email } : {}),
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    write([...posts, post]);
    return post;
  },

  async listApproved() {
    await pause();
    return read()
      .filter((p) => p.status === "approved")
      .sort((a, b) => a.id - b.id)
      .map(({ email: _staffOnly, ...post }) => post); // the big screen never gets emails
  },

  async listAll() {
    await pause();
    return read().sort((a, b) => b.id - a.id);
  },

  async setStatus(id, status) {
    await pause();
    const posts = read();
    const post = posts.find((p) => p.id === id);
    if (!post) throw new Error("That post is gone.");
    post.status = status;
    write(posts);
    return post;
  },
};

/** Throw away the pretend posts and start again from the samples. */
export function resetMockPosts() {
  localStorage.removeItem(STORAGE_KEY);
}
