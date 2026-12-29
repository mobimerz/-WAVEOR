"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div style={{ minHeight: "60vh", display: "grid", placeContent: "center", justifyItems: "center", textAlign: "center", gap: 16, padding: 24 }}>
      <h1 style={{ fontSize: "2rem", margin: 0 }}>Something went wrong</h1>
      <p>The page could not load. Your cart is safe.</p>
      <button className="btn" onClick={reset}>Try again</button>
    </div>
  );
}
