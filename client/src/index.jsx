import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import App from "./App";
import { applyTheme, getTheme } from "./theme";

applyTheme(getTheme());

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  // Without it the app works as before, only not offline.
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}
