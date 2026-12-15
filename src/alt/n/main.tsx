import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/schibsted-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/archivo/wdth.css";
// The site's base styles: the poker table is built on them.
import "../../index.css";
import "../g/g.css";
import "./n.css";
import App from "../g/App";
import { dive } from "../g/store";
import CardIntro from "./CardIntro";

// The dive is the first screen: it opens on the card, large.
dive.opening = "hero";

const portrait = () => {
  const i = new Image();
  i.src = `${import.meta.env.BASE_URL}about/portrait.jpg`;
  return i.decode();
};

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App hero={(e) => <CardIntro entered={e} />} preload={[portrait]} />
  </React.StrictMode>
);
