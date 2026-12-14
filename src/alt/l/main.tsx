import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/schibsted-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/archivo/wdth.css";
// The site's base styles: the poker table is built on them.
import "../../index.css";
import "../g/g.css";
import "../j/j.css";
import "./l.css";
import App from "../g/App";
import HeroJ from "../j/HeroJ";

/**
 * Alternative L: the site (J's unfolding sheet) with a dunk in place of the
 * paper plane's dive onto the card table.
 */
const portrait = () => {
  const i = new Image();
  i.src = `${import.meta.env.BASE_URL}about/portrait.jpg`;
  return i.decode();
};
const loadHoop = () => import("./three/HoopScene");

document.documentElement.dataset.scene = "l";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App hero={(e) => <HeroJ entered={e} />} preload={[portrait]} scene={loadHoop} />
  </React.StrictMode>
);
