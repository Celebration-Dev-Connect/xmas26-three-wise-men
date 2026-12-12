// Everything the screens need from the backend, in one place.
//
// `api` calls the Python routes (realApi.ts), so every phone, the big screen and the staff
// page share the same posts. The routes, all in app/main.py:
//
//   POST /api/posts                      { kind, message, name, email }  → the new post (status "pending")
//   GET  /api/posts                      → approved posts, oldest first (the big screen). No emails!
//   GET  /api/staff/posts                → every post, newest first, with emails (staff sign-in needed)
//   POST /api/staff/posts/{id}/status    { status }               → the updated post (staff sign-in needed)

import { realApi } from "./realApi.ts";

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

export const api: Api = realApi;
