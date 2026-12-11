import { useEffect, useState, useRef } from "react";
import { SectionCard } from "../components/SectionCard";
import { PortalIcon } from "../components/PortalIcons";
import { apiClient } from "../lib/apiClient";
import { useAuth } from "../auth/AuthContext";
import { useToast } from "../ui/ToastContext";
import { useNavigate, Link } from "react-router-dom";
import "../styles/Assignments.css";
import "../styles/Auth.css";

const initialForm = {
  title: "",
  subject: "",
  message: "",
  attachmentUrl: "",
  attachmentName: "",
  isGlobal: false
};

export function AssignmentsPage() {
  const { user } = useAuth();
  const { showError, showSuccess } = useToast();
  const navigate = useNavigate();
  
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [creating, setCreating] = useState(false);
  const fileInputRef = useRef(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [showPremiumModal, setShowPremiumModal] = useState(false);
  const [processingPayment, setProcessingPayment] = useState(false);

  const isSubscribed = user?.premiumUntil && new Date(user.premiumUntil) > new Date();

  useEffect(() => {
    loadAssignments();
  }, []);

  async function loadAssignments() {
    setLoading(true);
    try {
      const response = await apiClient.get("/assignments");
      setAssignments(response.data.data || []);
    } catch (error) {
      console.error("Failed to load assignments", error);
      setAssignments([]);
    } finally {
      setLoading(false);
    }
  }

  async function handleFileChange(event) {
    const file = event.target.files[0];
    if (!file) return;

    setUploadingFile(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      // Reusing the general upload route
      const uploadRes = await apiClient.post("/assignments/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });

      const uploadedUrl = uploadRes.data.url;
      setForm({ ...form, attachmentUrl: uploadedUrl, attachmentName: file.name });
      showSuccess("File uploaded successfully.");
    } catch (err) {
      showError(err.response?.data?.message || "Failed to upload file.");
      if (fileInputRef.current) fileInputRef.current.value = "";
    } finally {
      setUploadingFile(false);
    }
  }

  async function handleCreateSubmit(e) {
    e.preventDefault();
    if (!user) {
      showError("Please log in to post an assignment.");
      navigate("/login");
      return;
    }
    setCreating(true);
    try {
      await apiClient.post("/assignments", form);
      setShowCreateModal(false);
      setForm(initialForm);
      showSuccess("Assignment posted! It will disappear in 6 hours.");
      await loadAssignments();
    } catch (error) {
      showError(error.response?.data?.message || "Failed to create assignment.");
    } finally {
      setCreating(false);
    }
  }

  async function handlePayment(type) {
    setProcessingPayment(true);
    try {
      const orderRes = await apiClient.post("/payments/create-order", { paymentType: type });
      const orderData = orderRes.data.data;

      const options = {
        key: orderData.key,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "Campus Knowledge Hub",
        description: "Monthly Unlimited Downloads & Global Access",
        order_id: orderData.orderId,
        handler: async function (response) {
          try {
            await apiClient.post("/payments/verify", response);
            showSuccess("Payment successful! You now have Global Access.");
            setShowPremiumModal(false);
            // Refresh to update user context or let them know
            window.location.reload(); 
          } catch (err) {
            showError("Payment verification failed.");
          }
        },
        prefill: {
          name: user?.fullName || "",
          email: user?.email || "",
        },
        theme: { color: "#f59e0b" },
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", function (response) {
        showError("Payment failed or cancelled.");
      });
      rzp.open();
    } catch (err) {
      showError(err.response?.data?.message || "Could not initiate payment.");
    } finally {
      setProcessingPayment(false);
    }
  }

  const filtered = assignments.filter((a) => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    return (
      a.title?.toLowerCase().includes(term) ||
      a.subject?.toLowerCase().includes(term) ||
      a.message?.toLowerCase().includes(term)
    );
  });

  return (
    <div className="page-stack">
      <SectionCard
        title="Live Assignments (Ephemeral)"
        description="Share assignments and solutions with your college. All posts self-destruct after 6 hours."
      >
        <div className="assignment-premium-search-container">
          <input
            id="searchTerm"
            name="searchTerm"
            className="assignment-premium-search-input"
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search assignments by title or subject..."
            type="text"
            value={searchTerm}
          />
          <div style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
            <p className="assignment-premium-desc" style={{marginRight: "1rem"}}>{filtered.length} active posts</p>
            <button 
              className="auth-premium-submit" style={{width: "auto", margin: 0}} 
              onClick={() => {
                if (!user) {
                  showError("Please log in to start.");
                  navigate("/login");
                } else {
                  setShowCreateModal(true);
                }
              }}
            >
              + Post Assignment
            </button>
          </div>
        </div>

        {showCreateModal && (
          <div style={{ 
            padding: "1.5rem", 
            background: "var(--color-bg-secondary)", 
            borderRadius: "8px",
            border: "1px solid var(--color-border)",
            marginBottom: "2rem"
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1rem" }}>
              <h3 style={{ margin: 0 }}>Post an Assignment / Question</h3>
              <button onClick={() => setShowCreateModal(false)} style={{ background: "none", border: "none", color: "var(--color-text-muted)", cursor: "pointer", fontSize: "1.2rem" }}>&times;</button>
            </div>
            <form onSubmit={handleCreateSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "1rem" }}>
                <div className="auth-premium-field">
                  <label>Title</label>
                  <input id="title" name="title" className="assignment-premium-search-input" style={{background:"rgba(0,0,0,0.25)"}} required type="text" value={form.title} onChange={e => setForm({...form, title: e.target.value})} placeholder="e.g., Physics Assignment 3 Help" />
                </div>
                <div className="auth-premium-field">
                  <label>Subject Code</label>
                  <input id="subject" name="subject" className="assignment-premium-search-input" style={{background:"rgba(0,0,0,0.25)"}} required type="text" value={form.subject} onChange={e => setForm({...form, subject: e.target.value})} placeholder="e.g., PHY101" />
                </div>
              </div>
              
              <div className="auth-premium-field">
                <label>Question or Context</label>
                <textarea id="message" name="message" className="assignment-premium-textarea" required rows={4} value={form.message} onChange={e => setForm({...form, message: e.target.value})} placeholder="Describe the assignment or what you need help with..."></textarea>
              </div>

              <div className="auth-premium-field">
                <label>Optional Attachment (PDF/Image)</label>
                <input 
                  id="attachment"
                  name="attachment"
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleFileChange}
                  disabled={uploadingFile}
                  accept=".pdf,.png,.jpg,.jpeg"
                  style={{ padding: "0.5rem" }}
                />
                {uploadingFile && <span className="muted">Uploading...</span>}
                {form.attachmentName && <span className="success-note">Attached: {form.attachmentName}</span>}
              </div>

              <div className="auth-premium-field" style={{ display: "flex", alignItems: "center", gap: "0.5rem", background: "rgba(245, 158, 11, 0.1)", padding: "1rem", borderRadius: "8px", border: "1px solid rgba(245, 158, 11, 0.3)" }}>
                <input 
                  type="checkbox" 
                  id="globalCheck"
                  checked={form.isGlobal}
                  onChange={(e) => {
                    if (e.target.checked && !isSubscribed) {
                      setShowPremiumModal(true);
                      e.target.checked = false;
                    } else {
                      setForm({...form, isGlobal: e.target.checked});
                    }
                  }}
                  style={{ width: "1.2rem", height: "1.2rem", cursor: "pointer" }}
                />
                <label htmlFor="globalCheck" style={{ margin: 0, cursor: "pointer", color: "var(--glass-text-primary)", fontWeight: 500, display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  <PortalIcon name="globe" size={14} />
                  <span>Post globally to all colleges (Premium)</span>
                </label>
              </div>

              <button type="submit" disabled={creating || uploadingFile} className="auth-submit">
                {creating ? "Posting..." : "Post (Deletes in 6 hrs)"}
              </button>
            </form>
          </div>
        )}

        {loading ? (
          <p className="muted">Loading live assignments...</p>
        ) : filtered.length === 0 ? (
          <div className="lecture-empty-state">
            <span className="lecture-empty-icon">
              <PortalIcon name="clock" size={28} />
            </span>
            <h3>No Live Assignments</h3>
            <p className="muted">
              {searchTerm
                ? "No posts match your search."
                : "No active assignments in your college right now. Posts vanish after 6 hours."}
            </p>
          </div>
        ) : (
          <div className="community-grid">
            {filtered.map((a) => (
              <article className="assignment-premium-card" key={a._id}>
                <div className="assignment-premium-header">
                  <div className="assignment-premium-badges">
                    <div style={{ display: "flex", gap: "8px" }}>
                      <span className="assignment-premium-badge">
                        {a.subject}
                      </span>
                      {a.isGlobal && (
                        <span className="assignment-premium-badge" style={{ display: "inline-flex", alignItems: "center", gap: "4px", borderColor: "rgba(37, 99, 235, 0.3)", color: "var(--accent-primary)", background: "rgba(37, 99, 235, 0.08)" }}>
                          <PortalIcon name="globe" size={12} />
                          <span>Global</span>
                        </span>
                      )}
                    </div>
                    <span className="assignment-premium-meta">Expires soon</span>
                  </div>
                  <h3 className="assignment-premium-title">{a.title}</h3>
                  <p className="assignment-premium-desc">{a.message}</p>

                  <div className="assignment-premium-meta">
                    <span className="assignment-premium-meta-item">
                      <PortalIcon name="user" size={13} />
                      <span>{a.author?.fullName || "Anonymous"}</span>
                    </span>
                    {a.attachmentUrl && (
                      <span className="assignment-premium-meta-item" style={{ color: "var(--accent-primary)" }}>
                        <PortalIcon name="file" size={13} />
                        <span>Has attachment</span>
                      </span>
                    )}
                  </div>
                </div>
                <div className="assignment-premium-footer">
                  <span className="assignment-premium-reply-count" style={{ fontVariantNumeric: "tabular-nums" }}>
                    {a.replies?.length || 0} Replies
                  </span>
                  <Link
                    to={`/assignments/${a._id}`}
                    className="assignment-premium-action"
                  >
                    <span>View &amp; reply</span>
                    <PortalIcon name="arrow-right" size={14} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </SectionCard>

      {showPremiumModal && (
        <div className="assignment-premium-modal-overlay">
          <div className="assignment-premium-modal">
            <div className="assignment-premium-modal-header">
              <h2 style={{ margin: 0, fontSize: "1.15rem", color: "var(--glass-text-primary)" }}>Premium Access Required</h2>
              <button onClick={() => setShowPremiumModal(false)} style={{ background: "none", border: "none", color: "var(--glass-text-muted)", cursor: "pointer", display: "inline-flex", padding: "4px" }} aria-label="Close"><PortalIcon name="x" size={18} /></button>
            </div>
            
            <div style={{ padding: "1.5rem" }}>
              <p style={{ marginBottom: "1.5rem", lineHeight: 1.5 }}>
                Posting Globally to all colleges and accessing Global assignments requires the Monthly Premium Plan. Upgrade now to unlock the global brain trust!
              </p>

              <button 
                onClick={() => handlePayment("subscription")}
                disabled={processingPayment}
                style={{ width: "100%", background: "var(--color-bg-primary)", border: "1px solid #3b82f6", padding: "1rem", borderRadius: "8px", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}
              >
                <div style={{ textAlign: "left" }}>
                  <strong style={{ display: "block", color: "#3b82f6", fontSize: "1.1rem" }}>Monthly Premium</strong>
                  <span className="muted" style={{ fontSize: "0.85rem" }}>Unlimited global posts & PDF downloads.</span>
                </div>
                <strong style={{ fontSize: "1.2rem" }}>₹69<span style={{ fontSize: "0.8rem", color: "gray" }}>/mo</span></strong>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
