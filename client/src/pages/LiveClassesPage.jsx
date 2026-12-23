import { useEffect, useState, useCallback } from "react";
import { JitsiMeeting } from "@jitsi/react-sdk";
import { SectionCard } from "../components/SectionCard";
import { PortalIcon } from "../components/PortalIcons";
import { useCollege } from "../college/CollegeContext";
import { apiClient } from "../lib/apiClient";
import { useAuth } from "../auth/AuthContext";
import { useToast } from "../ui/ToastContext";
import "./LiveClassesPage.css";

export function LiveClassesPage() {
  const { user } = useAuth();
  const { showSuccess, showError } = useToast();
  const { selectedCollege } = useCollege();

  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [activeRoom, setActiveRoom] = useState(null);

  const [formData, setFormData] = useState({
    title: "",
    subject: "",
    semester: "",
    description: "",
    scheduledDate: "",
    scheduledTime: "",
    duration: 60
  });
  const [submitting, setSubmitting] = useState(false);

  const canSchedule = user?.role === "representative" || user?.role === "admin";

  const loadClasses = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiClient.get("/live-classes");
      setClasses(response.data.data || []);
    } catch {
      setClasses([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClasses();
  }, [loadClasses, selectedCollege?.name]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleScheduleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.scheduledDate || !formData.scheduledTime) {
      showError("Please provide both date and time.");
      return;
    }
    setSubmitting(true);
    try {
      const scheduledAt = new Date(`${formData.scheduledDate}T${formData.scheduledTime}`).toISOString();
      const payload = {
        title: formData.title,
        subject: formData.subject,
        semester: formData.semester,
        description: formData.description,
        duration: formData.duration,
        scheduledAt
      };
      
      await apiClient.post("/live-classes", payload);
      showSuccess("Live class scheduled successfully!");
      setFormData({
        title: "",
        subject: "",
        semester: "",
        description: "",
        scheduledDate: "",
        scheduledTime: "",
        duration: 60
      });
      loadClasses();
    } catch {
      showError("Failed to schedule live class.");
    } finally {
      setSubmitting(false);
    }
  };

  const updateStatus = async (id, status) => {
    try {
      await apiClient.patch(`/live-classes/${id}`, { status });
      showSuccess(`Class marked as ${status}`);
      loadClasses();
    } catch {
      showError(`Failed to update status to ${status}`);
    }
  };

  const joinRoom = (cls) => {
    setActiveRoom(cls);
  };

  const leaveRoom = () => {
    setActiveRoom(null);
  };

  const filtered = classes.map((cls) => {
    let effectiveStatus = cls.status || "scheduled";
    const now = new Date();
    const classStart = new Date(cls.scheduledAt);
    const classEnd = new Date(classStart.getTime() + (cls.duration || 60) * 60000);

    if ((effectiveStatus === "scheduled" || effectiveStatus === "live") && now > classEnd) {
      effectiveStatus = "completed";
    }
    return { ...cls, effectiveStatus };
  }).filter((cls) => {
    const status = cls.effectiveStatus;
    if (statusFilter !== "All") {
      if (statusFilter === "Upcoming" && status !== "scheduled") return false;
      if (statusFilter === "Live Now" && status !== "live") return false;
      if (statusFilter === "Completed" && status !== "completed") return false;
    }

    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    return (
      cls.title?.toLowerCase().includes(term) ||
      cls.subject?.toLowerCase().includes(term)
    );
  });

  const hasClasses = classes.length > 0;

  // ─── ACTIVE VIDEO ROOM ───
  if (activeRoom) {
    return (
      <div className="jitsi-room-container">
        <div className="jitsi-room-header">
          <div className="jitsi-room-info">
            <span className="status-badge live"><span className="pulse-dot" />Live</span>
            <h2>{activeRoom.title}</h2>
            <span className="muted">{activeRoom.subject} • {activeRoom.semester}</span>
          </div>
          <button className="leave-btn" onClick={leaveRoom} style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
            <PortalIcon name="x" size={14} />
            <span>Leave Class</span>
          </button>
        </div>
        <div className="jitsi-room-frame">
          <p className="muted" style={{ fontSize: "0.8125rem", margin: "0 0 8px 0" }}>
            Live room powered by Jitsi Meet (meet.jit.si). Your display name and email are shared with the session host/room when you click Join.
          </p>
          <JitsiMeeting
            domain="meet.jit.si"
            roomName={activeRoom.roomName}
            configOverwrite={{
              startWithAudioMuted: true,
              startWithVideoMuted: true,
              disableModeratorIndicator: true,
              prejoinPageEnabled: true,
              toolbarButtons: [
                "microphone", "camera", "desktop", "chat",
                "raisehand", "participants-pane", "tileview",
                "fullscreen", "hangup"
              ]
            }}
            interfaceConfigOverwrite={{
              SHOW_JITSI_WATERMARK: false,
              SHOW_WATERMARK_FOR_GUESTS: false,
              SHOW_BRAND_WATERMARK: false,
              TOOLBAR_ALWAYS_VISIBLE: true,
              DEFAULT_BACKGROUND: "#0d111c"
            }}
            userInfo={{
              displayName: user?.fullName || "Student",
              email: user?.email || ""
            }}
            onReadyToClose={leaveRoom}
            getIFrameRef={(node) => {
              if (node) {
                node.style.height = "100%";
                node.style.width = "100%";
                node.style.border = "none";
                node.style.borderRadius = "12px";
              }
            }}
          />
        </div>
      </div>
    );
  }

  // ─── CLASS LISTING ───
  return (
    <div className="page-stack">
      <SectionCard
        title="Live Classes"
        description="Join live sessions hosted by your college representatives. Connect, learn, and interact in real-time — directly inside the app."
        variant="hero"
      >
        {canSchedule && (
          <div className="schedule-form-container">
            <h3>Schedule a Live Class</h3>
            <form onSubmit={handleScheduleSubmit} className="schedule-form">
              <div className="form-row">
                <div className="form-group">
                  <label>Class Title</label>
                  <input
                    type="text"
                    name="title"
                    value={formData.title}
                    onChange={handleInputChange}
                    placeholder="Enter class title"
                    className="auth-field"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Subject</label>
                  <input
                    type="text"
                    name="subject"
                    value={formData.subject}
                    onChange={handleInputChange}
                    placeholder="e.g. Data Structures"
                    className="auth-field"
                    required
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Semester</label>
                  <input
                    type="text"
                    name="semester"
                    value={formData.semester}
                    onChange={handleInputChange}
                    placeholder="e.g. 4th Semester"
                    className="auth-field"
                    required
                  />
                </div>
                <div className="form-group" style={{ display: 'flex', gap: '16px', flexDirection: 'row', alignItems: 'flex-start' }}>
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label>Scheduled Date</label>
                    <input
                      type="date"
                      name="scheduledDate"
                      value={formData.scheduledDate}
                      onChange={handleInputChange}
                      className="auth-field datetime-field"
                      required
                    />
                  </div>
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label>Scheduled Time</label>
                    <input
                      type="time"
                      name="scheduledTime"
                      value={formData.scheduledTime}
                      onChange={handleInputChange}
                      className="auth-field datetime-field"
                      required
                    />
                  </div>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Duration (minutes)</label>
                  <input
                    type="number"
                    name="duration"
                    value={formData.duration}
                    onChange={handleInputChange}
                    placeholder="60"
                    className="auth-field"
                    min="1"
                    required
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Description (optional)</label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  placeholder="What will this class cover?"
                  className="auth-field"
                  rows="3"
                />
              </div>
              <button type="submit" className="auth-submit form-submit-btn" disabled={submitting} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                <PortalIcon name="radio" size={16} />
                <span>{submitting ? "Scheduling..." : "Schedule Class"}</span>
              </button>
            </form>
          </div>
        )}

        <div className="list-toolbar">
          <input
            className="college-search"
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search classes"
            type="text"
            value={searchTerm}
          />
          <div className="status-filters">
            {["All", "Upcoming", "Live Now", "Completed"].map((filter) => (
              <button
                key={filter}
                className={`filter-btn ${statusFilter === filter ? "active" : ""}`}
                onClick={() => setStatusFilter(filter)}
              >
                {filter}
              </button>
            ))}
          </div>
          <p className="muted" style={{ fontVariantNumeric: "tabular-nums" }}>{filtered.length} classes found</p>
        </div>

        {loading ? (
          <p className="muted">Loading classes...</p>
        ) : !hasClasses ? (
          <div className="live-classes-empty-state">
            <span className="live-classes-empty-icon">
              <PortalIcon name="radio" size={28} />
            </span>
            <h3>No Live Classes Yet</h3>
            <p className="muted">
              No live classes are currently scheduled. Representatives will announce upcoming sessions here.
            </p>
          </div>
        ) : (
          <div className="live-classes-grid">
            {filtered.map((cls) => {
              const status = cls.effectiveStatus;

              return (
                <article className="live-class-card" key={cls._id}>
                  <div className={`status-badge ${status}`}>
                    {status === "live" && <span className="pulse-dot" />}
                    {status.charAt(0).toUpperCase() + status.slice(1)}
                  </div>

                  <h3 className="live-class-title">{cls.title}</h3>

                  <div className="live-class-tags">
                    <span className="chip subject-chip">{cls.subject}</span>
                    <span className="chip semester-chip">{cls.semester}</span>
                  </div>

                  {cls.description && (
                    <p className="live-class-desc muted">{cls.description}</p>
                  )}

                  <div className="live-class-meta">
                    <span className="meta-item" style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontVariantNumeric: "tabular-nums" }}>
                      <PortalIcon name="calendar" size={13} />
                      <span>{new Date(cls.scheduledAt).toLocaleString("en-IN", {
                        month: "short", day: "numeric", year: "numeric",
                        hour: "numeric", minute: "2-digit"
                      })}</span>
                    </span>
                    <span className="meta-item" style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontVariantNumeric: "tabular-nums" }}>
                      <PortalIcon name="clock" size={13} />
                      <span>{cls.duration} min</span>
                    </span>
                    <span className="meta-item" style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                      <PortalIcon name="user" size={13} />
                      <span>{cls.host?.fullName || "Host"}</span>
                    </span>
                  </div>

                  <div className="live-class-actions">
                    {status === "scheduled" || status === "live" ? (
                      <button
                        className="join-btn"
                        onClick={() => joinRoom(cls)}
                      >
                        <PortalIcon name="lecture" size={15} />
                        <span>Join Class</span>
                      </button>
                    ) : (
                      <button className="join-btn disabled" disabled>
                        {status === "completed" ? "Session Ended" : "Cancelled"}
                      </button>
                    )}

                    {(user?._id === cls.host?._id || user?.role === "admin") && (status === "scheduled" || status === "live") && (
                      <div className="host-actions">
                        <button onClick={() => updateStatus(cls._id, "completed")} className="action-btn complete" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "4px" }}>
                          <PortalIcon name="check" size={13} />
                          <span>Complete</span>
                        </button>
                        <button onClick={() => updateStatus(cls._id, "cancelled")} className="action-btn cancel" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "4px" }}>
                          <PortalIcon name="x" size={13} />
                          <span>Cancel</span>
                        </button>
                      </div>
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
