import { useEffect, useMemo, useState, useRef, useCallback } from "react";
import QRCode from "qrcode";
import { SectionCard } from "../components/SectionCard";
import { PortalIcon } from "../components/PortalIcons";
import { useAuth } from "../auth/AuthContext";
import { apiClient, buildAuthorizedApiUrl } from "../lib/apiClient";
import { requestDeletePassword } from "../lib/deleteWithPassword";

const ACCOUNT_TABS = [
  { id: "general", label: "General" },
  { id: "notifications", label: "Notifications" },
  { id: "history", label: "History" },
  { id: "blocked", label: "Blocked Users" },
  { id: "guidelines", label: "Community Guidelines" },
  { id: "security", label: "Security" },
  { id: "billing", label: "Billing & Subscriptions" }
];

const defaultPreferences = {
  emailAnnouncements: true,
  noticeAlerts: true,
  quizReminders: true,
  aiHistoryVisible: true,
  darkModePreferred: true
};

export function AccountSettingsPage() {
  const { user, updateProfile, refreshCurrentUser, logout } = useAuth();
  const [exportingData, setExportingData] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [activeTab, setActiveTab] = useState("general");
  const [showPasswordFields, setShowPasswordFields] = useState({
    current: false,
    next: false,
    confirm: false
  });
  const [profileForm, setProfileForm] = useState({
    fullName: user?.fullName || "",
    avatarUrl: user?.avatarUrl || ""
  });
  const [studentVerificationForm, setStudentVerificationForm] = useState({
    collegeName: user?.collegeName || "",
    collegeStudentId: user?.collegeStudentId || "",
    officialCollegeEmail: user?.officialCollegeEmail || "",
    requestRepresentative: false
  });
  const [isCustomCollege, setIsCustomCollege] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: ""
  });
  const [preferences, setPreferences] = useState(defaultPreferences);
  const [historyItems, setHistoryItems] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [expandedHistoryItems, setExpandedHistoryItems] = useState({});

  const toggleExpand = (id) => {
    setExpandedHistoryItems(prev => ({ ...prev, [id]: !prev[id] }));
  };
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [blockedUserForm, setBlockedUserForm] = useState({
    label: "",
    email: "",
    reason: ""
  });
  const [collegeEmailOtp, setCollegeEmailOtp] = useState("");
  const [studentProofFile, setStudentProofFile] = useState(null);
  const [studentProofUrl, setStudentProofUrl] = useState("");
  const [studentProofName, setStudentProofName] = useState("");
  const [uploadingProof, setUploadingProof] = useState(false);
  const [verificationBusy, setVerificationBusy] = useState(false);
  const [verificationSubmitLoading, setVerificationSubmitLoading] = useState(false);
  const [preferencesSaving, setPreferencesSaving] = useState(false);
  const [blockedUserSaving, setBlockedUserSaving] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [setupData, setSetupData] = useState(null);
  const [setupCode, setSetupCode] = useState("");
  const [setupLoading, setSetupLoading] = useState(false);
  const [disablePassword, setDisablePassword] = useState("");
  const [showDisableForm, setShowDisableForm] = useState(false);
  const [disableLoading, setDisableLoading] = useState(false);
  const [migrationEmail, setMigrationEmail] = useState("");
  const [migrationLoading, setMigrationLoading] = useState(false);
  const [availableColleges, setAvailableColleges] = useState([]);
  const [collegeSearchQuery, setCollegeSearchQuery] = useState("");
  const [showCollegeDropdown, setShowCollegeDropdown] = useState(false);
  const [highlightedCollegeIndex, setHighlightedCollegeIndex] = useState(-1);
  const collegeDropdownRef = useRef(null);
  const collegeInputRef = useRef(null);

  useEffect(() => {
    refreshCurrentUser().catch(() => {});
  }, [refreshCurrentUser]);

  useEffect(() => {
    setProfileForm({
      fullName: user?.fullName || "",
      avatarUrl: user?.avatarUrl || ""
    });
    setStudentVerificationForm({
      collegeName: user?.collegeName || "",
      collegeStudentId: user?.collegeStudentId || "",
      officialCollegeEmail: user?.officialCollegeEmail || ""
    });
  }, [user?.avatarUrl, user?.collegeName, user?.collegeStudentId, user?.fullName, user?.officialCollegeEmail]);

  useEffect(() => {
    async function loadColleges() {
      try {
        const response = await apiClient.get("/governance/public-colleges");
        setAvailableColleges(response.data.data || []);
      } catch {
        setAvailableColleges([]);
      }
    }
    loadColleges();
  }, []);

  useEffect(() => {
    function handleClickOutside(event) {
      if (collegeDropdownRef.current && !collegeDropdownRef.current.contains(event.target)) {
        setShowCollegeDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredColleges = useMemo(() => {
    if (!collegeSearchQuery.trim()) return availableColleges;
    const query = collegeSearchQuery.toLowerCase();
    return availableColleges.filter(c => c.name.toLowerCase().includes(query));
  }, [availableColleges, collegeSearchQuery]);

  const handleCollegeSelect = useCallback((collegeName) => {
    setStudentVerificationForm(current => ({ ...current, collegeName }));
    setCollegeSearchQuery("");
    setShowCollegeDropdown(false);
    setHighlightedCollegeIndex(-1);
  }, []);

  function handleCollegeKeyDown(event) {
    if (!showCollegeDropdown) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlightedCollegeIndex(prev => Math.min(prev + 1, filteredColleges.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlightedCollegeIndex(prev => Math.max(prev - 1, 0));
    } else if (event.key === "Enter" && highlightedCollegeIndex >= 0) {
      event.preventDefault();
      handleCollegeSelect(filteredColleges[highlightedCollegeIndex].name);
    } else if (event.key === "Escape") {
      setShowCollegeDropdown(false);
    }
  }

  useEffect(() => {
    let ignore = false;

    async function loadSettings() {
      setSettingsLoading(true);
      try {
        const response = await apiClient.get("/settings/me");
        if (!ignore) {
          setPreferences({
            ...defaultPreferences,
            ...(response.data.data?.notificationPreferences || {})
          });
          setBlockedUsers(response.data.data?.blockedUsers || []);
        }
      } catch {
        if (!ignore) {
          setPreferences(defaultPreferences);
          setBlockedUsers([]);
        }
      } finally {
        if (!ignore) {
          setSettingsLoading(false);
        }
      }
    }

    async function loadHistory() {
      setHistoryLoading(true);
      try {
        const response = await apiClient.get("/ai/history");
        if (!ignore) {
          setHistoryItems(response.data.data || []);
        }
      } catch {
        if (!ignore) {
          setHistoryItems([]);
        }
      } finally {
        if (!ignore) {
          setHistoryLoading(false);
        }
      }
    }

    loadSettings();
    loadHistory();

    return () => {
      ignore = true;
    };
  }, []);

  const initials = useMemo(() => {
    if (!user?.fullName) {
      return "U";
    }

    return user.fullName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("");
  }, [user?.fullName]);

  const passwordStrength =
    passwordForm.newPassword.length >= 10
      ? "Strong"
      : passwordForm.newPassword.length >= 6
        ? "Good"
        : passwordForm.newPassword.length
          ? "Too short"
          : "Add a new password";

  async function handleProfileSubmit(event) {
    event.preventDefault();
    setProfileLoading(true);
    setError("");
    setSuccess("");

    try {
      await updateProfile(profileForm);
      setSuccess("Profile updated successfully.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to update profile.");
    } finally {
      setProfileLoading(false);
    }
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault();
    setPasswordLoading(true);
    setError("");
    setSuccess("");

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setError("New password and confirm password must match.");
      setPasswordLoading(false);
      return;
    }

    try {
      const response = await apiClient.post("/auth/change-password", {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword
      });
      setSuccess(response.data.message || "Password changed successfully.");
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: ""
      });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to change password.");
    } finally {
      setPasswordLoading(false);
    }
  }

  async function handleEnable2faInit() {
    setSetupLoading(true);
    setError("");
    setSuccess("");
    try {
      const response = await apiClient.post("/auth/2fa/setup");
      const data = response.data.data;
      const qrDataUrl = await QRCode.toDataURL(data.otpauthUrl, {
        width: 200,
        margin: 2,
        errorCorrectionLevel: "M"
      });
      setSetupData({ ...data, qrDataUrl });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to initialize 2FA setup.");
    } finally {
      setSetupLoading(false);
    }
  }

  async function handleEnable2faVerify(event) {
    event.preventDefault();
    setSetupLoading(true);
    setError("");
    setSuccess("");
    try {
      const response = await apiClient.post("/auth/2fa/verify", { code: setupCode });
      setSuccess(response.data.message || "2FA enabled successfully.");
      setSetupData(null);
      setSetupCode("");
      await refreshCurrentUser();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Verification failed. Check the code.");
    } finally {
      setSetupLoading(false);
    }
  }

  async function handleDisable2faSubmit(event) {
    event.preventDefault();
    setDisableLoading(true);
    setError("");
    setSuccess("");
    try {
      const response = await apiClient.post("/auth/2fa/disable", { password: disablePassword });
      setSuccess(response.data.message || "2FA disabled successfully.");
      setDisablePassword("");
      setShowDisableForm(false);
      await refreshCurrentUser();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to disable 2FA. Correct password required.");
    } finally {
      setDisableLoading(false);
    }
  }

  function togglePasswordField(field) {
    setShowPasswordFields((current) => ({
      ...current,
      [field]: !current[field]
    }));
  }

  async function togglePreference(key) {
    const nextValue = !preferences[key];
    setPreferencesSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await apiClient.patch("/settings/preferences", {
        [key]: nextValue
      });
      setPreferences({
        ...defaultPreferences,
        ...(response.data.data?.notificationPreferences || {})
      });
      setSuccess(response.data.message || "Preference updated successfully.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to update preference.");
    } finally {
      setPreferencesSaving(false);
    }
  }

  async function handleAddBlockedUser(event) {
    event.preventDefault();
    setBlockedUserSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await apiClient.post("/settings/blocked-users", blockedUserForm);
      setBlockedUsers((current) => [...current, response.data.data]);
      setBlockedUserForm({
        label: "",
        email: "",
        reason: ""
      });
      setSuccess(response.data.message || "Blocked user added successfully.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to add blocked user.");
    } finally {
      setBlockedUserSaving(false);
    }
  }

  async function handleRemoveBlockedUser(blockedUserId) {
    const currentPassword = requestDeletePassword("this blocked user entry");
    if (!currentPassword) {
      return;
    }
    setBlockedUserSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await apiClient.delete(`/settings/blocked-users/${blockedUserId}`, {
        data: { currentPassword }
      });
      setBlockedUsers(response.data.data?.blockedUsers || []);
      setSuccess(response.data.message || "Blocked user removed successfully.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to remove blocked user.");
    } finally {
      setBlockedUserSaving(false);
    }
  }

  async function handleSendCollegeEmailOtp() {
    setVerificationBusy(true);
    setError("");
    setSuccess("");

    try {
      const response = await apiClient.post("/auth/student-verification/send-college-email-otp");
      setSuccess(response.data.message || "College email OTP sent.");
      await refreshCurrentUser();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to send college email OTP.");
    } finally {
      setVerificationBusy(false);
    }
  }

  async function handleVerifyCollegeEmailOtp(event) {
    event.preventDefault();
    setVerificationBusy(true);
    setError("");
    setSuccess("");

    try {
      const response = await apiClient.post("/auth/student-verification/verify-college-email-otp", {
        otp: collegeEmailOtp
      });
      setSuccess(response.data.message || "College email verified successfully.");
      setCollegeEmailOtp("");
      await refreshCurrentUser();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to verify college email OTP.");
    } finally {
      setVerificationBusy(false);
    }
  }

  function handleProofFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    setStudentProofFile(file);
    setStudentProofName(file.name);
    setError("");
  }

  async function handleStudentVerificationSubmit(event) {
    event.preventDefault();
    setVerificationSubmitLoading(true);
    setError("");
    setSuccess("");

    try {
      const formData = new FormData();
      if (studentVerificationForm.collegeName) formData.append("collegeName", studentVerificationForm.collegeName);
      if (studentVerificationForm.collegeStudentId) formData.append("collegeStudentId", studentVerificationForm.collegeStudentId);
      if (studentVerificationForm.officialCollegeEmail) formData.append("officialCollegeEmail", studentVerificationForm.officialCollegeEmail);
      if (studentVerificationForm.requestRepresentative) formData.append("requestRepresentative", studentVerificationForm.requestRepresentative);
      
      if (studentProofFile) {
        formData.append("studentProof", studentProofFile);
      }

      const response = await apiClient.post("/auth/student-verification/submit", formData);

      setSuccess(response.data.message || "Student verification submitted successfully.");
      setStudentProofFile(null);
      setStudentProofName("");
      await refreshCurrentUser();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to submit student verification.");
    } finally {
      setVerificationSubmitLoading(false);
    }
  }

  async function handleRequestEmailMigration(event) {
    event.preventDefault();
    setMigrationLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await apiClient.post("/settings/request-email-migration", {
        newEmail: migrationEmail
      });
      setSuccess(response.data.message || "Email migration requested successfully.");
      setMigrationEmail("");
      await refreshCurrentUser();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to request email migration.");
    } finally {
      setMigrationLoading(false);
    }
  }

  return (
    <div className="page-stack">
      <section className="overview-hero-band rep-panel-hero">
        <div className="overview-hero-main">
          {error ? <p className="auth-error">{error}</p> : null}
          {success ? <p className="success-note">{success}</p> : null}

          {/* Profile identity header */}
          <div className="account-hero-identity">
            <div className="account-hero-avatar">
              {profileForm.avatarUrl ? (
                <img
                  alt={`${profileForm.fullName || user?.fullName || "User"} avatar`}
                  className="account-avatar-img-hero"
                  src={profileForm.avatarUrl}
                  width="72"
                  height="72"
                />
              ) : (
                <div className="account-avatar-initials-hero" aria-hidden="true">
                  {initials}
                </div>
              )}
            </div>
            <div className="account-hero-info">
              <span className="overview-eyebrow-chip" style={{ marginBottom: "8px" }}>
                <PortalIcon name="settings" size={14} />
                <span>Settings center</span>
              </span>
              <h1 className="overview-hero-title" style={{ fontSize: "clamp(1.3rem, 2.5vw, 1.85rem)", marginBottom: "6px" }}>
                {user?.fullName || "Campus user"}
              </h1>
              <div className="account-hero-meta">
                <span className="account-role-badge">{user?.role || "user"}</span>
                <span className="muted" style={{ fontSize: "0.875rem" }}>{user?.email || "No email"}</span>
                {user?.collegeName && (
                  <span className="muted" style={{ fontSize: "0.875rem" }}>• {user.collegeName}</span>
                )}
              </div>
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="account-settings-tabs" style={{ marginTop: "20px" }}>
            {ACCOUNT_TABS.map((tab) => (
              <button
                className={`account-settings-tab${activeTab === tab.id ? " active" : ""}`}
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                type="button"
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {activeTab === "general" ? (
        <SectionCard
          title="General Settings"
          description="Update your profile identity and review your account summary."
        >
          <div className="overview-stat-strip" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(168px, 1fr))", marginBottom: "24px" }}>
            {[
              { label: "Role", value: user?.role || "Not assigned", icon: "user" },
              { label: "Account status", value: user?.status || "active", icon: "check-circle" },
              { label: "Assigned college", value: user?.collegeName || "Not assigned", icon: "building" },
              { label: "College ID", value: user?.collegeStudentId || "Not submitted", icon: "id-card" },
              { label: "Verification", value: user?.studentVerificationStatus || "none", icon: "search" },
              { label: "Official email", value: user?.officialCollegeEmail ? (user?.officialCollegeEmailVerified ? "Verified" : "Unverified") : "Not added", icon: "mail" },
              { label: "Avatar mode", value: profileForm.avatarUrl ? "External URL" : "Initials", icon: "image" },
            ].map((item) => (
              <article
                className="overview-stat-tile"
                key={item.label}
                style={{
                  minHeight: "unset",
                  padding: "16px"
                }}
              >
                <div className="stat-tile-header" style={{ marginBottom: "8px" }}>
                  <span className="stat-tile-icon" style={{ width: "28px", height: "28px" }}>
                    <PortalIcon name={item.icon} size={15} />
                  </span>
                  <p className="overview-stat-label">{item.label}</p>
                </div>
                <p className="stat-tile-note" style={{ fontWeight: 500, fontSize: "0.875rem", color: "var(--glass-text-primary)", margin: 0 }}>{item.value}</p>
              </article>
            ))}
          </div>

          <form className="panel-form" onSubmit={handleProfileSubmit}>
            <div className="panel-form-grid">
              <label className="auth-field">
                <span>Full Name</span>
                <input
                  id="profileForm"
                  name="profileForm"
                  onChange={(event) =>
                    setProfileForm((current) => ({ ...current, fullName: event.target.value }))
                  }
                  required
                  type="text"
                  value={profileForm.fullName}
                />
              </label>
              <label className="auth-field">
                <span>Avatar URL</span>
                <input
                  id="profileForm_1"
                  name="profileForm_1"
                  onChange={(event) =>
                    setProfileForm((current) => ({ ...current, avatarUrl: event.target.value }))
                  }
                  placeholder="https://example.com/profile.jpg"
                  type="url"
                  value={profileForm.avatarUrl}
                />
              </label>
            </div>
            <p className="muted">
              Leave the avatar URL empty if you prefer the platform to show your initials.
            </p>
            <button className="auth-submit" disabled={profileLoading} type="submit">
              {profileLoading ? "Saving..." : "Save General Settings"}
            </button>
          </form>

          {(user?.role === "student" || user?.role === "representative") ? (
            <div className="panel-subsection">
              <h3>{user?.role === "representative" ? "Representative Verification" : "Student Verification"}</h3>
              <p className="muted">
                Your college-locked modules open after admin verifies your college ID and proof. Official college email verification adds extra confidence.
              </p>
              <form className="panel-form" onSubmit={handleStudentVerificationSubmit}>
                <div className="panel-form-grid">
                  <label className="auth-field">
                    <span>College Name <span style={{ color: "var(--btn-danger-text)" }}>*</span></span>
                    <div ref={collegeDropdownRef} style={{ position: "relative", zIndex: 50 }}>
                      {studentVerificationForm.collegeName && !showCollegeDropdown ? (
                        <div style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "10px 14px",
                          background: "var(--glass-bg)",
                          border: "1px solid var(--glass-border)",
                          borderRadius: "8px",
                          fontSize: "0.9rem",
                          color: "var(--glass-text-primary)"
                        }}>
                          <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <PortalIcon name="building" size={16} />
                            {studentVerificationForm.collegeName}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setStudentVerificationForm(current => ({ ...current, collegeName: "" }));
                              setShowCollegeDropdown(true);
                              setTimeout(() => collegeInputRef.current?.focus(), 50);
                            }}
                            style={{
                              background: "none",
                              border: "none",
                              color: "var(--glass-text-secondary)",
                              cursor: "pointer",
                              fontSize: "0.8125rem",
                              textDecoration: "underline"
                            }}
                          >
                            Change
                          </button>
                        </div>
                      ) : isCustomCollege ? (
                        <div>
                          <div style={{ position: "relative" }}>
                            <input
                              id="studentVerificationForm"
                              name="studentVerificationForm"
                              type="text"
                              value={studentVerificationForm.collegeName}
                              onChange={(e) => setStudentVerificationForm(c => ({...c, collegeName: e.target.value}))}
                              placeholder="Enter college name"
                              required
                            />
                            <button
                              type="button"
                              onClick={() => {
                                setIsCustomCollege(false);
                                setStudentVerificationForm(c => ({...c, collegeName: "", requestRepresentative: false}));
                              }}
                              style={{ position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "var(--glass-text-secondary)", fontSize: "0.85rem", textDecoration: "underline" }}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div style={{ position: "relative" }}>
                            <input
                              id="collegeSearchQuery"
                              name="collegeSearchQuery"
                              ref={collegeInputRef}
                              type="text"
                              value={collegeSearchQuery}
                              onChange={(e) => {
                                setCollegeSearchQuery(e.target.value);
                                setShowCollegeDropdown(true);
                                setHighlightedCollegeIndex(-1);
                              }}
                              onFocus={() => setShowCollegeDropdown(true)}
                              onKeyDown={handleCollegeKeyDown}
                              placeholder="Search colleges"
                              autoComplete="off"
                              style={{ paddingRight: "40px" }}
                            />
                            {collegeSearchQuery && (
                              <button
                                type="button"
                                aria-label="Clear search"
                                onClick={() => { setCollegeSearchQuery(""); collegeInputRef.current?.focus(); }}
                                style={{
                                  position: "absolute",
                                  right: "8px",
                                  top: "50%",
                                  transform: "translateY(-50%)",
                                  background: "none",
                                  border: "none",
                                  cursor: "pointer",
                                  color: "var(--glass-text-muted)",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  padding: "4px"
                                }}
                              >
                                <PortalIcon name="x" size={14} />
                              </button>
                            )}
                          </div>
                          {showCollegeDropdown && (
                            <div style={{
                              position: "absolute",
                              top: "100%",
                              left: 0,
                              right: 0,
                              maxHeight: "220px",
                              overflowY: "auto",
                              background: "var(--glass-bg)",
                              border: "1px solid var(--glass-border)",
                              borderRadius: "0 0 8px 8px",
                              boxShadow: "var(--glass-shadow-lg)",
                              zIndex: 50
                            }}>
                              {filteredColleges.length > 0 ? (
                                filteredColleges.map((college, index) => (
                                  <button
                                    key={college.name}
                                    type="button"
                                    onClick={() => handleCollegeSelect(college.name)}
                                    onMouseEnter={() => setHighlightedCollegeIndex(index)}
                                    style={{
                                      display: "flex",
                                      alignItems: "center",
                                      gap: "8px",
                                      width: "100%",
                                      textAlign: "left",
                                      padding: "10px 14px",
                                      border: "none",
                                      background: index === highlightedCollegeIndex
                                        ? "var(--glass-bg-hover)"
                                        : "transparent",
                                      color: "var(--glass-text-primary)",
                                      fontSize: "0.875rem",
                                      cursor: "pointer",
                                      borderBottom: "1px solid var(--glass-border)",
                                      transition: "background-color 150ms cubic-bezier(0.22, 1, 0.36, 1)"
                                    }}
                                  >
                                    <PortalIcon name="building" size={15} />
                                    <span>{college.name}</span>
                                  </button>
                                ))
                              ) : (
                                <div style={{ padding: "14px", textAlign: "center", color: "var(--glass-text-secondary)", fontSize: "0.85rem" }}>
                                  {collegeSearchQuery
                                    ? <><p style={{ margin: "0 0 4px" }}>No colleges found for "{collegeSearchQuery}"</p><p className="muted" style={{ margin: 0, fontSize: "0.8rem" }}>Add it manually below.</p></>
                                    : "Type to search colleges"
                                  }
                                </div>
                              )}
                              <div style={{ borderTop: "1px solid var(--glass-border)", padding: "8px" }}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsCustomCollege(true);
                                    setStudentVerificationForm(c => ({ ...c, collegeName: collegeSearchQuery }));
                                    setShowCollegeDropdown(false);
                                  }}
                                  style={{ width: "100%", padding: "8px", background: "var(--btn-secondary-bg)", border: "1px solid var(--glass-border-strong)", color: "var(--glass-text-primary)", borderRadius: "8px", cursor: "pointer", fontSize: "0.85rem", textAlign: "center", fontWeight: 500 }}
                                >
                                  My college is not listed
                                </button>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </label>
                  {user?.role === "student" && (
                    <label className="auth-field checkbox" style={{ marginTop: "1rem", marginBottom: "1rem" }}>
                      <input
                        id="studentVerificationForm_1"
                        name="studentVerificationForm_1"
                        type="checkbox"
                        checked={studentVerificationForm.requestRepresentative}
                        onChange={(e) => setStudentVerificationForm(c => ({ ...c, requestRepresentative: e.target.checked }))}
                        disabled={verificationSubmitLoading}
                      />
                      <span>I want to be a Representative for my college (Admin will review).</span>
                    </label>
                  )}
                  <label className="auth-field">
                    <span>College Student ID</span>
                    <input
                      id="studentVerificationForm_2"
                      name="studentVerificationForm_2"
                      onChange={(event) =>
                        setStudentVerificationForm((current) => ({
                          ...current,
                          collegeStudentId: event.target.value
                        }))
                      }
                      placeholder="Enter your college ID"
                      required
                      type="text"
                      value={studentVerificationForm.collegeStudentId}
                    />
                  </label>
                  <label className="auth-field">
                    <span>Official College Email (optional)</span>
                    <input
                      id="studentVerificationForm_3"
                      name="studentVerificationForm_3"
                      onChange={(event) =>
                        setStudentVerificationForm((current) => ({
                          ...current,
                          officialCollegeEmail: event.target.value
                        }))
                      }
                      placeholder="name@college.edu"
                      type="email"
                      value={studentVerificationForm.officialCollegeEmail}
                    />
                  </label>
                  <label className="auth-field">
                    <span>Student Proof Document</span>
                    <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
                      <label 
                        className="action-button neutral" 
                        style={{ margin: 0, cursor: verificationSubmitLoading ? "not-allowed" : "pointer" }}
                      >
                        {verificationSubmitLoading ? "Submitting..." : "Choose File"}
                        <input
                          id="proofFile"
                          name="proofFile"
                          accept="image/*,.pdf"
                          onChange={handleProofFileChange}
                          type="file"
                          disabled={verificationSubmitLoading}
                          style={{ display: "none" }}
                        />
                      </label>
                      <span className="muted" style={{ fontSize: "0.875rem", wordBreak: "break-all" }}>
                        {studentProofName || user?.studentProofOriginalName || "No file chosen"}
                      </span>
                    </div>
                  </label>
              </div>
              <p className="muted">
                Upload a college ID card, bonafide certificate, fee receipt, or admission proof. PDF and image files are supported.
              </p>
                <button className="action-button approve" disabled={verificationSubmitLoading} type="submit" style={{ width: "100%", padding: "12px 16px", borderRadius: "8px", marginTop: "12px" }}>
                  {verificationSubmitLoading
                    ? "Submitting..."
                    : user?.studentVerificationStatus === "pending"
                      ? "Resubmit Student Verification"
                      : "Submit Student Verification"}
                </button>
              </form>
              <div className="detail-grid">
                <article className="detail-card">
                  <h3>Proof Document</h3>
                  {user?.studentProofUrl ? (
                    <a href={buildAuthorizedApiUrl(user.studentProofUrl)} rel="noreferrer" target="_blank">
                      Open {user.studentProofOriginalName || "proof document"}
                    </a>
                  ) : (
                    <p>No proof document saved.</p>
                  )}
                </article>
                <article className="detail-card">
                  <h3>Official Email Status</h3>
                  <p>{user?.officialCollegeEmailVerified ? "Verified" : "Pending verification"}</p>
                </article>
              </div>

              {user?.officialCollegeEmail && !user?.officialCollegeEmailVerified ? (
                <>
                  <div className="panel-actions">
                    <button
                      className="action-button approve"
                      disabled={verificationBusy}
                      onClick={handleSendCollegeEmailOtp}
                      type="button"
                    >
                      {verificationBusy ? "Sending..." : "Send College Email OTP"}
                    </button>
                  </div>
                  <form className="panel-form" onSubmit={handleVerifyCollegeEmailOtp}>
                    <label className="auth-field">
                      <span>College Email OTP</span>
                      <input
                        id="collegeEmailOtp"
                        name="collegeEmailOtp"
                        inputMode="numeric"
                        maxLength={6}
                        minLength={6}
                        onChange={(event) => setCollegeEmailOtp(event.target.value)}
                        placeholder="6-digit OTP"
                        required
                        type="text"
                        value={collegeEmailOtp}
                      />
                    </label>
                    <button className="auth-submit" disabled={verificationBusy} type="submit">
                      {verificationBusy ? "Verifying..." : "Verify College Email"}
                    </button>
                  </form>
                </>
              ) : null}
            </div>
          ) : null}

          {user?.role === "representative" ? (
            <div className="panel-subsection">
              <h3>Email Migration Request</h3>
              <p className="muted">
                As a representative, you can request to transfer your account to a new email address. This requires Admin approval.
              </p>
              
              {user?.pendingEmailMigrationStatus === "pending" ? (
                <div className="detail-grid">
                  <article className="detail-card">
                    <h3>Pending Migration</h3>
                    <p>You have requested to migrate this account to <strong>{user?.pendingEmailMigration}</strong>. Waiting for admin approval.</p>
                  </article>
                </div>
              ) : (
                <form className="panel-form" onSubmit={handleRequestEmailMigration}>
                  <div className="panel-form-grid">
                    <label className="auth-field">
                      <span>New Email Address</span>
                      <input
                        id="migrationEmail"
                        name="migrationEmail"
                        onChange={(event) => setMigrationEmail(event.target.value)}
                        placeholder="new.email@college.edu"
                        required
                        type="email"
                        value={migrationEmail}
                      />
                    </label>
                  </div>
                  <button className="auth-submit" disabled={migrationLoading} type="submit">
                    {migrationLoading ? "Requesting..." : "Request Email Migration"}
                  </button>
                </form>
              )}
            </div>
          ) : null}
        </SectionCard>
      ) : null}

      {activeTab === "notifications" ? (
        <SectionCard
          title="Notifications"
          description="Choose which reminders and alerts stay active for your account."
        >
          <div className="overview-stat-strip" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "16px" }}>
            {[
              {
                key: "emailAnnouncements",
                title: "Email announcements",
                note: "Receive important platform announcements by email.",
                icon: "mail"
              },
              {
                key: "noticeAlerts",
                title: "Notice alerts",
                note: "Get notified when your selected college publishes a notice.",
                icon: "bell"
              },
              {
                key: "quizReminders",
                title: "Quiz reminders",
                note: "Receive reminders for representative-published quiz updates.",
                icon: "file-text"
              },
              {
                key: "darkModePreferred",
                title: "Theme preference sync",
                note: "Remember your preferred account view styling locally.",
                icon: "palette"
              }
            ].map((item) => (
              <article
                className="overview-stat-tile"
                key={item.key}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  minHeight: "160px"
                }}
              >
                <div className="stat-tile-header" style={{ marginBottom: "12px" }}>
                  <span className="stat-tile-icon">
                    <PortalIcon name={item.icon} size={16} />
                  </span>
                  <p className="overview-stat-label" style={{ fontSize: "0.95rem", fontWeight: 600, color: "var(--glass-text-primary)" }}>{item.title}</p>
                </div>
                <p className="stat-tile-note" style={{ flexGrow: 1, fontSize: "0.85rem", marginBottom: "16px", color: "var(--glass-text-secondary)", lineHeight: 1.5 }}>
                  {item.note}
                </p>
                <div style={{ marginTop: "auto" }}>
                  <button
                    className={preferences[item.key] ? "action-button approve" : "action-button neutral"}
                    disabled={settingsLoading || preferencesSaving}
                    onClick={() => togglePreference(item.key)}
                    type="button"
                    style={{
                      width: "100%",
                      margin: 0,
                      padding: "8px 12px",
                      fontSize: "0.85rem"
                    }}
                  >
                    {preferencesSaving ? "Saving..." : preferences[item.key] ? "Enabled" : "Disabled"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </SectionCard>
      ) : null}

      {activeTab === "history" ? (
        <SectionCard
          title="History"
          description="Review your AI activity and history visibility preference from one place."
        >
          <div className="overview-stat-strip" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "16px", marginBottom: "20px" }}>
            <article className="overview-stat-tile">
              <div className="stat-tile-header">
                <span className="stat-tile-icon">
                  <PortalIcon name="eye" size={16} />
                </span>
                <p className="overview-stat-label" style={{ fontSize: "0.95rem", fontWeight: 600, color: "var(--glass-text-primary)" }}>AI history visibility</p>
              </div>
              <p className="stat-tile-note" style={{ color: "var(--glass-text-secondary)", fontWeight: 500, fontSize: "0.875rem", marginTop: "8px" }}>
                {preferences.aiHistoryVisible ? "Visible in your account" : "Hidden in your account view"}
              </p>
              <div style={{ marginTop: "16px" }}>
                <button
                  className={preferences.aiHistoryVisible ? "action-button approve" : "action-button neutral"}
                  onClick={() => togglePreference("aiHistoryVisible")}
                  type="button"
                  style={{ width: "100%", padding: "8px 12px", margin: 0, fontSize: "0.85rem" }}
                >
                  {preferences.aiHistoryVisible ? "Visibility enabled" : "Visibility disabled"}
                </button>
              </div>
            </article>
            <article className="overview-stat-tile">
              <div className="stat-tile-header">
                <span className="stat-tile-icon">
                  <PortalIcon name="books" size={16} />
                </span>
                <p className="overview-stat-label" style={{ fontSize: "0.95rem", fontWeight: 600, color: "var(--glass-text-primary)" }}>Entries loaded</p>
              </div>
              <h2 className="stat-tile-value" style={{ marginTop: "12px" }}>
                {historyLoading ? "..." : historyItems.length}
              </h2>
            </article>
          </div>

          {preferences.aiHistoryVisible ? (
            <div className="overview-stat-strip" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "16px" }}>
              {historyLoading ? <p className="muted">Loading account history...</p> : null}
              {!historyLoading && !historyItems.length ? (
                <p className="muted">No AI history found yet for this account.</p>
              ) : null}
              {historyItems.slice(0, 8).map((item) => (
                <article className="overview-stat-tile" key={item._id} style={{ display: "flex", flexDirection: "column" }}>
                  <h3 style={{ fontSize: "1rem", color: "var(--glass-text-primary)", marginBottom: "8px", fontWeight: 600 }}>{item.question}</h3>
                  <p className="muted" style={{ fontSize: "0.75rem", marginBottom: "12px", color: "var(--glass-text-muted)", display: "flex", alignItems: "center", gap: "6px", fontVariantNumeric: "tabular-nums" }}>
                    <PortalIcon name="clock" size={13} />
                    <span>{new Date(item.createdAt).toLocaleString()}</span>
                  </p>
                  <p
                    className="summary-text"
                    title={expandedHistoryItems[item._id] ? "Click to collapse" : "Click to expand"}
                    style={{ cursor: "pointer", fontSize: "0.875rem", color: "var(--glass-text-secondary)", flexGrow: 1, lineHeight: 1.5, ...(expandedHistoryItems[item._id] ? { WebkitLineClamp: "unset", display: "block" } : {}) }}
                    onClick={() => toggleExpand(item._id)}
                  >
                    {item.answer?.summary || (typeof item.answer === "string" ? item.answer : "No answer saved.")}
                  </p>
                </article>
              ))}
            </div>
          ) : null}
        </SectionCard>
      ) : null}

      {activeTab === "blocked" ? (
        <SectionCard
          title="Blocked Users"
          description="Keep track of muted or blocked community contacts and manage your list."
        >
          <form className="panel-form" onSubmit={handleAddBlockedUser}>
            <div className="panel-form-grid">
              <label className="auth-field">
                <span>Label</span>
                <input
                  id="blockedUserForm"
                  name="blockedUserForm"
                  onChange={(event) =>
                    setBlockedUserForm((current) => ({ ...current, label: event.target.value }))
                  }
                  placeholder="Name or label"
                  required
                  type="text"
                  value={blockedUserForm.label}
                />
              </label>
              <label className="auth-field">
                <span>Email (optional)</span>
                <input
                  id="blockedUserForm_1"
                  name="blockedUserForm_1"
                  onChange={(event) =>
                    setBlockedUserForm((current) => ({ ...current, email: event.target.value }))
                  }
                  placeholder="user@example.com"
                  type="email"
                  value={blockedUserForm.email}
                />
              </label>
              <label className="auth-field">
                <span>Reason (optional)</span>
                <input
                  id="blockedUserForm_2"
                  name="blockedUserForm_2"
                  onChange={(event) =>
                    setBlockedUserForm((current) => ({ ...current, reason: event.target.value }))
                  }
                  placeholder="Why you blocked this person"
                  type="text"
                  value={blockedUserForm.reason}
                />
              </label>
            </div>
            <button className="auth-submit" disabled={blockedUserSaving} type="submit">
              {blockedUserSaving ? "Saving..." : "Add Blocked User"}
            </button>
          </form>
          {!blockedUsers.length ? (
            <p className="muted">You have not blocked any community users.</p>
          ) : null}
          <div className="panel-list">
            {blockedUsers.map((item) => (
              <article className="panel-card" key={item._id}>
                <h3>{item.label}</h3>
                <p className="muted">{item.email || "No email saved"}</p>
                <p className="muted">{item.reason || "No reason added"}</p>
                <div className="panel-actions">
                  <button
                    className="action-button neutral"
                    disabled={blockedUserSaving}
                    onClick={() => handleRemoveBlockedUser(item._id)}
                    type="button"
                  >
                    {blockedUserSaving ? "Removing..." : "Remove Block"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </SectionCard>
      ) : null}

      {activeTab === "guidelines" ? (
        <SectionCard
          title="Community Guidelines"
          description="Platform rules for respectful academic collaboration and safe content sharing."
        >
          <div className="overview-stat-strip" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "16px" }}>
            {[
              {
                text: "Share academic content only if it is original, permitted, or properly attributed.",
                icon: "file-text"
              },
              {
                text: "Do not spam discussions, comments, or doubt threads with repeated promotions.",
                icon: "shield"
              },
              {
                text: "Avoid harassment, impersonation, or posting private personal details of students or faculty.",
                icon: "alert"
              },
              {
                text: "Upload quizzes, notes, and notices only under the correct college and course context.",
                icon: "folder"
              },
              {
                text: "Report plagiarism, unsafe content, or misuse through admin moderation channels.",
                icon: "flag"
              }
            ].map((rule, idx) => (
              <article
                className="overview-stat-tile"
                key={idx}
                style={{
                  display: "flex",
                  flexDirection: "column"
                }}
              >
                <div className="stat-tile-header" style={{ marginBottom: "12px" }}>
                  <span className="stat-tile-icon">
                    <PortalIcon name={rule.icon} size={16} />
                  </span>
                  <p className="overview-stat-label" style={{ fontSize: "0.95rem", fontWeight: 600, color: "var(--glass-text-primary)" }}>Rule {idx + 1}</p>
                </div>
                <p className="stat-tile-note" style={{ flexGrow: 1, fontSize: "0.875rem", color: "var(--glass-text-secondary)", lineHeight: 1.5, margin: 0 }}>
                  {rule.text}
                </p>
              </article>
            ))}
          </div>
        </SectionCard>
      ) : null}

      {activeTab === "security" ? (
        <>
          <SectionCard
            title="Security"
            description="Change your password and review the account protection reminders for this profile."
          >
          <form className="panel-form" onSubmit={handlePasswordSubmit}>
            <label className="auth-field">
              <span>Current Password</span>
              <div className="inline-field">
                <input
                  id="passwordForm"
                  name="passwordForm"
                  onChange={(event) =>
                    setPasswordForm((current) => ({
                      ...current,
                      currentPassword: event.target.value
                    }))
                  }
                  required
                  type={showPasswordFields.current ? "text" : "password"}
                  value={passwordForm.currentPassword}
                />
                <button
                  className="field-toggle"
                  onClick={() => togglePasswordField("current")}
                  type="button"
                >
                  {showPasswordFields.current ? "Hide" : "Show"}
                </button>
              </div>
            </label>
            <label className="auth-field">
              <span>New Password</span>
              <div className="inline-field">
                <input
                  id="passwordForm_1"
                  name="passwordForm_1"
                  minLength={6}
                  onChange={(event) =>
                    setPasswordForm((current) => ({ ...current, newPassword: event.target.value }))
                  }
                  required
                  type={showPasswordFields.next ? "text" : "password"}
                  value={passwordForm.newPassword}
                />
                <button
                  className="field-toggle"
                  onClick={() => togglePasswordField("next")}
                  type="button"
                >
                  {showPasswordFields.next ? "Hide" : "Show"}
                </button>
              </div>
            </label>
            <label className="auth-field">
              <span>Confirm New Password</span>
              <div className="inline-field">
                <input
                  id="passwordForm_2"
                  name="passwordForm_2"
                  minLength={6}
                  onChange={(event) =>
                    setPasswordForm((current) => ({
                      ...current,
                      confirmPassword: event.target.value
                    }))
                  }
                  required
                  type={showPasswordFields.confirm ? "text" : "password"}
                  value={passwordForm.confirmPassword}
                />
                <button
                  className="field-toggle"
                  onClick={() => togglePasswordField("confirm")}
                  type="button"
                >
                  {showPasswordFields.confirm ? "Hide" : "Show"}
                </button>
              </div>
            </label>

            <div className="detail-grid">
              <article className="detail-card">
                <h3>Password Strength</h3>
                <p>{passwordStrength}</p>
              </article>
              <article className="detail-card">
                <h3>Recommended Practice</h3>
                <p>Use 10 or more characters with a mix of words, numbers, and symbols.</p>
              </article>
              <article className="detail-card">
                <h3>Recovery Reminder</h3>
                <p>Keep access to your registered email because OTP reset uses that mailbox.</p>
              </article>
            </div>

            <button className="auth-submit" disabled={passwordLoading} type="submit">
              {passwordLoading ? "Updating..." : "Change Password"}
            </button>
          </form>
        </SectionCard>

        <SectionCard
          title="Two-Factor Authentication (2FA)"
          description="Protect your account with an extra security step. If enabled, you must authenticate using your device."
        >
          {user?.twoFactorEnabled ? (
            <div className="two-factor-settings-enabled">
              <div className="surface-success-box" style={{ marginBottom: "20px" }}>
                <p style={{ color: "#16a34a", fontWeight: 600, display: "flex", alignItems: "center", gap: "8px", margin: 0 }}>
                  <PortalIcon name="check-circle" size={16} />
                  <span>Two-factor authentication is active</span>
                </p>
                <p className="muted" style={{ fontSize: "0.875rem", marginTop: "4px", marginBottom: 0 }}>
                  Your account requires a code from your authenticator app when logging in.
                </p>
              </div>

              {showDisableForm ? (
                <form className="panel-form" onSubmit={handleDisable2faSubmit}>
                  <label className="auth-field">
                    <span>Enter Current Password</span>
                    <input
                      id="disablePassword"
                      name="disablePassword"
                      onChange={(event) => setDisablePassword(event.target.value)}
                      placeholder="Confirm your password to disable 2FA"
                      required
                      type="password"
                      value={disablePassword}
                    />
                  </label>
                  <div className="button-group" style={{ display: "flex", gap: "12px" }}>
                    <button className="action-button reject" disabled={disableLoading} type="submit">
                      {disableLoading ? "Disabling..." : "Confirm Disable"}
                    </button>
                    <button
                      className="action-button neutral"
                      onClick={() => {
                        setShowDisableForm(false);
                        setDisablePassword("");
                      }}
                      type="button"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  className="action-button reject"
                  onClick={() => setShowDisableForm(true)}
                  type="button"
                >
                  Disable Two-Factor Authentication
                </button>
              )}
            </div>
          ) : (
            <div className="two-factor-settings-disabled">
              {!setupData ? (
                <button
                  className="auth-submit"
                  disabled={setupLoading}
                  onClick={handleEnable2faInit}
                  type="button"
                >
                  {setupLoading ? "Initializing..." : "Enable Two-Factor Authentication"}
                </button>
              ) : (
                <div className="two-factor-setup-flow">
                  <p className="muted" style={{ marginBottom: "20px" }}>
                    Scan the QR code below using your authenticator app (Google Authenticator, Authy, Microsoft Authenticator, etc.) to set up 2FA.
                  </p>

                  <div className="surface-inset-box" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "16px", padding: "24px", maxWidth: "320px", margin: "0 auto 24px auto" }}>
                    {setupData.qrDataUrl ? (
                      <img
                        alt="2FA QR Code"
                        src={setupData.qrDataUrl}
                        style={{ borderRadius: "8px", background: "#ffffff", padding: "8px", border: "1px solid var(--glass-border)" }}
                        width="200"
                        height="200"
                      />
                    ) : null}
                    <div style={{ textAlign: "center" }}>
                      <p className="muted" style={{ fontSize: "0.75rem", margin: "0 0 6px" }}>Enter this key manually if needed:</p>
                      <code style={{ background: "var(--glass-bg-hover)", border: "1px solid var(--glass-border)", padding: "4px 8px", borderRadius: "6px", fontSize: "0.875rem", color: "var(--glass-text-primary)", wordBreak: "break-all" }}>{setupData.secret}</code>
                    </div>
                  </div>

                  <form className="panel-form" onSubmit={handleEnable2faVerify}>
                    <label className="auth-field">
                      <span>Enter 6-Digit Authentication Code</span>
                      <input
                        id="setupCode"
                        name="setupCode"
                        maxLength={6}
                        minLength={6}
                        onChange={(event) => setSetupCode(event.target.value)}
                        placeholder="6-digit code"
                        required
                        type="text"
                        value={setupCode}
                      />
                    </label>
                    <div className="button-group" style={{ display: "flex", gap: "12px" }}>
                      <button className="auth-submit" disabled={setupLoading} type="submit">
                        {setupLoading ? "Enabling..." : "Verify & Enable"}
                      </button>
                      <button
                        className="action-button neutral"
                        onClick={() => {
                          setSetupData(null);
                          setSetupCode("");
                        }}
                        type="button"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Export & Delete Personal Data"
          description="Download a copy of your account data or permanently delete your account in accordance with applicable data protection laws."
        >
          <div style={{ display: "grid", gap: "16px" }}>
            <div className="surface-inset-box" style={{ padding: "20px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
              <div>
                <h3 style={{ fontSize: "1rem", margin: "0 0 4px 0", color: "var(--glass-text-primary)" }}>Download Your Data (JSON)</h3>
                <p style={{ color: "var(--glass-text-secondary)", fontSize: "0.875rem", margin: 0 }}>
                  Export your profile, preferences, AI study history, uploaded resources, quiz results, and payment history.
                </p>
              </div>
              <button
                className="action-button neutral"
                disabled={exportingData}
                onClick={async () => {
                  setExportingData(true);
                  setError("");
                  try {
                    const response = await apiClient.get("/settings/me/export");
                    const blob = new Blob([JSON.stringify(response.data.data, null, 2)], {
                      type: "application/json"
                    });
                    const url = URL.createObjectURL(blob);
                    const anchor = document.createElement("a");
                    anchor.href = url;
                    anchor.download = `campus-knowledge-hub-export-${new Date().toISOString().slice(0, 10)}.json`;
                    document.body.appendChild(anchor);
                    anchor.click();
                    anchor.remove();
                    URL.revokeObjectURL(url);
                    setSuccess("Your personal data export has downloaded.");
                  } catch (requestError) {
                    setError(requestError.response?.data?.message || "Failed to export account data.");
                  } finally {
                    setExportingData(false);
                  }
                }}
                type="button"
              >
                {exportingData ? "Preparing Export..." : "Download My Data"}
              </button>
            </div>

            <div className="surface-danger-box" style={{ padding: "20px" }}>
              <h3 style={{ color: "var(--btn-danger-text)", fontSize: "1rem", margin: "0 0 8px 0" }}>Delete Account Permanently</h3>
              <p style={{ color: "var(--glass-text-secondary)", fontSize: "0.875rem", margin: "0 0 20px 0", lineHeight: 1.5 }}>
                Deleting your account permanently removes your profile, verification documents, personal resources, AI history, notifications, and active sessions. This action is irreversible. Statutory payment records remain anonymized for tax/accounting compliance.
              </p>
              <button
                className="action-button reject"
                disabled={deletingAccount}
                onClick={async () => {
                  const conf = window.confirm("Are you sure you want to permanently delete your account and personal data? This cannot be undone.");
                  if (!conf) return;
                  const pwd = requestDeletePassword("your account and all personal data");
                  if (!pwd) return;

                  setDeletingAccount(true);
                  setError("");
                  try {
                    await apiClient.delete("/settings/me", {
                      data: { currentPassword: pwd }
                    });
                    await logout();
                  } catch (requestError) {
                    setError(requestError.response?.data?.message || "Failed to delete account. Verify your current password and try again.");
                  } finally {
                    setDeletingAccount(false);
                  }
                }}
                type="button"
              >
                {deletingAccount ? "Deleting Account..." : "Delete My Account"}
              </button>
            </div>
          </div>
        </SectionCard>
        </>
      ) : null}

      {activeTab === "billing" ? (
        <SectionCard
          title="Billing & Subscriptions"
          description="View your active pass status and billing terms."
        >
          <div className="surface-inset-box" style={{ padding: "20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "16px" }}>
              <div>
                <h3 style={{ margin: "0 0 4px 0", fontSize: "1rem", color: "var(--glass-text-primary)" }}>
                  {user?.premiumUntil && new Date(user.premiumUntil) > new Date()
                    ? "Current Plan: Monthly Basic Pass (Active)"
                    : "Current Plan: Free Tier"}
                </h3>
                <p style={{ margin: 0, color: "var(--glass-text-secondary)", fontSize: "0.875rem" }}>
                  {user?.premiumUntil && new Date(user.premiumUntil) > new Date()
                    ? `Active through ${new Date(user.premiumUntil).toLocaleDateString()}. Passes are 30-day one-time unlocks with no automatic recurring charges.`
                    : "You do not have an active paid 30-day pass."}
                </p>
              </div>
            </div>
            <div style={{ marginTop: "20px", borderTop: "1px solid var(--glass-border)", paddingTop: "16px" }}>
              <p style={{ color: "var(--glass-text-secondary)", fontSize: "0.875rem", margin: 0, lineHeight: 1.5 }}>
                All digital unlocks, 30-day passes, Marketplace purchases, and group capacity upgrades are one-time Razorpay payments processed in INR and are non-refundable once provisioned, except for verified duplicate or failed-delivery debits.
              </p>
            </div>
          </div>
        </SectionCard>
      ) : null}
    </div>
  );
}
