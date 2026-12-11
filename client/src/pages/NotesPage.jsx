import { useEffect, useState, useMemo } from "react";
import { useCollege } from "../college/CollegeContext";
import { SectionCard } from "../components/SectionCard";
import { PortalIcon } from "../components/PortalIcons";
import { apiClient, buildAuthorizedApiUrl } from "../lib/apiClient";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useToast } from "../ui/ToastContext";

const CATEGORY_LABELS = {
  notice: { label: "Notice", icon: "notice" },
  syllabus: { label: "Syllabus", icon: "syllabus" },
  books: { label: "Books", icon: "books" },
  "class-notes": { label: "Class Notes", icon: "class-notes" },
  "pdf-ppt": { label: "PDF / PPT", icon: "pdf-ppt" },
  lecture: { label: "Lecture", icon: "lecture" },
  lab: { label: "Lab", icon: "lab" },
  pyq: { label: "PYQ", icon: "pyq" },
  suggestion: { label: "Suggestion", icon: "suggestion" }
};

function getCategoryInfo(categoryId) {
  return CATEGORY_LABELS[categoryId] || { label: categoryId, icon: "folder" };
}

function formatDate(dateString) {
  if (!dateString) return "";
  const date = new Date(dateString);
  const now = new Date();
  const diff = now - date;
  const oneDay = 86400000;

  if (diff < oneDay && date.getDate() === now.getDate()) {
    return "Today";
  }
  if (diff < oneDay * 2) {
    return "Yesterday";
  }
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function formatFileSize(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

export function NotesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { showError } = useToast();
  const { selectedCollege } = useCollege();
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [viewingResourceId, setViewingResourceId] = useState("");

  async function handleViewFile(resource, event) {
    event.preventDefault();
    if (!user) {
      navigate("/login", { state: { from: window.location.pathname } });
      showError("Please log in to view resources.");
      return;
    }

    if (resource.storageProvider !== "local") {
      window.open(buildAuthorizedApiUrl(`${apiClient.defaults.baseURL}/resources/${resource._id}/file`), '_blank');
      return;
    }

    setViewingResourceId(resource._id);
    try {
      const fileUrl = `/resources/${resource._id}/file`;
      const response = await apiClient.get(fileUrl, {
        responseType: "blob"
      });

      const blob = new Blob([response.data], { type: response.headers["content-type"] || "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      window.open(url, "_blank");
      
      setTimeout(() => {
        window.URL.revokeObjectURL(url);
      }, 5000);
    } catch (requestError) {
      console.error("View file failed:", requestError);
      let errorMessage = "Failed to open file.";
      
      if (requestError.response?.data instanceof Blob) {
        try {
          const text = await requestError.response.data.text();
          const parsed = JSON.parse(text);
          if (parsed && parsed.message) {
            errorMessage = parsed.message;
          }
        } catch {
          // ignore
        }
      } else if (requestError.response?.data?.message) {
        errorMessage = requestError.response.data.message;
      }
      
      showError(errorMessage);
    } finally {
      setViewingResourceId("");
    }
  }

  useEffect(() => {
    async function loadResources() {
      if (!selectedCollege?.name) {
        setResources([]);
        return;
      }

      setLoading(true);
      try {
        const response = await apiClient.get("/resources", {
          params: { collegeName: selectedCollege.name }
        });
        setResources(response.data.data?.items || []);
      } catch {
        setResources([]);
      } finally {
        setLoading(false);
      }
    }

    loadResources();
  }, [selectedCollege?.name]);

  const stats = useMemo(() => {
    const totalResources = resources.length;
    const categories = new Set(resources.map((r) => r.categoryId));
    const subjects = new Set(resources.map((r) => r.subjectId));
    const recentCount = resources.filter((r) => {
      const diff = Date.now() - new Date(r.createdAt).getTime();
      return diff < 7 * 86400000;
    }).length;

    return [
      { label: "Total resources", value: totalResources, caption: "Notes, books, PYQs, and more", icon: "layers" },
      { label: "Categories used", value: categories.size, caption: "Across all subject categories", icon: "tag" },
      { label: "Subjects covered", value: subjects.size, caption: "With uploaded resources", icon: "books" },
      { label: "This week", value: recentCount, caption: "Uploaded in the last 7 days", icon: "clock" }
    ];
  }, [resources]);

  const availableCategories = useMemo(() => {
    const cats = new Set(resources.map((r) => r.categoryId));
    return Array.from(cats).sort();
  }, [resources]);

  const filtered = useMemo(() => {
    let result = resources;

    if (categoryFilter !== "all") {
      result = result.filter((r) => r.categoryId === categoryFilter);
    }

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      result = result.filter(
        (r) =>
          r.title?.toLowerCase().includes(term) ||
          r.subjectId?.toLowerCase().includes(term) ||
          r.categoryId?.toLowerCase().includes(term) ||
          r.description?.toLowerCase().includes(term)
      );
    }

    return result.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [resources, searchTerm, categoryFilter]);

  return (
    <div className="page-stack">
      <section className="overview-hero-band rep-panel-hero">
        <div className="overview-hero-main">
          <div className="overview-hero-header">
            <span className="overview-eyebrow-chip">
              <PortalIcon name="books" size={14} />
              <span>Study resources</span>
            </span>
            <h1 className="overview-hero-title">Notes, Books &amp; PYQs</h1>
            <p className="overview-hero-subtitle">
              A guided study shelf with revision-ready notes, solved PYQs, and curated academic resources.
            </p>
          </div>

          <div style={{ marginBottom: "20px" }}>
            <Link className="action-button neutral" to="/quizzes">
              Open College Quizzes
            </Link>
          </div>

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
                <p className="stat-tile-note">{item.caption}</p>
              </article>
            ))}
          </div>
        </div>
      </section>


      <SectionCard
        title="Resource Library"
        description={selectedCollege ? `All uploaded resources for ${selectedCollege.name}.` : "Select a college to browse resources."}
      >
        <div className="notes-toolbar">
          <input
            className="college-search"
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search resources"
            type="text"
            value={searchTerm}
          />
          <div className="notes-filter-row">
            <button
              className={`notes-filter-chip ${categoryFilter === "all" ? "active" : ""}`}
              onClick={() => setCategoryFilter("all")}
              type="button"
            >
              All
            </button>
            {availableCategories.map((cat) => {
              const info = getCategoryInfo(cat);
              return (
                <button
                  className={`notes-filter-chip ${categoryFilter === cat ? "active" : ""}`}
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  type="button"
                >
                  <PortalIcon name={info.icon} size={14} />
                  <span>{info.label}</span>
                </button>
              );
            })}
          </div>
          <p className="muted" style={{ fontVariantNumeric: "tabular-nums" }}>{filtered.length} resources found</p>
        </div>

        {loading ? (
          <p className="muted">Loading resources...</p>
        ) : !selectedCollege ? (
          <div className="lecture-empty-state">
            <span className="lecture-empty-icon">
              <PortalIcon name="building" size={24} />
            </span>
            <h3>Select a College</h3>
            <p className="muted">Choose a college from the Colleges page to browse its uploaded resources.</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="lecture-empty-state">
            <span className="lecture-empty-icon">
              <PortalIcon name="folder" size={24} />
            </span>
            <h3>No Resources Found</h3>
            <p className="muted">
              {searchTerm || categoryFilter !== "all"
                ? "No resources match your current filter. Try adjusting your search or category."
                : "No resources have been uploaded for this college yet. Upload them from the subject resource page."}
            </p>
          </div>
        ) : (
          <div className="notes-resource-grid notes-grid-enhanced">
            {filtered.map((resource) => {
              const catInfo = getCategoryInfo(resource.categoryId);
              return (
                <article className="notes-card-enhanced" key={resource._id}>
                  <div className="notes-card-body">
                    <div className="notes-card-top-row">
                      <span className="notes-card-icon">
                        <PortalIcon name={catInfo.icon} size={16} />
                      </span>
                      <span className="notes-card-category">
                        {catInfo.label}
                      </span>
                      {resource.visibility === "protected" && (
                        <span className="notes-card-locked" title="Protected resource">
                          <PortalIcon name="lock" size={14} />
                        </span>
                      )}
                    </div>
                    <h3 className="notes-card-title">{resource.title}</h3>
                    {resource.description && (
                      <p className="muted notes-card-desc">{resource.description}</p>
                    )}
                    <div className="notes-card-details">
                      <span className="notes-detail-item">
                        <PortalIcon name="books" size={13} />
                        <span>{resource.subjectId}</span>
                      </span>
                      <span className="notes-detail-item">
                        <PortalIcon name="calendar" size={13} />
                        <span>{resource.semesterId}</span>
                      </span>
                      {resource.fileSize > 0 && (
                        <span className="notes-detail-item">
                          <PortalIcon name="database" size={13} />
                          <span>{formatFileSize(resource.fileSize)}</span>
                        </span>
                      )}
                      <span className="notes-detail-item">
                        <PortalIcon name="clock" size={13} />
                        <span>{formatDate(resource.createdAt)}</span>
                      </span>
                    </div>
                  </div>
                  <div className="notes-card-footer">
                    <span className="notes-footer-type">
                      {resource.fileOriginalName || "Text content"}
                    </span>
                    {resource.fileUrl ? (
                      <button
                        className="notes-view-btn"
                        disabled={viewingResourceId === resource._id}
                        onClick={(e) => handleViewFile(resource, e)}
                        type="button"
                      >
                        {viewingResourceId === resource._id ? (
                          <span>Opening...</span>
                        ) : user ? (
                          <>
                            <span>View file</span>
                            <PortalIcon name="arrow-right" size={14} />
                          </>
                        ) : (
                          <>
                            <PortalIcon name="lock" size={14} />
                            <span>Sign in to view</span>
                          </>
                        )}
                      </button>
                    ) : (
                      <span className="notes-view-btn">Text only</span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
