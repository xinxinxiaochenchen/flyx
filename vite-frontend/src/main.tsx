import ReactDOM from "react-dom/client";
import { BrowserRouter, HashRouter } from "react-router-dom";
import { registerSW } from "virtual:pwa-register";

import App from "./App.tsx";
import { ErrorBoundary, reloadOnce } from "./components/error-boundary";
import { IS_DEMO, installDemo } from "./demo";
import { DemoBanner } from "./demo/banner";
import { Provider } from "./provider.tsx";

import "@/styles/globals.css";
import { loadFlagFont } from "@/utils/flags";

// A page chunk from the previous build is gone after an upgrade: reload
// to pick up the new build. When that already happened in the last
// minute, the error reaches the page's ErrorBoundary, which offers a reload.
window.addEventListener("vite:preloadError", (event) => {
  if (reloadOnce()) event.preventDefault();
});

if (IS_DEMO) installDemo();

// Automatically activate updated service workers and reload cleanly so
// mobile browsers and PWAs never stay pinned to an outdated cached build.
const SW_UPDATE_INTERVAL = 60 * 1000;

if ("serviceWorker" in navigator) {
  let reloading = false;

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloading) return;
    reloading = true;
    reloadOnce();
  });
}

const updateSW = registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;
    let checking = false;
    const check = () => {
      if (
        checking ||
        document.visibilityState !== "visible" ||
        !navigator.onLine
      )
        return;
      checking = true;
      registration
        .update()
        .catch(() => {})
        .finally(() => {
          checking = false;
        });
    };

    check();
    setInterval(check, SW_UPDATE_INTERVAL);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    window.addEventListener("online", check);
    window.addEventListener("pageshow", check);
  },
  onNeedRefresh() {
    void updateSW(true);
  },
});

loadFlagFont();

// The demo is static files on GitHub Pages: hash routes need no server.
const Router = IS_DEMO ? HashRouter : BrowserRouter;

ReactDOM.createRoot(document.getElementById("root")!).render(
  <Router>
    <Provider>
      <ErrorBoundary fullScreen>
        <App />
      </ErrorBoundary>
      {IS_DEMO && <DemoBanner />}
    </Provider>
  </Router>,
);
