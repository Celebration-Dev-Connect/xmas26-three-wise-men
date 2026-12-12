// Everything the screens need from the backend, in one place.
//
// `api` calls the Python routes (realApi.ts), so every phone, the big screen and the staff
// page share the same posts. The routes, all in app/main.py:
//
//   POST /api/posts                      { kind, message, name, email }  → the new post (status "pending")
//   GET  /api/posts                      → approved posts, oldest first (the big screen). No emails!
//   GET  /api/staff/posts?status=&page=&search=&ai=   → one page of posts with emails, plus totals (staff sign-in needed)
//   POST /api/staff/posts/{id}/status    { status }               → the updated post (staff sign-in needed)
//   POST /api/staff/posts/approve-passed { ids }                  → { approved: [ids] } (staff sign-in needed)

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
  /** What the AI helper thought of it. Only staff get this, and only if the helper was asked. */
  review?: { flag: boolean; reason: string };
  status: Status;
  createdAt: string; // ISO date
};

export type NewPost = { kind: Kind; message: string; name: string; email: string };

export const MAX_MESSAGE = 140;
export const MAX_NAME = 30;
export const MAX_EMAIL = 254;

export type AiFilter = "flagged" | "passed" | "unchecked";

/** Which posts the staff page is asking for. */
export type StaffQuery = { status: Status; page: number; search: string; ai: AiFilter | "" };

export type StaffList = {
  posts: Post[];
  total: number; // how many posts match, across all pages
  page: number;
  pages: number;
  perPage: number;
  counts: Record<Status, number>; // how many posts have each status
};

export interface Api {
  createPost(input: NewPost): Promise<Post>;
  listApproved(): Promise<Post[]>;
  /** One page of posts for the staff page. */
  listForStaff(query: StaffQuery): Promise<StaffList>;
  setStatus(id: number, status: Status): Promise<Post>;
  /** Approve, in one go, those of these waiting posts that the AI helper read and did not flag. */
  approvePassed(ids: number[]): Promise<{ approved: number[] }>;
}

export const api: Api = realApi;
