// The browser side of the app, written in React. Vite bundles this file (and anything it
// imports) into app/static, and the Python page loads it.
// React takes over the <div id="app"> box in app/templates/index.html and shows <App /> in it.

import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import "./style.css";

const root = document.getElementById("app");
if (root) createRoot(root).render(<App />);
