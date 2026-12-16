import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/schibsted-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/archivo/wdth.css";
// The site's base styles: the poker table is built on them.
import "../../index.css";
import "./p.css";
import PApp from "./PApp";

/** Alternative Q: P's cinematic sword journey, with an anime strike at every stop. */
document.documentElement.dataset.scene = "q";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <PApp />
  </React.StrictMode>
);
