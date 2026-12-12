import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

// StrictMode is safe here: `useRelayDisplayHost` stops the room it opened when
// StrictMode's dev double-mount tears the first one down.
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
