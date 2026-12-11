import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { PortalIcon } from "../components/PortalIcons";

export function PrivacyPolicyPage() {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState("intro");

  const sections = [
    { id: "intro", title: "Introduction", icon: "info" },
    { id: "data", title: "Data We Collect", icon: "database" },
    { id: "usage", title: "How We Use Data", icon: "settings" },
    { id: "thirdparty", title: "Third-Party Services", icon: "users" },
    { id: "rights", title: "Your Rights", icon: "shield" },
    { id: "children", title: "Children's Privacy", icon: "user" },
    { id: "contact", title: "Contact Us", icon: "mail" }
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
            Privacy Policy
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

          <div id="intro" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="info" size={16} /></span>
              1. Introduction
            </h2>
            <p style={{ color: "var(--glass-text-secondary)", marginBottom: "16px" }}>
              Welcome to <strong>Campus Knowledge Hub</strong>. We respect your privacy and are committed to protecting your personal data. This privacy policy explains how we collect, use, and safeguard your information when you use our platform.
            </p>
          </div>

          <div id="data" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="database" size={16} /></span>
              2. Data We Collect
            </h2>
            <p style={{ color: "var(--glass-text-secondary)", marginBottom: "16px" }}>We may collect and process the following data about you:</p>

            <div style={{ display: "grid", gap: "12px" }}>
              {[
                { title: "Identity Data", desc: "First name, last name, and college affiliation." },
                { title: "Contact Data", desc: "Email address." },
                { title: "Security Data", desc: "Passwords (securely hashed) and authentication tokens." },
                { title: "Usage Data", desc: "Information about how you use our application." }
              ].map((item, i) => (
                <div key={i} className="surface-inset-box" style={{ display: "flex", gap: "12px", alignItems: "flex-start" }}>
                  <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--color-primary)", marginTop: "8px", flexShrink: 0 }} />
                  <div>
                    <strong style={{ display: "block", color: "var(--glass-text-primary)", marginBottom: "2px", fontWeight: 600 }}>{item.title}</strong>
                    <span style={{ color: "var(--glass-text-secondary)", fontSize: "0.9375rem" }}>{item.desc}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div id="usage" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="settings" size={16} /></span>
              3. How We Use Your Data
            </h2>
            <ul style={{ color: "var(--glass-text-secondary)", paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "10px" }}>
              <li>To authenticate you and provide access to your account.</li>
              <li>To manage college structures, courses, notices, and quizzes securely.</li>
              <li>To communicate important updates regarding your account or our services.</li>
            </ul>
          </div>

          <div id="thirdparty" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="users" size={16} /></span>
              4. Third-Party Services
            </h2>
            <p className="surface-inset-box" style={{ color: "var(--glass-text-secondary)", borderLeft: "3px solid var(--color-primary)" }}>
              We <strong>do not</strong> sell your personal data. We may share necessary data with trusted third-party service providers (such as cloud hosting providers and database services like MongoDB Atlas) strictly for the purpose of operating our platform.
            </p>
          </div>

          <div id="rights" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="shield" size={16} /></span>
              5. Your Rights &amp; Data Deletion
            </h2>
            <p style={{ color: "var(--glass-text-secondary)", marginBottom: "16px" }}>
              Depending on your location (e.g., under GDPR or the DPDP Act), you have the right to access, correct, or request deletion of your personal data.
            </p>
            <p style={{ color: "var(--glass-text-secondary)" }}>
              You can delete your account and all associated personal data directly from the <Link to="/account" style={{ color: "var(--accent-primary)", textDecoration: "underline" }}>Account Settings</Link> page inside the application.
            </p>
          </div>

          <div id="children" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="user" size={16} /></span>
              6. Children&apos;s Privacy
            </h2>
            <p style={{ color: "var(--glass-text-secondary)" }}>
              Our platform is designed strictly for college students and adults. We do not knowingly collect personal data from anyone under the age of 13. If we become aware that we have collected personal data from a child under 13 without verification of parental consent, we will take steps to remove that information from our servers immediately.
            </p>
          </div>

          <div id="contact" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="mail" size={16} /></span>
              7. Contact Us
            </h2>
            <p style={{ color: "var(--glass-text-secondary)" }}>
              If you have any questions about this privacy policy, please contact the platform administrator at <strong>shibchandan11@gmail.com</strong>.
            </p>
          </div>

        </div>
      </div>
    </div>
  );
}
