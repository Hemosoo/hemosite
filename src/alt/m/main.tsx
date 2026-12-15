import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/schibsted-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/archivo/wdth.css";
// The site's base styles: the poker table is built on them.
import "../../index.css";
import "../g/g.css";
import "./m.css";
import MApp from "./MApp";

/**
 * Alternative M: a sword drawn as the page loads, the trading card in the
 * night, then a chase along a trail of fire in which every cut is a
 * checkpoint of the page.
 */
document.documentElement.dataset.scene = "m";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <MApp />
  </React.StrictMode>
);
