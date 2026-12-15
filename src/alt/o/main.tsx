import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/schibsted-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/archivo/wdth.css";
// The site's base styles: the poker table is built on them.
import "../../index.css";
import "../g/g.css";
import "../n/n.css";
import "./o.css";
import OApp from "./OApp";

/**
 * Alternative O: the card first, then a poker journey in which every
 * checkpoint of the page is a set piece the paper plane flies past.
 */
document.documentElement.dataset.scene = "o";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <OApp />
  </React.StrictMode>
);
