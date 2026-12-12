// Everything the screens need from the backend, in one place.
//
// Right now `api` is a pretend backend (mockApi.ts) that keeps posts in this browser only.
// When the Python routes exist, write a `realApi` that calls them with fetch and change the
// last line of this file. The screens won't need to change. The routes it expects:
//
//   POST /api/posts                      { kind, message, name, email }  → the new post (status "pending")
//   GET  /api/posts                      → approved posts, oldest first (the big screen). No emails!
//   GET  /api/staff/posts                → every post, newest first, with emails (the staff page)
//   POST /api/staff/posts/{id}/status    { status }               → the updated post

import { mockApi } from "./mockApi.ts";

export type Kind = "praise" | "thanks" | "prayer";
export type Status = "pending" | "approved" | "rejected";

export type Post = {
  id: number;
  kind: Kind;
  message: string;
  name: string; // "" when the person didn't give one
  /** Only staff may see this. It is left out of the posts the big screen gets. */
  email?: string;
  status: Status;
  createdAt: string; // ISO date
};

export type NewPost = { kind: Kind; message: string; name: string; email: string };

export const MAX_MESSAGE = 140;
export const MAX_NAME = 30;
export const MAX_EMAIL = 254;

export interface Api {
  createPost(input: NewPost): Promise<Post>;
  listApproved(): Promise<Post[]>;
  listAll(): Promise<Post[]>;
  setStatus(id: number, status: Status): Promise<Post>;
}

export const api: Api = mockApi;
