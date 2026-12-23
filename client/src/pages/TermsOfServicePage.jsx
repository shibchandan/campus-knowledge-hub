import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { PortalIcon } from "../components/PortalIcons";

export function TermsOfServicePage() {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState("acceptance");

  const sections = [
    { id: "acceptance", title: "1. Acceptance & Eligibility", icon: "check-circle" },
    { id: "accounts", title: "2. Accounts & Roles", icon: "user" },
    { id: "acceptable", title: "3. Acceptable Use & IP", icon: "shield" },
    { id: "payments", title: "4. Payments & Non-Refunds", icon: "shopping-bag" },
    { id: "ai-live", title: "5. AI Tools & Live Classes", icon: "sparkles" },
    { id: "termination", title: "6. Termination", icon: "x" },
    { id: "liability", title: "7. Disclaimers & Liability", icon: "alert" },
    { id: "law", title: "8. Governing Law & Contact", icon: "mail" }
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
            Terms of Service
          </h1>
          <p style={{ color: "var(--glass-text-muted)", fontSize: "0.95rem", margin: 0 }}>
            Last updated: December 2026 (Version 2026-12) • Governed by the laws of India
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
          <div id="acceptance" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="check-circle" size={16} /></span>
              1. Acceptance &amp; Eligibility
            </h2>
            <p className="surface-inset-box" style={{ color: "var(--glass-text-secondary)" }}>
              By accessing or using Campus Knowledge Hub, you agree to these Terms of Service and our <Link to="/privacy" style={{ color: "var(--accent-primary)", textDecoration: "underline" }}>Privacy Policy</Link>. Currently, the platform is intended for users in <strong>India aged 18 years or older</strong> (unless future parental/guardian verification is explicitly enabled).
            </p>
          </div>

          <div id="accounts" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="user" size={16} /></span>
              2. Accounts &amp; Representative Responsibilities
            </h2>
            <p style={{ color: "var(--glass-text-secondary)", marginBottom: "12px" }}>
              You are responsible for keeping your login credentials and 2FA authenticator codes confidential. Account sharing, impersonating faculty or students, or submitting falsified college verification proofs is prohibited.
            </p>
            <p className="surface-inset-box" style={{ color: "var(--glass-text-secondary)", borderLeft: "3px solid var(--color-primary)" }}>
              Representatives managing college profiles must publish accurate, verified information regarding courses, branches, notices, quizzes, and resources.
            </p>
          </div>

          <div id="acceptable" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="shield" size={16} /></span>
              3. Acceptable Use, User Content &amp; Copyright
            </h2>
            <ul style={{ color: "var(--glass-text-secondary)", paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "8px", marginBottom: "14px" }}>
              <li>You must not scrape, reverse-engineer, bypass access/payment/quiz PIN controls, upload malware, or attempt prompt injection against AI tools.</li>
              <li>You retain ownership of original notes/materials you upload and grant Campus Knowledge Hub a non-exclusive license to host, index (including text extraction for authorized search/AI study grounding), and display them according to your selected visibility tier.</li>
              <li><strong>Copyright &amp; Takedowns (Copyright Act, 1957 / IT Rules, 2021):</strong> Do not upload pirated textbooks, exam leaks, or copyrighted content without authorization. Copyright owners may report infringement via the in-app Report action or by emailing <strong>shibchandan11@gmail.com</strong>; verified infringing items are removed promptly.</li>
            </ul>
          </div>

          <div id="payments" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="shopping-bag" size={16} /></span>
              4. Payments, Fees, GST &amp; Non-Refundable Policy
            </h2>
            <ul style={{ color: "var(--glass-text-secondary)", paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "8px" }}>
              <li>Paid Marketplace courses, 30-day basic passes, assignment unlocks, and community capacity upgrades are priced in <strong>INR</strong> and processed via <strong>Razorpay</strong>. Marketplace items include a disclosed <strong>5% platform fee</strong> and <strong>18% GST</strong>.</li>
              <li><strong>30-Day Passes:</strong> Basic passes grant 30 days of access as a one-time payment without automatic recurring billing.</li>
              <li><strong>Strict Non-Refundable Policy:</strong> Because digital study materials, course unlocks, passes, and capacity upgrades are provisioned immediately upon payment verification, <strong>all completed purchases are non-refundable</strong>, except in cases of verified duplicate charges or failed-delivery debits where Razorpay payment succeeded without unlocking access. Report billing issues within 7 days to <strong>shibchandan11@gmail.com</strong>.</li>
            </ul>
          </div>

          <div id="ai-live" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="sparkles" size={16} /></span>
              5. AI Tools &amp; Third-Party Live Classes
            </h2>
            <p style={{ color: "var(--glass-text-secondary)", marginBottom: "12px" }}>
              AI Studio and CampusBot are powered by the <strong>Google Gemini API</strong>. AI outputs are study aids only and may contain factual or mathematical errors — always verify against your official syllabus, instructors, and textbooks. We make no guarantee regarding exam scores or academic outcomes.
            </p>
            <p style={{ color: "var(--glass-text-secondary)" }}>
              Live Classes embed third-party <strong>Jitsi Meet (meet.jit.si)</strong> rooms and are governed additionally by Jitsi&apos;s service terms and privacy practices.
            </p>
          </div>

          <div id="termination" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="x" size={16} /></span>
              6. Suspension &amp; Termination
            </h2>
            <p style={{ color: "var(--glass-text-secondary)" }}>
              We may suspend or terminate accounts that violate these Terms, abuse AI or community features, or infringe intellectual property. You may delete your account anytime from <Link to="/account" style={{ color: "var(--accent-primary)", textDecoration: "underline" }}>Account Settings</Link>.
            </p>
          </div>

          <div id="liability" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="alert" size={16} /></span>
              7. Disclaimers, Liability &amp; Indemnity
            </h2>
            <p style={{ color: "var(--glass-text-secondary)", marginBottom: "12px" }}>
              The platform is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without warranties of uninterrupted availability or academic accuracy. To the maximum extent permitted under Indian law, Campus Knowledge Hub&apos;s aggregate liability for any claim arising from the platform shall not exceed the total fees paid by you to Campus Knowledge Hub in the three (3) months preceding the claim, and we shall not be liable for indirect or consequential damages.
            </p>
            <p style={{ color: "var(--glass-text-secondary)" }}>
              You agree to indemnify Campus Knowledge Hub against third-party claims arising from content you upload or your breach of these Terms.
            </p>
          </div>

          <div id="law" className="policy-section" style={{ marginBottom: "48px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--glass-text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="stat-tile-icon"><PortalIcon name="mail" size={16} /></span>
              8. Governing Law, Disputes &amp; Contact
            </h2>
            <p style={{ color: "var(--glass-text-secondary)" }}>
              These Terms are governed by the <strong>laws of India</strong>, and competent courts in India shall have exclusive jurisdiction over disputes. Contact &amp; grievance notices may be sent to <strong>shibchandan11@gmail.com</strong>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
