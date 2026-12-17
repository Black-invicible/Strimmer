import React, { Component, useEffect, type ErrorInfo, type ReactNode } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { App } from "./app/App";
import { AuthProvider } from "./features/identity";
import "./app/styles.css";

class StartupErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Strimmer failed while rendering:", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <main style={{ minHeight: "100vh", padding: "48px 22px", background: "#09090d", color: "#f4f1e9", fontFamily: "system-ui, sans-serif" }}>
          <section style={{ maxWidth: 680, margin: "8vh auto", padding: 28, border: "1px solid #55472c", borderRadius: 14, background: "#131319" }}>
            <p style={{ color: "#d9b66d", letterSpacing: ".16em", fontSize: 12, fontWeight: 700 }}>STRIMMER STARTUP ERROR</p>
            <h1 style={{ fontSize: 28 }}>The app could not finish loading.</h1>
            <p style={{ color: "#c7c1b5", lineHeight: 1.6 }}>Your account and posts have not been changed. Reload the page. If this message remains, send this error detail to Strimmer support.</p>
            <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", padding: 14, borderRadius: 8, color: "#ffd1d1", background: "#211416", fontSize: 13 }}>{this.state.error.message}</pre>
            <button onClick={() => window.location.reload()} style={{ padding: "12px 18px", border: 0, borderRadius: 7, background: "#d9b66d", color: "#17130b", fontWeight: 700 }}>Reload Strimmer</button>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}

function StartupComplete() {
  useEffect(() => {
    document.getElementById("boot-status")?.remove();
  }, []);
  return null;
}

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Strimmer root element was not found.");

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <StartupErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <App />
          <StartupComplete />
        </AuthProvider>
      </BrowserRouter>
    </StartupErrorBoundary>
  </React.StrictMode>,
);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.warn("Strimmer offline support could not be enabled:", error);
    });
  });
}
