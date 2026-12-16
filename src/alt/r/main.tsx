import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/schibsted-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/archivo/wdth.css";
// The site's base styles: the poker table is built on them.
import "../../index.css";
import "./p.css";
import PApp from "./PApp";

/** Alternative R: Q, with its names as 3D letters, embers between stops, set pieces that build themselves, and a bamboo grove. */
document.documentElement.dataset.scene = "r";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <PApp />
  </React.StrictMode>
);
