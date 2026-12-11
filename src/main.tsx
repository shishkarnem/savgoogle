import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import "@google/model-viewer";
import App from "./App.tsx";
import "./index.css";

try {
  if (typeof window !== "undefined" && "serviceWorker" in navigator) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        for (const reg of regs) {
          const url = reg.active?.scriptURL || reg.installing?.scriptURL || reg.waiting?.scriptURL || "";
          if (url.includes("dev-sw.js")) {
            reg.unregister().catch(() => {});
          }
        }
      })
      .catch(() => {});

    registerSW({
      immediate: true,
      onRegisterError() {
        // Ignore registration issues in restricted iframe contexts
      },
    });
  }
} catch {
  // Ignore when serviceWorker access is blocked by browser privacy policies
}

// Automatically forward the admin session token on same-origin /api/ requests
// so admin operations work seamlessly inside iframe previews as well as cookie sessions.
if (typeof window !== "undefined" && typeof window.fetch === "function") {
  const nativeFetch = window.fetch.bind(window);
  const patchedFetch: typeof window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof Request ? input.url : String(input);
    const isSameOriginApi =
      url.startsWith("/api/") ||
      url.startsWith(`${window.location.origin}/api/`);

    if (isSameOriginApi) {
      let adminToken: string | null = null;
      try {
        adminToken = sessionStorage.getItem("sav_admin_token");
      } catch {
        adminToken = null;
      }
      if (adminToken) {
        const headers = new Headers(
          init?.headers || (input instanceof Request ? input.headers : undefined)
        );
        if (!headers.has("x-admin-token")) {
          headers.set("x-admin-token", adminToken);
        }
        return nativeFetch(input, { ...init, headers });
      }
    }
    return nativeFetch(input, init);
  };

  try {
    const ownDesc = Object.getOwnPropertyDescriptor(window, "fetch");
    const proto = Object.getPrototypeOf(window);
    const protoDesc = proto ? Object.getOwnPropertyDescriptor(proto, "fetch") : undefined;
    const desc = ownDesc || protoDesc;

    if (desc && desc.writable) {
      window.fetch = patchedFetch;
    } else if (!ownDesc || ownDesc.configurable) {
      Object.defineProperty(window, "fetch", {
        value: patchedFetch,
        writable: true,
        configurable: true,
        enumerable: desc?.enumerable ?? true,
      });
    }
  } catch {
    // Ignore if runtime completely locks window.fetch
  }
}

createRoot(document.getElementById("root")!).render(<App />);
