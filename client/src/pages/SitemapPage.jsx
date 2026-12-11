import React from "react";
import { useNavigate, Link } from "react-router-dom";
import { Footer } from "../components/Footer";
import { PortalIcon } from "../components/PortalIcons";

export function SitemapPage() {
  const navigate = useNavigate();
  
  const routes = [
    { path: "/", name: "Landing Page" },
    { path: "/login", name: "Sign In / Register" },
    { path: "/dashboard", name: "Dashboard" },
    { path: "/explore", name: "Explore Resources" },
    { path: "/settings", name: "Account Settings" },
    { path: "/admin", name: "Admin Panel" },
    { path: "/privacy", name: "Privacy Policy" },
    { path: "/terms", name: "Terms of Service" },
    { path: "/sitemap", name: "Sitemap" }
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh", background: "var(--glass-bg-subtle)", color: "var(--glass-text-primary)" }}>
      <main style={{ flex: 1, padding: "32px 24px", maxWidth: "800px", margin: "0 auto", width: "100%" }}>
        <button
          onClick={() => navigate(-1)}
          className="action-button neutral"
          style={{ display: "inline-flex", alignItems: "center", gap: "8px", marginBottom: "24px", fontSize: "0.875rem" }}
          type="button"
        >
          <PortalIcon name="arrow-left" size={15} />
          <span>Back</span>
        </button>
        <div className="section-card" style={{ padding: "32px" }}>
          <h1 style={{ marginTop: 0, marginBottom: "12px", fontSize: "1.75rem", fontWeight: 600, color: "var(--glass-text-primary)" }}>Sitemap</h1>
          <p className="muted" style={{ marginBottom: "24px" }}>
            A complete overview of the Campus Knowledge Hub structure to help you navigate the platform.
          </p>

          <ul style={{ listStyleType: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "16px" }}>
            {routes.map(route => (
              <li key={route.path}>
                <Link
                  to={route.path}
                  style={{
                    color: "var(--accent-primary)",
                    textDecoration: "none",
                    fontSize: "1rem",
                    fontWeight: 500,
                    display: "inline-block",
                    padding: "4px 0"
                  }}
                  onMouseOver={(e) => e.target.style.textDecoration = "underline"}
                  onMouseOut={(e) => e.target.style.textDecoration = "none"}
                >
                  {route.name}
                </Link>
                <div className="muted" style={{ fontSize: "0.8125rem", marginTop: "2px" }}>
                  Route: {route.path}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </main>

      <Footer />
    </div>
  );
}
