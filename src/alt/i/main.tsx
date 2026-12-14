import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/schibsted-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/archivo/wdth.css";
// The site's base styles: the poker table is built on them.
import "../../index.css";
import "../g/g.css";
import "./i.css";
import App from "../g/App";
import HeroI from "./HeroI";
import { photo } from "../../content/profile";

const decode = (src: string) => () => {
  const i = new Image();
  i.src = src;
  return i.decode();
};

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App
      hero={(entered) => <HeroI entered={entered} />}
      loaderExit="fade"
      preload={[decode(photo("portrait")), decode(photo("acapella"))]}
    />
  </React.StrictMode>
);
