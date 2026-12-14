import { Link } from "react-router-dom";

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer
      style={{
        marginTop: "auto",
        padding: "2rem 1rem",
        borderTop: "1px solid var(--glass-border)",
        background: "transparent",
        color: "var(--glass-text-secondary)",
        fontSize: "0.875rem",
        textAlign: "center"
      }}
    >
      <div
        style={{
          maxWidth: "1120px",
          margin: "0 auto",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "0.75rem"
        }}
      >
        <div style={{ display: "flex", gap: "1.5rem", flexWrap: "wrap", justifyContent: "center" }}>
          <Link to="/colleges" style={{ color: "var(--glass-text-secondary)", textDecoration: "none" }}>
            Colleges
          </Link>
          <Link to="/privacy" style={{ color: "var(--glass-text-secondary)", textDecoration: "none" }}>
            Privacy Policy
          </Link>
          <Link to="/terms" style={{ color: "var(--glass-text-secondary)", textDecoration: "none" }}>
            Terms of Service
          </Link>
          <Link to="/sitemap" style={{ color: "var(--glass-text-secondary)", textDecoration: "none" }}>
            Sitemap
          </Link>
        </div>
        <div style={{ color: "var(--glass-text-muted)" }}>
          &copy; {currentYear} Campus Knowledge Hub. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
