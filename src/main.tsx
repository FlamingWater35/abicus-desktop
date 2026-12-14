import React from "react";
import ReactDOM from "react-dom/client";

// Upstream stylesheet first (Tailwind + Abicus theme), shell styles after, so
// the wrapper can adjust the upstream layout without touching upstream files.
import "#/main.css";
import "@/styles/index.css";

import { DesktopShell } from "@/shell/DesktopShell";

const container = document.getElementById("root");
if (!container) throw new Error('Missing #root container in index.html');

ReactDOM.createRoot(container).render(
  <React.StrictMode>
    <DesktopShell />
  </React.StrictMode>,
);
