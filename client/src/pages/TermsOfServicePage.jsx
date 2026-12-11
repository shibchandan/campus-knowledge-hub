import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { PortalIcon } from "../components/PortalIcons";

export function TermsOfServicePage() {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState("acceptance");

  const sections = [
    { id: "acceptance", title: "1. Acceptance", icon: "check-circle" },
    { id: "accounts", title: "2. User Accounts", icon: "user" },
    { id: "acceptable", title: "3. Acceptable Use", icon: "shield" },
    { id: "termination", title: "4. Termination", icon: "x" },
    { id: "disclaimer", title: "5. Disclaimer", icon: "alert" }
  ];

  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY + 200;
      for (const section of sections) {
        const element = document.getElementById(section.id);
        if (element && element.offsetTop <= scrollPosition && (element.offsetTop + element.offsetHeight) > scrollPosition) {
          setActiveSection(section.id);
        }
      }
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToSection = (id) => {
    const element = document.getElementById(id);
    if (element) {
      const y = element.getBoundingClientRect().top + window.scrollY - 120;
      window.scrollTo({ top: y, behavior: "smooth" });
      setActiveSection(id);
    }
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "var(--glass-bg-subtle)",
      color: "var(--glass-text-primary)",
      fontFamily: "Inter, system-ui, sans-serif"
    }}>
      {/* Hero Header */}
      <div style={{
        background: "var(--glass-bg)",
        borderBottom: "1px solid var(--glass-border)",
        padding: "48px 32px 36px"
      }}>
        <div style={{ maxWidth: "1000px", margin: "0 auto" }}>
          <button
            onClick={() => navigate(-1)}
            className="action-button neutral"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              marginBottom: "24px",
              fontSize: "0.875rem"
            }}
            type="button"
          >
            <PortalIcon name="arrow-left" size={15} />
            <span>Back to Platform</span>
          </button>

          <h1 style={{
            fontSize: "clamp(2rem, 4vw, 2.75rem)",
            fontWeight: 600,
            margin: "0 0 8px 0",
            color: "var(--glass-text-primary)"
          }}>
            Terms of Service
          </h1>
          <p style={{ color: "var(--glass-text-muted)", fontSize: "0.95rem", margin: 0 }}>
            Last updated: June 2026
          </p>
        </div>
      </div>

      <div style={{
        maxWidth: "1000px",
        margin: "0 auto",
        padding: "40px 32px",
        display: "flex",
        gap: "48px",
        position: "relative"
      }}>
        {/* Sidebar Navigation */}
        <div style={{
          width: "240px",
          flexShrink: 0,
          position: "sticky",
          top: "96px",
          alignSelf: "flex-start",
          display: "flex",
          flexDirection: "column",
          gap: "4px"
        }} className="hide-on-mobile">
          <style>{`
            @media (max-width: 768px) { .hide-on-mobile { display: none !important; } }
            .policy-section { scroll-margin-top: 96px; }
          `}</style>

          <h3 style={{ fontSize: "0.8125rem", fontWeight: 500, color: "var(--glass-text-muted)", margin: "0 0 12px 12px" }}>
            Contents
          </h3>

          {sections.map(section => (
            <button
              key={section.id}
              onClick={() => scrollToSection(section.id)}
              style={{
                textAlign: "left",
                background: activeSection === section.id ? "var(--glass-bg-hover)" : "transparent",
                border: "none",
                color: activeSection === section.id ? "var(--glass-text-primary)" : "var(--glass-text-secondary)",
                padding: "8px 12px",
                borderRadius: "8px",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "10px",
                fontSize: "0.875rem",
                fontWeight: activeSection === section.id ? 600 : 400,
                position: "relative",
                transition: "background-color 150ms cubic-bezier(0.22, 1, 0.36, 1), color 150ms cubic-bezier(0.22, 1, 0.36, 1)"
              }}
            >
              {activeSection === section.id && (
                <div style={{ position: "absolute", left: 0, top: "18%", bottom: "18%", width: "3px", background: "var(--color-primary)", borderRadius: "0 2px 2px 0" }} />
              )}
              <PortalIcon name={section.icon} size={15} />
              <span>{section.title}</span>
            </button>
          ))}
        </div>

        {/* Main Content */}
        <div style={{ flex: 1, lineHeight: "1.75", fontSize: "1rem" }}>

          <div id="acceptance" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="check-circle" size={16} /></span>
              1. Acceptance of Terms
            </h2>
            <p className="surface-inset-box" style={{ color: "var(--glass-text-secondary)" }}>
              By accessing or using Campus Knowledge Hub, you agree to be bound by these Terms of Service. If you do not agree, please do not use our services.
            </p>
          </div>

          <div id="accounts" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="user" size={16} /></span>
              2. User Accounts
            </h2>
            <p style={{ color: "var(--glass-text-secondary)", marginBottom: "16px" }}>
              You are responsible for maintaining the security of your account and password. The platform cannot and will not be liable for any loss or damage from your failure to comply with this security obligation.
            </p>
          </div>

          <div id="acceptable" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="shield" size={16} /></span>
              3. Acceptable Use
            </h2>
            <p style={{ color: "var(--glass-text-secondary)", marginBottom: "16px" }}>
              You agree not to use the platform for any illegal or unauthorized purpose. You must not violate any laws in your jurisdiction (including but not limited to copyright laws).
            </p>
            <p className="surface-inset-box" style={{ color: "var(--glass-text-secondary)", borderLeft: "3px solid var(--color-primary)" }}>
              For representatives managing college profiles, you agree to post accurate and verified information regarding branches, cut-offs, and placements.
            </p>
          </div>

          <div id="termination" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="x" size={16} /></span>
              4. Termination
            </h2>
            <p style={{ color: "var(--glass-text-secondary)", marginBottom: "16px" }}>
              We reserve the right to suspend or terminate your account at any time, with or without cause, including for any violation of these Terms of Service.
            </p>
          </div>

          <div id="disclaimer" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="alert" size={16} /></span>
              5. Disclaimer of Warranties
            </h2>
            <p style={{ color: "var(--glass-text-secondary)", marginBottom: "16px" }}>
              The service is provided "as is". We make no warranties, expressed or implied, and hereby disclaim all warranties, including without limitation, implied warranties or conditions of merchantability or fitness for a particular purpose.
            </p>
          </div>

        </div>
      </div>
    </div>
  );
}
