"use client";

import { useEffect } from "react";

/** The last line: even the root layout failed. Plain HTML and inline styles, since the app's own styles may not be there. */
export default function GlobalError({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  const btn = { padding: "8px 16px", borderRadius: 6, border: "1px solid #d6d3d1", background: "#fff", fontSize: 14, cursor: "pointer", marginRight: 8 } as const;
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif", margin: 0, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#fafaf9", color: "#1c1917" }}>
        <main style={{ maxWidth: 380, padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 20, margin: "0 0 8px" }}>MannaBooks hit a problem</h1>
          <p style={{ color: "#57534e", lineHeight: 1.5, margin: "0 0 20px" }}>Nothing you saved is lost. Try again, or reload the page.</p>
          {error?.digest && <p style={{ color: "#a8a29e", fontSize: 12 }}>Reference {error.digest}</p>}
          <button type="button" style={{ ...btn, background: "#065f46", color: "#fff", border: "none" }} onClick={() => unstable_retry()}>Try again</button>
          <button type="button" style={btn} onClick={() => window.location.reload()}>Reload</button>
        </main>
      </body>
    </html>
  );
}
