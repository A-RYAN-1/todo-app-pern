import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import App from "./App";
import { API_URL } from "./config";
import { applyTheme, getTheme } from "./theme";

applyTheme(getTheme());

// Starts waking the free API host while the person is still typing. The answer does not matter here.
fetch(`${API_URL}/health`).catch(() => {});

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  // Without it the app works as before, only not offline.
  navigator.serviceWorker.register(`/sw.js?api=${encodeURIComponent(API_URL)}`).catch(() => {});
}
