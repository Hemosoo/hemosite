import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/schibsted-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/archivo/wdth.css";
// The site's base styles: the poker table is built on them.
import "../../index.css";
import "./p.css";
import PApp from "./PApp";

/** Alternative P: the journey, in the reference portfolio's language. */
document.documentElement.dataset.scene = "p";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <PApp />
  </React.StrictMode>
);
