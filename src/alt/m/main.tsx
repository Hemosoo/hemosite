import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/schibsted-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/archivo/wdth.css";
// The site's base styles: the poker table is built on them.
import "../../index.css";
import "../g/g.css";
import "../j/j.css";
import "./m.css";
import App from "../g/App";
import HeroJ from "../j/HeroJ";

/**
 * Alternative M: J's first screen, with three sword cuts in place of the
 * paper plane's flight to the card table.
 */
document.documentElement.dataset.scene = "m";

const portrait = () => {
  const i = new Image();
  i.src = `${import.meta.env.BASE_URL}about/portrait.jpg`;
  return i.decode();
};

// Module level: the dive caches its lazy scene by this function's identity.
const loadCut = () => import("./three/CutScene");

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App hero={(e) => <HeroJ entered={e} />} preload={[portrait]} scene={loadCut} />
  </React.StrictMode>
);
