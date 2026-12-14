import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useCollege } from "../college/CollegeContext";
import { useTheme } from "../theme/ThemeContext";
import { PortalIcon } from "../components/PortalIcons";
import { Footer } from "../components/Footer";
import { normalizeSearchValue } from "../lib/stringUtils";
import "./LandingPage.css";

const CORE_MODULES = [
  {
    title: "Syllabi, Notes & PYQs",
    description: "Browse verified department courses, semester subjects, syllabus outlines, and previous year question papers.",
    to: "/notes",
    icon: "books"
  },
  {
    title: "Lectures, Live Classes & Quizzes",
    description: "Access organized lecture series, live session schedules, and timed quizzes in one academic flow.",
    to: "/lectures",
    icon: "lecture"
  },
  {
    title: "AI Study Studio & Assignments",
    description: "Use study tools alongside course materials and track live assignment threads and submissions.",
    to: "/ai-studio",
    icon: "sparkles"
  },
  {
    title: "Campus Community & Marketplace",
    description: "Collaborate in college channels, manage representative updates, and browse campus listings.",
    to: "/community",
    icon: "users"
  }
];

const WORKFLOW_STEPS = [
  {
    step: "Step 01",
    title: "Select your institution",
    description: "Pick your college or university to load verified programs, branches, and notices."
  },
  {
    step: "Step 02",
    title: "Open your branch and semester",
    description: "Navigate straight to semester-wise subjects with syllabi, notes, PYQs, and lectures."
  },
  {
    step: "Step 03",
    title: "Study, submit, and collaborate",
    description: "Sign in with your campus role to submit assignments, take quizzes, and contribute materials."
  }
];

export function LandingPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { colleges, visibleColleges = colleges, selectedCollege, selectCollegeById } = useCollege();
  const { theme, toggleTheme } = useTheme();
  const [search, setSearch] = useState("");

  const previewColleges = useMemo(() => {
    const term = normalizeSearchValue(search);
    const list = visibleColleges.filter((college) => {
      if (!term) return true;
      return (
        normalizeSearchValue(college.name).includes(term) ||
        normalizeSearchValue(college.shortName).includes(term) ||
        normalizeSearchValue(college.location).includes(term)
      );
    });
    return list.slice(0, 5);
  }, [visibleColleges, search]);

  function handleSelectCollege(collegeId) {
    selectCollegeById(collegeId);
    navigate("/dashboard");
  }

  return (
    <div className="landing-shell">
      <header className="landing-header">
        <div className="landing-header-inner">
          <Link to="/" className="landing-brand">
            <img
              src="/logo.png"
              alt="Campus Knowledge Hub"
              width={32}
              height={32}
              className="landing-brand-logo"
            />
            <span className="landing-brand-name">Campus Knowledge Hub</span>
          </Link>

          <nav className="landing-nav" aria-label="Primary navigation">
            <Link to="/colleges" className="landing-nav-link">Colleges</Link>
            <Link to="/dashboard" className="landing-nav-link">Academic Overview</Link>
            <Link to="/notes" className="landing-nav-link">Notes & PYQs</Link>
            <Link to="/sitemap" className="landing-nav-link">Sitemap</Link>
          </nav>

          <div className="landing-header-actions">
            <button
              type="button"
              className="landing-theme-btn"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Light mode" : "Dark mode"}
            >
              <PortalIcon name={theme === "dark" ? "sun" : "moon"} size={16} />
            </button>

            {isAuthenticated ? (
              <Link to={user?.role === "student" ? "/dashboard" : "/panel"} className="action-button primary">
                {user?.role === "student" ? "Open Dashboard" : "Open Panel"}
              </Link>
            ) : (
              <Link to="/login" className="action-button primary">
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="landing-main">
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <p className="landing-eyebrow">Academic Knowledge & Campus Portal</p>
            <h1 className="landing-title">
              Course syllabi, verified notes, and campus workflows in one place.
            </h1>
            <p className="landing-subtitle">
              Built for students, class representatives, and faculty coordinators to organize
              semester resources, previous year papers, live classes, quizzes, and notices by institution.
            </p>

            <div className="landing-cta-row">
              {selectedCollege ? (
                <Link to="/dashboard" className="action-button primary">
                  <span>Continue to {selectedCollege.shortName || selectedCollege.name}</span>
                  <PortalIcon name="arrow-right" size={15} />
                </Link>
              ) : (
                <Link to="/colleges" className="action-button primary">
                  <span>Browse all colleges</span>
                  <PortalIcon name="arrow-right" size={15} />
                </Link>
              )}

              <Link to="/colleges" className="action-button neutral">
                <PortalIcon name="building" size={15} />
                <span>Select institution</span>
              </Link>

              {!isAuthenticated ? (
                <Link to="/login" className="action-button neutral">
                  Sign in / Register
                </Link>
              ) : null}
            </div>

            <div className="landing-meta-strip">
              <div className="landing-meta-item">
                <span className="landing-meta-value">{visibleColleges.length}</span>
                <span className="landing-meta-label">Institutions listed</span>
              </div>
              <div className="landing-meta-item">
                <span className="landing-meta-value">4 roles</span>
                <span className="landing-meta-label">Guest, student, rep, admin</span>
              </div>
              <div className="landing-meta-item">
                <span className="landing-meta-value">Semester-indexed</span>
                <span className="landing-meta-label">Notes, PYQs, syllabus & quizzes</span>
              </div>
            </div>
          </div>

          <div className="landing-picker-card">
            <div className="landing-picker-head">
              <h2>Quick College Jump</h2>
              <span className="landing-picker-count">{visibleColleges.length} available</span>
            </div>

            <div className="landing-picker-search-wrap">
              <span className="landing-picker-search-icon">
                <PortalIcon name="search" size={15} />
              </span>
              <input
                type="search"
                className="landing-picker-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search IIT, NIT, university, or city"
                aria-label="Search colleges"
              />
            </div>

            <div className="landing-picker-list">
              {previewColleges.length ? (
                previewColleges.map((college) => (
                  <button
                    key={college.id}
                    type="button"
                    className="landing-picker-item"
                    onClick={() => handleSelectCollege(college.id)}
                  >
                    <span>
                      <span className="landing-picker-item-name">{college.shortName || college.name}</span>
                      <span className="landing-picker-item-loc">{college.location || "Campus portal"}</span>
                    </span>
                    <PortalIcon name="chevron-right" size={15} />
                  </button>
                ))
              ) : (
                <p className="muted" style={{ margin: "4px 0", fontSize: "0.875rem" }}>
                  No colleges matched &ldquo;{search}&rdquo;.
                </p>
              )}
            </div>

            <Link to="/colleges" className="landing-picker-all-link">
              <span>View full college directory & filters</span>
              <PortalIcon name="arrow-right" size={14} />
            </Link>
          </div>
        </section>

        <section>
          <div className="landing-section-head">
            <h2>Everything organized by semester</h2>
            <p>Jump straight into the academic tools available inside your college portal.</p>
          </div>

          <div className="landing-feature-grid">
            {CORE_MODULES.map((item) => (
              <Link key={item.to} to={item.to} className="landing-feature-card">
                <span className="landing-feature-icon">
                  <PortalIcon name={item.icon} size={18} />
                </span>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </Link>
            ))}
          </div>
        </section>

        <section>
          <div className="landing-section-head">
            <h2>How it works</h2>
            <p>Structured access without extra setup.</p>
          </div>

          <div className="landing-workflow-grid">
            {WORKFLOW_STEPS.map((item) => (
              <div key={item.step} className="landing-workflow-step">
                <span className="landing-step-num">{item.step}</span>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
