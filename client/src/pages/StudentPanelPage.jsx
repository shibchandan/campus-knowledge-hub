import { useEffect, useMemo, useState } from "react";
import { SectionCard } from "../components/SectionCard";
import { SkeletonCard } from "../components/LoadingStates";
import { SearchInput } from "../components/SearchInput";
import { HighlightText } from "../components/HighlightText";
import { PortalIcon } from "../components/PortalIcons";
import { useDebounce } from "../hooks/useDebounce";
import { apiClient } from "../lib/apiClient";
import { useAuth } from "../auth/AuthContext";
import { Link } from "react-router-dom";

export function StudentPanelPage() {
  const { user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [sortBy, setSortBy] = useState("college-asc");

  useEffect(() => {
    async function loadApproved() {
      setLoading(true);
      setError("");

      try {
        const response = await apiClient.get("/governance/approved-courses");
        setCourses(response.data.data);
      } catch (requestError) {
        setError(requestError.response?.data?.message || "Failed to load approved colleges.");
      } finally {
        setLoading(false);
      }
    }

    loadApproved();
  }, []);

  const filteredCourses = useMemo(() => {
    const term = debouncedSearch.trim().toLowerCase();
    const items = courses.filter((item) => {
      if (!term) {
        return true;
      }

      return (
        item.collegeName.toLowerCase().includes(term) ||
        item.courseName.toLowerCase().includes(term) ||
        (item.addedByRepresentative?.fullName || "").toLowerCase().includes(term)
      );
    });

    items.sort((left, right) => {
      if (sortBy === "semester-desc") {
        return right.semesterCount - left.semesterCount;
      }

      if (sortBy === "course-asc") {
        return left.courseName.localeCompare(right.courseName);
      }

      return left.collegeName.localeCompare(right.collegeName);
    });

    return items;
  }, [courses, debouncedSearch, sortBy]);

  const stats = useMemo(
    () => [
      {
        label: "Approved colleges",
        value: new Set(courses.map((item) => item.collegeName)).size,
        note: "Student-visible institutions",
        icon: "building"
      },
      {
        label: "Course entries",
        value: courses.length,
        note: "Approved academic listings",
        icon: "books"
      },
      {
        label: "Longest program",
        value: courses.length ? `${Math.max(...courses.map((item) => item.semesterCount))} semesters` : "0",
        note: "Useful for planning",
        icon: "clock"
      }
    ],
    [courses]
  );

  return (
    <div className="page-stack">
      {(!user?.collegeName || user?.studentVerificationStatus === "pending") && (
        <div
          className="status-banner warning"
          style={{
            marginBottom: "20px",
            padding: "14px 16px",
            borderRadius: "10px",
            background: "rgba(217, 119, 6, 0.08)",
            border: "1px solid rgba(217, 119, 6, 0.24)",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            color: "#d97706"
          }}
        >
          <PortalIcon name="alert" size={16} />
          <p style={{ fontWeight: 500, fontSize: "0.875rem", margin: 0 }}>
            {!user?.collegeName
              ? <span>Action required: go to <Link to="/account" style={{ color: "inherit", textDecoration: "underline" }}>Account Settings</Link> to submit your college details and unlock your dashboard.</span>
              : "Your college verification is pending admin approval. Some features may be restricted."
            }
          </p>
        </div>
      )}
      <section className="overview-hero-band">
        <div className="overview-hero-main">
          <div className="overview-hero-header">
            <span className="overview-eyebrow-chip">
              <PortalIcon name="books" size={14} />
              <span>Student panel</span>
            </span>
            <h1 className="overview-hero-title">
              {user?.collegeName ? `${user.collegeName} Hub` : "Student Dashboard"}
            </h1>
            <p className="overview-hero-subtitle">
              View admin-approved colleges and courses available on the platform.
            </p>
          </div>

          {error ? <p className="auth-error">{error}</p> : null}

          <div className="overview-stat-strip">
            {stats.map((item) => (
              <article className="overview-stat-tile" key={item.label}>
                <div className="stat-tile-header">
                  <span className="stat-tile-icon">
                    <PortalIcon name={item.icon} size={16} />
                  </span>
                  <p className="overview-stat-label">{item.label}</p>
                </div>
                <h2 className="stat-tile-value">{item.value}</h2>
                <p className="stat-tile-note">{item.note}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <SectionCard
        title="Approved Course Directory"
        description="Search and sort what students can currently access."
      >
        <div className="toolbar-grid">
          <SearchInput
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onClear={() => setSearch("")}
            isPending={search !== debouncedSearch}
            placeholder="Search college or course"
          />
          <select
            id="sortBy"
            name="sortBy"
            className="college-search"
            onChange={(event) => setSortBy(event.target.value)}
            value={sortBy}
          >
            <option value="college-asc">Sort by college</option>
            <option value="course-asc">Sort by course</option>
            <option value="semester-desc">Sort by semester count</option>
          </select>
        </div>

        {loading ? <SkeletonCard count={3} /> : null}
        {!loading && filteredCourses.length === 0 ? (
          debouncedSearch ? (
            <div className="search-empty-state" style={{ padding: "32px", textAlign: "center", background: "var(--glass-bg-subtle)", borderRadius: "10px", border: "1px dashed var(--glass-border-strong)" }}>
              <p className="muted" style={{ marginBottom: "8px" }}>No results found for "{debouncedSearch}"</p>
              <p style={{ fontSize: "0.875rem", color: "var(--glass-text-muted)", margin: 0 }}>Check for typos or try searching by a different term.</p>
            </div>
          ) : (
            <p className="muted">No approved college-course data available yet.</p>
          )
        ) : null}
        <div className="panel-list">
          {filteredCourses.map((item) => (
            <article className="panel-card" key={item._id}>
              <h3><HighlightText text={item.collegeName} highlight={debouncedSearch} /></h3>
              <p className="muted">
                Course: <HighlightText text={item.courseName} highlight={debouncedSearch} /> | Semesters: {item.semesterCount}
              </p>
              <p className="muted">Added by: <HighlightText text={item.addedByRepresentative?.fullName || "Representative"} highlight={debouncedSearch} /></p>
            </article>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
