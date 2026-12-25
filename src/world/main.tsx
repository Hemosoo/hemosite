import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/besley/wght.css";
// the poker table is built on the site's base styles
import "@fontsource-variable/jetbrains-mono";
import "../index.css";
import "./world.css";
import App from "./App";

document.documentElement.dataset.scene = "world";
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
