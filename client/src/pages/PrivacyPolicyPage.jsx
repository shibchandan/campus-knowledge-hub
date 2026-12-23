import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { PortalIcon } from "../components/PortalIcons";

export function PrivacyPolicyPage() {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState("intro");

  const sections = [
    { id: "intro", title: "1. Introduction", icon: "info" },
    { id: "data", title: "2. Data We Collect", icon: "database" },
    { id: "usage", title: "3. Purpose & Retention", icon: "settings" },
    { id: "cookies", title: "4. Cookies & Storage", icon: "file-text" },
    { id: "thirdparty", title: "5. Third-Party Processors", icon: "users" },
    { id: "ai", title: "6. AI Data Processing", icon: "sparkles" },
    { id: "rights", title: "7. Your Rights & Deletion", icon: "shield" },
    { id: "children", title: "8. Minimum Age & Minors", icon: "user" },
    { id: "contact", title: "9. Grievance Contact", icon: "mail" }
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
            Last updated: December 2026 (Version 2026-12) • Applicable to users in India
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
              type="button"
            >
              {activeSection === section.id && (
                <div style={{ position: "absolute", left: 0, top: "18%", bottom: "18%", width: "3px", background: "var(--color-primary)", borderRadius: "0 2px 2px 0" }} />
              )}
              <PortalIcon name={section.icon} size={15} />
              <span>{section.title}</span>
            </button>
          ))}
        </div>

        <div style={{ flex: 1, lineHeight: "1.75", fontSize: "1rem" }}>
          <div id="intro" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="info" size={16} /></span>
              1. Introduction
            </h2>
            <p style={{ color: "var(--glass-text-secondary)", marginBottom: "12px" }}>
              Welcome to <strong>Campus Knowledge Hub</strong>. This Privacy Policy describes how we collect, use, store, share, and protect personal data when you access our academic portal in India, in alignment with India&apos;s <strong>Digital Personal Data Protection Act, 2023 (DPDP Act)</strong> and the Information Technology Rules.
            </p>
            <p className="surface-inset-box" style={{ color: "var(--glass-text-secondary)", borderLeft: "3px solid var(--color-primary)" }}>
              By creating an account or using the platform, you acknowledge this Privacy Policy and grant consent for the specified academic and platform operations. You may withdraw consent or delete your account at any time from Account Settings.
            </p>
          </div>

          <div id="data" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="database" size={16} /></span>
              2. Personal Data We Collect
            </h2>
            <div style={{ display: "grid", gap: "12px" }}>
              {[
                { title: "Account & Identity Data", desc: "Full name, email address, role (student, representative, admin), consent timestamps, and optional avatar image." },
                { title: "Academic & Verification Data", desc: "College affiliation, college student ID, official college email, and verification proof documents (ID card/fee receipt/bonafide certificate) submitted for student verification." },
                { title: "Security & Authentication Data", desc: "Bcrypt-hashed passwords, SHA-256 OTP hashes, encrypted 2FA TOTP secrets, refresh tokens, and IP addresses in security/audit logs." },
                { title: "Study Content, AI & Community Data", desc: "Uploaded study notes/resources, assignment threads, quiz submissions/scores, AI Studio/CampusBot prompts and attachments, community group messages, and blocked-user contact labels." },
                { title: "Payment & Order Metadata", desc: "Razorpay order IDs, payment IDs, INR amounts (including 5% platform fee and 18% GST), and purchase records. Card/UPI credentials are handled directly by Razorpay and are never stored by us." }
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
              3. Purpose, Security &amp; Retention
            </h2>
            <ul style={{ color: "var(--glass-text-secondary)", paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "10px", marginBottom: "16px" }}>
              <li>To authenticate accounts, verify college affiliations, and enforce role-based access control.</li>
              <li>To host and deliver notes, lectures, live classes, quizzes, assignments, and Marketplace purchases.</li>
              <li>To provide AI-assisted study answers and prevent spam, abuse, and security incidents.</li>
            </ul>
            <p style={{ color: "var(--glass-text-secondary)" }}>
              <strong>Retention Windows:</strong> Live assignment threads auto-expire after <strong>6 hours</strong>; refresh sessions expire after <strong>7 days</strong>; AI Q&amp;A history and security audit logs auto-expire after <strong>1 year</strong> unless cleared earlier. Account profiles and uploaded materials remain until you delete them. Statutory payment records are retained in anonymized form as required for Indian tax and accounting compliance.
            </p>
          </div>

          <div id="cookies" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="file-text" size={16} /></span>
              4. Cookies, Browser Storage &amp; Telemetry
            </h2>
            <ul style={{ color: "var(--glass-text-secondary)", paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "10px" }}>
              <li><strong>Essential Security Cookies:</strong> <code>campus_auth</code> (HttpOnly, Secure refresh token cookie) and <code>csrf_token</code> (CSRF protection cookie).</li>
              <li><strong>Browser Local Storage:</strong> Stores your active session state, selected college, light/dark theme preference, sidebar state, recent global searches, and local quiz study plans.</li>
              <li><strong>Performance Telemetry:</strong> We use <strong>Vercel Speed Insights</strong> to measure aggregated page-load performance (Core Web Vitals). We do not run third-party behavioral advertising trackers.</li>
            </ul>
          </div>

          <div id="thirdparty" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="users" size={16} /></span>
              5. Third-Party Service Providers
            </h2>
            <p style={{ color: "var(--glass-text-secondary)", marginBottom: "12px" }}>
              We <strong>do not sell</strong> your personal data. To operate the platform, necessary data is processed by:
            </p>
            <ul style={{ color: "var(--glass-text-secondary)", paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "8px" }}>
              <li><strong>Vercel &amp; Render:</strong> Frontend hosting/CDN/Speed Insights (Vercel) and backend API hosting (Render).</li>
              <li><strong>MongoDB Atlas:</strong> Cloud database storage for accounts, courses, quizzes, and history.</li>
              <li><strong>Cloudflare R2:</strong> Cloud object storage for uploaded PDFs, notes, and course files.</li>
              <li><strong>Google Gemini API:</strong> External AI model processing study prompts, accessible course excerpts, and attachments uploaded in AI Studio.</li>
              <li><strong>Razorpay:</strong> INR payment gateway for Marketplace courses, 30-day passes, and community capacity upgrades.</li>
              <li><strong>Jitsi Meet (meet.jit.si):</strong> Live classroom video conferencing (receives your display name, email, and audio/video stream when you join a room).</li>
              <li><strong>SMTP Email &amp; Google Fonts:</strong> OTP/notification emails and typography delivery.</li>
            </ul>
          </div>

          <div id="ai" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="sparkles" size={16} /></span>
              6. AI Study Studio &amp; CampusBot
            </h2>
            <p style={{ color: "var(--glass-text-secondary)" }}>
              Questions, relevant accessible course summaries, and attachments you submit in AI Studio or CampusBot are sent to the <strong>Google Gemini API</strong> to generate study answers, and saved to your personal AI History (with a 1-year auto-expiry or manual delete option). <strong>Do not upload passwords, government IDs, financial data, or sensitive personal information into AI prompts or attachments.</strong>
            </p>
          </div>

          <div id="rights" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="shield" size={16} /></span>
              7. Your Rights, Data Export &amp; Account Deletion
            </h2>
            <p style={{ color: "var(--glass-text-secondary)", marginBottom: "12px" }}>
              Under India&apos;s DPDP Act, 2023, you have the right to access and export your personal data, update inaccurate profile details, withdraw notification/optional consents, nominate a representative where applicable, and erase your account.
            </p>
            <p style={{ color: "var(--glass-text-secondary)" }}>
              You can directly <strong>download a JSON copy of your data</strong> and <strong>permanently delete your account</strong> from the Security tab on <Link to="/account" style={{ color: "var(--accent-primary)", textDecoration: "underline" }}>Account Settings</Link>. Deleting your account removes your profile, verification proof documents, personal uploads, AI history, notifications, and active sessions immediately.
            </p>
          </div>

          <div id="children" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="user" size={16} /></span>
              8. Minimum Age &amp; Children&apos;s Privacy
            </h2>
            <p style={{ color: "var(--glass-text-secondary)" }}>
              Under India&apos;s DPDP Act, 2023, individuals under 18 years of age are legally children requiring verifiable parental/guardian consent. At present, self-registration requires users to be <strong>18 years of age or older</strong>. If we expand access to learners aged 14–17 in the future, it will require verifiable parent/guardian consent and exclude any behavioral tracking or targeted advertising. If an under-age account is created without authorization, contact us for immediate removal.
            </p>
          </div>

          <div id="contact" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="mail" size={16} /></span>
              9. Grievance Redressal &amp; Contact
            </h2>
            <p style={{ color: "var(--glass-text-secondary)" }}>
              For privacy questions, consent withdrawal, copyright takedowns, or grievances under the DPDP Act / IT Rules, contact the Platform Administrator &amp; Grievance Officer at <strong>shibchandan11@gmail.com</strong>. We aim to acknowledge requests within 72 hours and resolve grievances within 15 days.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
