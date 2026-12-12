// The browser side of the app, written in React. Vite bundles this file (and anything it
// imports) into app/static, and the Python page loads it.
//
// The Python page has a <div id="app"> holding a plain HTML guestbook. When this script loads,
// React takes over that box and shows <App /> (web/src/App.tsx) in it.

import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import "./style.css";

const root = document.getElementById("app");
if (root) {
  createRoot(root).render(
    <App maxName={Number(root.dataset.maxName)} maxMessage={Number(root.dataset.maxMessage)} />,
  );
}
