// The root React component. It picks a screen from the page's address:
//   /        the big lobby screen with the tree
//   /add     the phone page the QR code opens, where guests post
//   /staff   where staff approve posts
// Anything else is the "page not found" screen.

import { NotFoundPage } from "./pages/NotFoundPage.tsx";
import { PostPage } from "./pages/PostPage.tsx";
import { StaffPage } from "./pages/StaffPage.tsx";
import { TreePage } from "./pages/TreePage.tsx";

export function App() {
  const path = window.location.pathname.replace(/\/+$/, "");
  if (path === "") return <TreePage />;
  if (path === "/add") return <PostPage />;
  if (path === "/staff") return <StaffPage />;
  return <NotFoundPage />;
}
