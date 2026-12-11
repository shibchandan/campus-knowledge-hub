import { useEffect, useState, useRef } from "react";
import { apiClient } from "../lib/apiClient";
import { useAuth } from "../auth/AuthContext";
import { useConfirm } from "../ui/ConfirmContext";
import { useToast } from "../ui/ToastContext";
import { PortalIcon } from "../components/PortalIcons";

export function CommunityPage() {
  const { user } = useAuth();
  const confirm = useConfirm();
  const { showError, showSuccess } = useToast();

  const [groups, setGroups] = useState([]);
  const [activeGroup, setActiveGroup] = useState(null);
  const [messages, setMessages] = useState([]);
  
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  
  const [messageText, setMessageText] = useState("");
  const [sending, setSending] = useState(false);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupDesc, setNewGroupDesc] = useState("");
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [joinCode, setJoinCode] = useState("");

  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [upgradeSlots, setUpgradeSlots] = useState(100);

  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [groupMembers, setGroupMembers] = useState([]);

  const chatEndRef = useRef(null);
  const pollInterval = useRef(null);

  useEffect(() => {
    fetchGroups();
  }, []);

  useEffect(() => {
    if (activeGroup) {
      fetchMessages(activeGroup._id);
      pollInterval.current = setInterval(() => {
        pollMessages(activeGroup._id);
      }, 3000);
    } else {
      setMessages([]);
    }

    return () => {
      if (pollInterval.current) clearInterval(pollInterval.current);
    };
  }, [activeGroup]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function fetchGroupMembers() {
    try {
      const res = await apiClient.get(`/community/groups/${activeGroup._id}/members`);
      setGroupMembers(res.data.data.members || []);
    } catch (err) {
      showError("Failed to fetch members");
    }
  }

  useEffect(() => {
    if (showSettingsModal && activeGroup) {
      fetchGroupMembers();
    }
  }, [showSettingsModal, activeGroup]);

  async function fetchGroups() {
    setLoadingGroups(true);
    try {
      const res = await apiClient.get("/community/groups");
      setGroups(res.data.data || []);
    } catch (err) {
      showError("Failed to fetch groups.");
    } finally {
      setLoadingGroups(false);
    }
  }

  async function fetchMessages(groupId) {
    setLoadingMessages(true);
    try {
      const res = await apiClient.get(`/community/groups/${groupId}/messages`);
      setMessages(res.data.data || []);
    } catch (err) {
      showError("Failed to load messages.");
    } finally {
      setLoadingMessages(false);
    }
  }

  async function pollMessages(groupId) {
    try {
      const res = await apiClient.get(`/community/groups/${groupId}/messages`);
      setMessages(res.data.data || []);
    } catch (err) {
      // silently fail polling
    }
  }

  async function handleCreateGroup(e) {
    e.preventDefault();
    try {
      const res = await apiClient.post("/community/groups", { name: newGroupName, description: newGroupDesc });
      showSuccess("Group created!");
      setShowCreateModal(false);
      setNewGroupName("");
      setNewGroupDesc("");
      fetchGroups();
      setActiveGroup(res.data.data);
    } catch (err) {
      showError(err.response?.data?.message || "Failed to create group");
    }
  }

  async function handleJoinGroup(e) {
    e.preventDefault();
    try {
      const res = await apiClient.post("/community/groups/join", { inviteCode: joinCode });
      showSuccess("Joined group successfully!");
      setShowJoinModal(false);
      setJoinCode("");
      fetchGroups();
      setActiveGroup(res.data.data.group);
    } catch (err) {
      showError(err.response?.data?.message || "Invalid Invite Code");
    }
  }

  async function handleSendMessage(e) {
    e.preventDefault();
    if (!messageText.trim() || !activeGroup) return;

    const originalText = messageText.trim();
    const tempId = `temp-${Date.now()}`;
    const tempMessage = {
      _id: tempId,
      text: originalText,
      sender: user,
      createdAt: new Date().toISOString(),
      reactions: [],
      isOptimistic: true
    };

    setMessages((prev) => [...prev, tempMessage]);
    setMessageText("");
    setSending(true);

    try {
      await apiClient.post(`/community/groups/${activeGroup._id}/messages`, { text: originalText });
      pollMessages(activeGroup._id);
    } catch (err) {
      showError("Failed to send message");
      setMessages((prev) => prev.filter(m => m._id !== tempId));
      setMessageText(originalText); 
    } finally {
      setSending(false);
    }
  }

  async function handleReact(msgId, emoji) {
    const originalMessages = [...messages];
    setMessages((prev) => 
      prev.map(msg => {
        if (msg._id !== msgId) return msg;

        const newReactions = [...(msg.reactions || [])];
        const existingReactionIndex = newReactions.findIndex(r => r.emoji === emoji);

        if (existingReactionIndex !== -1) {
          const reaction = newReactions[existingReactionIndex];
          if (reaction.users.includes(user.id)) {
            reaction.users = reaction.users.filter(uid => uid !== user.id);
            if (reaction.users.length === 0) {
              newReactions.splice(existingReactionIndex, 1);
            }
          } else {
            reaction.users.push(user.id);
          }
        } else {
          newReactions.push({ emoji, users: [user.id] });
        }

        return { ...msg, reactions: newReactions };
      })
    );

    try {
      await apiClient.post(`/community/messages/${msgId}/react`, { emoji });
      pollMessages(activeGroup._id);
    } catch (err) {
      showError("Failed to add reaction");
      setMessages(originalMessages);
    }
  }

  async function handleUpgradeCheckout(e) {
    e.preventDefault();
    try {
      const orderRes = await apiClient.post("/payments/create-order", {
        paymentType: "group_capacity",
        targetId: activeGroup._id,
        extraCapacity: upgradeSlots
      });
      const { orderId, amount, currency, key } = orderRes.data.data;

      const options = {
        key,
        amount,
        currency,
        name: "Campus Hub",
        description: `Upgrade Capacity (+${upgradeSlots} slots)`,
        order_id: orderId,
        handler: async function (response) {
          try {
            await apiClient.post("/payments/verify", response);
            showSuccess("Group capacity upgraded!");
            setShowUpgradeModal(false);
            fetchGroups(); 
          } catch (err) {
            showError("Payment verification failed.");
          }
        },
        theme: { color: "#2563eb" }
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", () => showError("Payment failed or cancelled"));
      rzp.open();
    } catch (err) {
      showError("Failed to initiate checkout");
    }
  }

  async function handleLeaveGroup() {
    const isConfirmed = await confirm({
      title: "Leave Group",
      message: `Are you sure you want to leave "${activeGroup?.name}"? You will need the invite code to rejoin.`,
      confirmText: "Leave Group",
      intent: "danger"
    });
    if (!isConfirmed) return;

    try {
      await apiClient.post(`/community/groups/${activeGroup._id}/leave`);
      showSuccess("Left group");
      setShowSettingsModal(false);
      setActiveGroup(null);
      fetchGroups();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to leave");
    }
  }

  async function handleDeleteGroup() {
    const currentPassword = await confirm({
      title: "Delete Group",
      message: `Are you sure you want to permanently delete "${activeGroup?.name}"? This deletes all messages and removes all members. This cannot be undone.`,
      confirmText: "Delete Group",
      intent: "danger",
      requirePassword: true
    });
    
    if (!currentPassword || typeof currentPassword !== "string") return;

    try {
      await apiClient.delete(`/community/groups/${activeGroup._id}`, {
        data: { currentPassword }
      });
      showSuccess("Group deleted");
      setShowSettingsModal(false);
      setActiveGroup(null);
      fetchGroups();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to delete group");
    }
  }

  async function handleTransferAdmin(newAdminId, newAdminName) {
    const isConfirmed = await confirm({
      title: "Transfer Admin Rights",
      message: `Are you sure you want to transfer ownership of "${activeGroup?.name}" to ${newAdminName}? You will become a regular member and lose the ability to manage the group.`,
      confirmText: "Transfer Admin",
      intent: "danger"
    });
    if (!isConfirmed) return;

    try {
      await apiClient.put(`/community/groups/${activeGroup._id}/transfer`, { newAdminId });
      showSuccess("Admin transferred");
      fetchGroups(); 
      setActiveGroup(null); 
      setShowSettingsModal(false);
    } catch (err) {
      showError(err.response?.data?.message || "Failed to transfer");
    }
  }

  async function handleToggleRestriction() {
    try {
      const res = await apiClient.put(`/community/groups/${activeGroup._id}/restrict`);
      setActiveGroup(res.data.data);
      showSuccess(res.data.data.onlyAdminsCanMessage ? "Only admins can message now" : "Everyone can message now");
      fetchGroups();
    } catch (err) {
      showError("Failed to update restriction");
    }
  }

  function getInitials(name) {
    if (!name) return "?";
    return name.substring(0, 2).toUpperCase();
  }

  function getAvatarColor(name) {
    const colors = ["#2563eb", "#16a34a", "#d97706", "#0284c7", "#475569", "#dc2626"];
    if (!name) return colors[0];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  }

  return (
    <div className="page-stack" style={{ height: "calc(100vh - 100px)", display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
        <div>
          <h1 style={{ margin: 0 }}>Community Chat</h1>
          <p className="muted" style={{ margin: 0 }}>Connect with peers in real time.</p>
        </div>
      </div>

      <div style={{
        display: "flex",
        flex: 1,
        background: "var(--glass-bg)",
        borderRadius: "12px",
        border: "1px solid var(--glass-border)",
        boxShadow: "var(--glass-shadow-sm)",
        overflow: "hidden"
      }}>

        {/* LEFT SIDEBAR - Groups */}
        <div style={{
          width: "320px",
          borderRight: "1px solid var(--glass-border)",
          display: "flex",
          flexDirection: "column",
          background: "var(--glass-bg-subtle)"
        }}>
          <div style={{ padding: "16px", borderBottom: "1px solid var(--glass-border)", display: "flex", gap: "8px" }}>
            <button onClick={() => setShowCreateModal(true)} className="action-button approve" style={{ flex: 1 }}>
              Create
            </button>
            <button onClick={() => setShowJoinModal(true)} className="action-button neutral" style={{ flex: 1 }}>
              Join Link
            </button>
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: "12px", overflowX: "hidden", display: "flex", flexDirection: "column", gap: "4px" }}>
            {loadingGroups ? (
              <p className="muted" style={{ textAlign: "center", marginTop: "16px" }}>Loading groups...</p>
            ) : groups.length === 0 ? (
              <div style={{ textAlign: "center", padding: "32px 16px" }}>
                <span style={{ display: "inline-flex", justifyContent: "center", marginBottom: "12px", color: "var(--glass-text-muted)" }}>
                  <PortalIcon name="users" size={28} />
                </span>
                <p className="muted" style={{ fontSize: "0.875rem", margin: 0 }}>No groups yet. Create or join one to get started.</p>
              </div>
            ) : (
              groups.map(g => {
                const isActive = activeGroup?._id === g._id;
                const avatarColor = getAvatarColor(g.name);

                return (
                  <div
                    key={g._id}
                    onClick={() => setActiveGroup(g)}
                    style={{
                      padding: "12px 16px",
                      borderRadius: "10px",
                      cursor: "pointer",
                      background: isActive ? "var(--glass-bg-active)" : "transparent",
                      border: isActive ? "1px solid var(--glass-border-strong)" : "1px solid transparent",
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      transition: "background-color 150ms cubic-bezier(0.22, 1, 0.36, 1), border-color 150ms cubic-bezier(0.22, 1, 0.36, 1)"
                    }}
                    onMouseEnter={(e) => {
                      if (!isActive) e.currentTarget.style.background = "var(--glass-bg-hover)";
                    }}
                    onMouseLeave={(e) => {
                      if (!isActive) e.currentTarget.style.background = "transparent";
                    }}
                  >
                    <div style={{
                      minWidth: "40px",
                      height: "40px",
                      borderRadius: "10px",
                      background: avatarColor,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#ffffff",
                      fontWeight: 600,
                      fontSize: "0.9rem"
                    }}>
                      {getInitials(g.name)}
                    </div>
                    <div style={{ flex: 1, overflow: "hidden" }}>
                      <strong style={{ display: "block", color: "var(--glass-text-primary)", fontSize: "0.95rem", fontWeight: 600, marginBottom: "2px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{g.name}</strong>
                      {g.description && <span className="muted" style={{ fontSize: "0.8rem", display: "block", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{g.description}</span>}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT SIDE - Chat Window */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", background: "transparent", position: "relative" }}>
          {activeGroup ? (
            <>
              {/* Chat Header */}
              <div style={{ padding: "16px 24px", borderBottom: "1px solid var(--glass-border)", display: "flex", justifyContent: "space-between", alignItems: "center", background: "var(--glass-bg-subtle)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{
                    width: "44px", height: "44px", borderRadius: "10px",
                    background: getAvatarColor(activeGroup.name), display: "flex", alignItems: "center", justifyContent: "center",
                    color: "#ffffff", fontWeight: 600, fontSize: "1rem"
                  }}>
                    {getInitials(activeGroup.name)}
                  </div>
                  <div>
                    <strong style={{ fontSize: "1.1rem", color: "var(--glass-text-primary)", fontWeight: 600, display: "flex", alignItems: "center", gap: "8px" }}>
                      {activeGroup.name}
                      {activeGroup.onlyAdminsCanMessage && <span style={{ fontSize: "0.75rem", background: "rgba(217, 119, 6, 0.12)", color: "#d97706", padding: "2px 8px", borderRadius: "6px", border: "1px solid rgba(217, 119, 6, 0.25)", fontWeight: 500 }}>Read Only</span>}
                    </strong>
                    <p className="muted" style={{ margin: 0, fontSize: "0.8rem", marginTop: "2px", fontVariantNumeric: "tabular-nums" }}>
                      {activeGroup.members?.length || 1} / {activeGroup.maxCapacity || 256} members
                    </p>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                  {user?.id === activeGroup.createdBy && (
                    <button onClick={() => setShowUpgradeModal(true)} className="action-button approve">
                      Upgrade capacity
                    </button>
                  )}
                  <div style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", padding: "6px 12px", borderRadius: "8px" }}>
                    <span className="muted" style={{ fontSize: "0.8rem", marginRight: "6px" }}>Invite code:</span>
                    <strong style={{ color: "var(--glass-text-primary)", fontVariantNumeric: "tabular-nums", fontSize: "0.85rem" }}>{activeGroup.inviteCode}</strong>
                  </div>
                  <button onClick={() => setShowSettingsModal(true)} className="action-button neutral" style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <PortalIcon name="settings" size={14} />
                    <span>Settings &amp; members</span>
                  </button>
                </div>
              </div>

              {/* Messages Area */}
              <div style={{ flex: 1, overflowY: "auto", overflowX: "hidden", padding: "24px", display: "flex", flexDirection: "column", gap: "16px" }}>
                {loadingMessages ? (
                  <p className="muted" style={{ textAlign: "center" }}>Loading messages...</p>
                ) : messages.length === 0 ? (
                  <div style={{ margin: "auto", textAlign: "center" }}>
                    <span style={{ display: "inline-flex", color: "var(--glass-text-muted)", marginBottom: "12px" }}>
                      <PortalIcon name="message" size={28} />
                    </span>
                    <p className="muted" style={{ margin: 0, fontSize: "0.95rem" }}>Start the conversation in {activeGroup.name}.</p>
                  </div>
                ) : (
                  messages.map(msg => {
                    const isMine = msg.sender?._id === user?.id;
                    const isAdmin = msg.sender?._id === activeGroup.createdBy;
                    return (
                      <div key={msg._id} style={{ alignSelf: isMine ? "flex-end" : "flex-start", maxWidth: "75%", display: "flex", flexDirection: "column" }}>
                        {!isMine && (
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginLeft: "4px", marginBottom: "4px" }}>
                            <span className="muted" style={{ fontSize: "0.78rem", fontWeight: 500, color: isAdmin ? "var(--glass-text-primary)" : "var(--glass-text-secondary)" }}>
                              {msg.sender?.fullName || "Anonymous"}
                            </span>
                            {isAdmin && <span style={{ fontSize: "0.7rem", background: "var(--glass-bg-subtle)", border: "1px solid var(--glass-border)", color: "var(--glass-text-secondary)", padding: "1px 6px", borderRadius: "4px" }}>Admin</span>}
                          </div>
                        )}
                        <div className="message-bubble" style={{
                          background: isMine ? "var(--color-primary)" : "var(--glass-bg-subtle)",
                          color: isMine ? "#ffffff" : "var(--glass-text-primary)",
                          padding: "12px 16px",
                          borderRadius: isMine ? "12px 12px 4px 12px" : "12px 12px 12px 4px",
                          border: isMine ? "none" : "1px solid var(--glass-border)",
                          position: "relative"
                        }}>
                          <p style={{ margin: 0, whiteSpace: "pre-wrap", wordBreak: "break-word", fontSize: "0.9375rem", lineHeight: 1.5 }}>{msg.text}</p>

                          {/* Reactions Display */}
                          {msg.reactions && msg.reactions.length > 0 && (
                            <div style={{ display: "flex", gap: "4px", flexWrap: "wrap", marginTop: "8px" }}>
                              {msg.reactions.map(r => (
                                <button
                                  key={r.emoji}
                                  onClick={() => handleReact(msg._id, r.emoji)}
                                  style={{
                                    background: r.users.includes(user?.id) ? (isMine ? "rgba(255,255,255,0.2)" : "var(--glass-bg-active)") : "rgba(0,0,0,0.12)",
                                    border: r.users.includes(user?.id) && !isMine ? "1px solid var(--glass-border-strong)" : "1px solid transparent",
                                    borderRadius: "6px", padding: "2px 8px",
                                    fontSize: "0.78rem", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px",
                                    color: isMine ? "#ffffff" : "var(--glass-text-primary)",
                                    fontVariantNumeric: "tabular-nums"
                                  }}
                                >
                                  <span>{r.emoji}</span>
                                  <span>{r.users.length}</span>
                                </button>
                              ))}
                            </div>
                          )}

                          {/* Quick React Bar (Hover) */}
                          <div className="quick-react" style={{
                            position: "absolute", bottom: "-36px", right: isMine ? "0" : "auto", left: isMine ? "auto" : "0",
                            background: "var(--glass-bg)", border: "1px solid var(--glass-border-strong)", borderRadius: "8px",
                            padding: "4px 8px", display: "flex", gap: "8px", opacity: 0, transition: "opacity 150ms cubic-bezier(0.22, 1, 0.36, 1)",
                            zIndex: 10, boxShadow: "var(--glass-shadow-md)"
                          }}>
                            {["👍", "❤️", "😂", "👏", "👀"].map(emoji => (
                              <span key={emoji} onClick={() => handleReact(msg._id, emoji)} style={{ cursor: "pointer", fontSize: "1rem" }}>{emoji}</span>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Chat Input */}
              {activeGroup.onlyAdminsCanMessage && activeGroup.createdBy !== user?.id ? (
                <div style={{ padding: "20px", background: "var(--glass-bg-subtle)", borderTop: "1px solid var(--glass-border)", textAlign: "center" }}>
                  <span style={{ display: "inline-flex", marginBottom: "6px", color: "var(--glass-text-muted)" }}>
                    <PortalIcon name="lock" size={18} />
                  </span>
                  <p className="muted" style={{ margin: 0 }}>Only the admin can send messages in this group.</p>
                </div>
              ) : (
                <div style={{ padding: "16px 24px", background: "var(--glass-bg-subtle)", borderTop: "1px solid var(--glass-border)" }}>
                  <form onSubmit={handleSendMessage} style={{ display: "flex", gap: "12px" }}>
                    <input
                      type="text"
                      value={messageText}
                      onChange={(e) => setMessageText(e.target.value)}
                      placeholder={`Message ${activeGroup.name}`}
                      style={{
                        flex: 1, padding: "10px 16px", borderRadius: "8px",
                        border: "1px solid var(--glass-border)",
                        background: "var(--glass-bg)",
                        color: "var(--glass-text-primary)", outline: "none", fontSize: "0.9375rem"
                      }}
                    />
                    <button
                      type="submit"
                      disabled={sending || !messageText.trim()}
                      className="auth-submit"
                      style={{
                        padding: "0 20px", width: "auto", marginTop: 0,
                        opacity: (!messageText.trim() || sending) ? 0.5 : 1
                      }}
                    >
                      Send
                    </button>
                  </form>
                </div>
              )}
            </>
          ) : (
            <div style={{ margin: "auto", textAlign: "center", padding: "32px" }}>
              <div style={{
                width: "64px", height: "64px", borderRadius: "14px", background: "var(--glass-bg-subtle)",
                display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px auto",
                border: "1px solid var(--glass-border)", color: "var(--glass-text-secondary)"
              }}>
                <PortalIcon name="message" size={28} />
              </div>
              <h2 style={{ color: "var(--glass-text-primary)", marginBottom: "8px" }}>Campus Communities</h2>
              <p className="muted" style={{ maxWidth: "360px", margin: "0 auto", lineHeight: 1.5 }}>Select a group from the sidebar to start chatting, or create a new one to invite classmates.</p>
            </div>
          )}
        </div>
      </div>

      {/* CREATE MODAL */}
      {showCreateModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}>
          <div style={{ width: "100%", maxWidth: "440px", background: "var(--glass-bg)", border: "1px solid var(--glass-border)", boxShadow: "var(--glass-shadow-lg)", padding: "24px", borderRadius: "14px" }}>
            <h2 style={{ marginTop: 0, fontSize: "1.25rem", color: "var(--glass-text-primary)" }}>Create a New Group</h2>
            <p className="muted" style={{ marginBottom: "20px" }}>Start a study group, club, or batch chat.</p>
            <form onSubmit={handleCreateGroup} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div>
                <label style={{ display: "block", marginBottom: "6px", fontSize: "0.85rem", color: "var(--glass-text-secondary)" }}>Group Name *</label>
                <input required type="text" value={newGroupName} onChange={e=>setNewGroupName(e.target.value)} placeholder="e.g. CS Study Group" className="auth-input" style={{ width: "100%" }} />
              </div>
              <div>
                <label style={{ display: "block", marginBottom: "6px", fontSize: "0.85rem", color: "var(--glass-text-secondary)" }}>Description (optional)</label>
                <input type="text" value={newGroupDesc} onChange={e=>setNewGroupDesc(e.target.value)} placeholder="What is this group about" className="auth-input" style={{ width: "100%" }} />
              </div>
              <div style={{ display: "flex", gap: "12px", marginTop: "8px" }}>
                <button type="button" onClick={() => setShowCreateModal(false)} className="action-button neutral" style={{ flex: 1 }}>Cancel</button>
                <button type="submit" className="action-button approve" style={{ flex: 1 }}>Create Group</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* JOIN MODAL */}
      {showJoinModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}>
          <div style={{ width: "100%", maxWidth: "440px", background: "var(--glass-bg)", border: "1px solid var(--glass-border)", boxShadow: "var(--glass-shadow-lg)", padding: "24px", borderRadius: "14px" }}>
            <h2 style={{ marginTop: 0, fontSize: "1.25rem", color: "var(--glass-text-primary)" }}>Join via Invite Code</h2>
            <p className="muted" style={{ marginBottom: "20px" }}>Paste the 8-character code shared by the group admin.</p>
            <form onSubmit={handleJoinGroup} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div>
                <label style={{ display: "block", marginBottom: "6px", fontSize: "0.85rem", color: "var(--glass-text-secondary)" }}>Invite Code *</label>
                <input required type="text" value={joinCode} onChange={e=>setJoinCode(e.target.value.toUpperCase())} placeholder="e.g. A1B2C3D4" className="auth-input" style={{ width: "100%", textTransform: "uppercase", letterSpacing: "2px", textAlign: "center", fontWeight: 600, fontVariantNumeric: "tabular-nums" }} maxLength={8} />
              </div>
              <div style={{ display: "flex", gap: "12px", marginTop: "8px" }}>
                <button type="button" onClick={() => setShowJoinModal(false)} className="action-button neutral" style={{ flex: 1 }}>Cancel</button>
                <button type="submit" className="action-button approve" style={{ flex: 1 }}>Join Group</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UPGRADE MODAL */}
      {showUpgradeModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}>
          <div style={{ width: "100%", maxWidth: "440px", background: "var(--glass-bg)", border: "1px solid var(--glass-border)", boxShadow: "var(--glass-shadow-lg)", padding: "24px", borderRadius: "14px" }}>
            <h2 style={{ marginTop: 0, fontSize: "1.25rem", color: "var(--glass-text-primary)" }}>Upgrade Group Capacity</h2>
            <p className="muted" style={{ marginBottom: "20px" }}>Expand your group's maximum size. Extra slots cost ₹25 per 100 members.</p>
            <form onSubmit={handleUpgradeCheckout} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div>
                <label style={{ display: "block", marginBottom: "6px", fontSize: "0.85rem", color: "var(--glass-text-secondary)" }}>Extra Member Slots</label>
                <select
                  className="auth-input"
                  style={{ width: "100%" }}
                  value={upgradeSlots}
                  onChange={e => setUpgradeSlots(Number(e.target.value))}
                >
                  <option value={100}>+100 Slots (₹25)</option>
                  <option value={200}>+200 Slots (₹50)</option>
                  <option value={500}>+500 Slots (₹125)</option>
                  <option value={1000}>+1000 Slots (₹250)</option>
                </select>
              </div>
              <div style={{ display: "flex", gap: "12px", marginTop: "8px" }}>
                <button type="button" onClick={() => setShowUpgradeModal(false)} className="action-button neutral" style={{ flex: 1 }}>Cancel</button>
                <button type="submit" className="action-button approve" style={{ flex: 1 }}>Pay ₹{ (upgradeSlots / 100) * 25 }</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SETTINGS MODAL */}
      {showSettingsModal && activeGroup && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}>
          <div style={{ width: "100%", maxWidth: "500px", background: "var(--glass-bg)", border: "1px solid var(--glass-border)", boxShadow: "var(--glass-shadow-lg)", padding: "24px", borderRadius: "16px", maxHeight: "85vh", display: "flex", flexDirection: "column" }}>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "20px" }}>
              <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                <div style={{
                  width: "52px", height: "52px", borderRadius: "12px",
                  background: getAvatarColor(activeGroup.name), display: "flex", alignItems: "center", justifyContent: "center",
                  color: "#ffffff", fontWeight: 600, fontSize: "1.25rem"
                }}>
                  {getInitials(activeGroup.name)}
                </div>
                <div>
                  <h2 style={{ margin: 0, fontSize: "1.25rem", color: "var(--glass-text-primary)" }}>Group Settings</h2>
                  <p className="muted" style={{ margin: "2px 0 0" }}>{activeGroup.name}</p>
                </div>
              </div>
              <button onClick={() => setShowSettingsModal(false)} aria-label="Close" style={{ background: "transparent", border: "none", color: "var(--glass-text-muted)", cursor: "pointer", padding: "6px", display: "inline-flex" }}>
                <PortalIcon name="x" size={18} />
              </button>
            </div>

            <div style={{ overflowY: "auto", paddingRight: "4px", display: "flex", flexDirection: "column", gap: "16px" }}>

              {user?.id === activeGroup.createdBy && (
                <div className="surface-inset-box" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: "1rem", color: "var(--glass-text-primary)" }}>Restrict Messaging</h3>
                    <p className="muted" style={{ margin: "4px 0 0", fontSize: "0.85rem" }}>Only the admin can send messages.</p>
                  </div>
                  <label style={{ position: "relative", display: "inline-block", width: "48px", height: "26px" }}>
                    <input type="checkbox" checked={activeGroup.onlyAdminsCanMessage || false} onChange={handleToggleRestriction} style={{ opacity: 0, width: 0, height: 0 }} />
                    <span style={{ position: "absolute", cursor: "pointer", inset: 0, backgroundColor: activeGroup.onlyAdminsCanMessage ? "var(--color-primary)" : "var(--glass-border-strong)", transition: "background-color 150ms cubic-bezier(0.22, 1, 0.36, 1)", borderRadius: "9999px" }}>
                      <span style={{ position: "absolute", height: "20px", width: "20px", left: activeGroup.onlyAdminsCanMessage ? "24px" : "3px", bottom: "3px", backgroundColor: "#ffffff", transition: "left 150ms cubic-bezier(0.22, 1, 0.36, 1)", borderRadius: "50%" }}></span>
                    </span>
                  </label>
                </div>
              )}

              <div className="surface-inset-box">
                <h3 style={{ marginTop: 0, fontSize: "1rem", color: "var(--glass-text-primary)", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span>Members</span>
                  <span style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--glass-text-secondary)", padding: "2px 8px", borderRadius: "6px", fontSize: "0.78rem", fontVariantNumeric: "tabular-nums" }}>{groupMembers.length}</span>
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "12px", maxHeight: "250px", overflowY: "auto" }}>
                  {groupMembers.map(m => (
                    <div key={m._id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 12px", background: "var(--glass-bg)", border: "1px solid var(--glass-border)", borderRadius: "8px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                        <div style={{ width: "36px", height: "36px", borderRadius: "8px", background: getAvatarColor(m.fullName), display: "flex", alignItems: "center", justifyContent: "center", color: "#ffffff", fontWeight: 600, fontSize: "0.85rem" }}>
                          {getInitials(m.fullName)}
                        </div>
                        <div>
                          <span style={{ display: "block", fontSize: "0.9rem", color: "var(--glass-text-primary)", fontWeight: 500 }}>
                            {m.fullName} {m._id === user?.id && <span className="muted">(You)</span>}
                          </span>
                          <span className="muted" style={{ fontSize: "0.8rem" }}>{m.email}</span>
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        {m._id === activeGroup.createdBy && (
                          <span style={{ fontSize: "0.75rem", background: "var(--glass-bg-subtle)", border: "1px solid var(--glass-border)", color: "var(--glass-text-secondary)", padding: "2px 8px", borderRadius: "6px", fontWeight: 500 }}>
                            Admin
                          </span>
                        )}
                        {user?.id === activeGroup.createdBy && m._id !== user?.id && (
                          <button onClick={() => handleTransferAdmin(m._id, m.fullName)} className="action-button neutral" style={{ padding: "4px 10px", fontSize: "0.78rem" }}>
                            Make Admin
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div style={{ display: "flex", gap: "12px", marginTop: "20px", paddingTop: "16px", borderTop: "1px solid var(--glass-border)" }}>
              {user?.id === activeGroup.createdBy ? (
                <button onClick={handleDeleteGroup} className="action-button reject" style={{ flex: 1 }}>
                  Delete Group
                </button>
              ) : (
                <button onClick={handleLeaveGroup} className="action-button reject" style={{ flex: 1 }}>
                  Leave Group
                </button>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
