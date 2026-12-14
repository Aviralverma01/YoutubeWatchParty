
import React from "react";
import { createRoot } from "react-dom/client";
import { Toaster } from "react-hot-toast";

import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />

    <Toaster
      position="top-right"
      toastOptions={{
        duration: 3000,
        style: {
          background: "#1a090d",
          color: "#ffffff",
          border: "1px solid rgba(239,68,68,0.3)",
        },
      }}
    />
  </React.StrictMode>
);
