import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/schibsted-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/archivo/wdth.css";
// The site's base styles: the poker table is built on them.
import "../../index.css";
import "../g/g.css";
import "./k.css";
import App from "../g/App";
import HeroK, { STAGE_PHOTO } from "./HeroK";

const decode = (src: string) => () => {
  const i = new Image();
  i.src = src;
  return i.decode();
};

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {/* The loading screen wipes up like a curtain, onto a dark stage. */}
    <App hero={(e) => <HeroK entered={e} />} loaderExit="wipe" preload={[decode(STAGE_PHOTO)]} />
  </React.StrictMode>
);
