// The root React component. It picks a screen from the page's address:
//   /        the big lobby screen with the tree
//   /add     the phone page the QR code opens, where guests post
//   /staff   where staff approve posts
// Anything else is the "page not found" screen.

import { NotFoundPage } from "./pages/NotFoundPage.tsx";
import { PostPage } from "./pages/PostPage.tsx";
import { StaffPage } from "./pages/StaffPage.tsx";
import { TreePage } from "./pages/TreePage.tsx";

// Each screen gets its own title, so browser tabs and screen readers can tell them apart.
const TITLES: Record<string, string> = {
  "": "Light the Tree",
  "/add": "Add your ornament · Light the Tree",
  "/staff": "Staff · Light the Tree",
};

export function App() {
  const path = window.location.pathname.replace(/\/+$/, "");
  document.title = TITLES[path] ?? "Page not found · Light the Tree";
  if (path === "") return <TreePage />;
  if (path === "/add") return <PostPage />;
  if (path === "/staff") return <StaffPage />;
  return <NotFoundPage />;
}
