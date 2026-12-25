import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/familjen-grotesk/wght.css";
// the poker table is built on the site's base styles
import "@fontsource-variable/jetbrains-mono";
import "../index.css";
import "./museum.css";
import App from "./App";

document.documentElement.dataset.scene = "museum";
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
