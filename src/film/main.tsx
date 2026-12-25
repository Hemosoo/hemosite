import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource/libre-caslon-display/400.css";
import "@fontsource/libre-caslon-text/400-italic.css";
import "@fontsource-variable/libre-franklin/wght.css";
// the poker table is built on the site's base styles
import "@fontsource-variable/jetbrains-mono";
import "../index.css";
import "./film.css";
import App from "./App";

document.documentElement.dataset.scene = "film";
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
