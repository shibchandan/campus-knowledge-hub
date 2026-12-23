import { useEffect, useMemo, useState } from "react";
import { SectionCard } from "../components/SectionCard";
import { PortalIcon } from "../components/PortalIcons";
import { useAuth } from "../auth/AuthContext";
import { apiClient } from "../lib/apiClient";
import { requestDeletePassword } from "../lib/deleteWithPassword";
import { openRazorpayCheckout } from "../lib/paymentClient";
import { useToast } from "../ui/ToastContext";

const initialForm = {
  title: "",
  description: "",
  price: "0",
  isPublished: true,
  downloadUrl: "",
  thumbnailUrl: "",
  previewVideoUrl: "",
  resourceType: "course"
};

function courseTagFromPrice(price) {
  return Number(price) > 0 ? "paid-course" : "free-course";
}

function calculateCheckoutPreview(basePrice) {
  const base = Number(basePrice || 0);
  if (!Number.isFinite(base) || base <= 0) {
    return { base: 0, platformFee: 0, gst: 0, total: 0 };
  }

  const platformFee = Number((base * 0.05).toFixed(2));
  const gst = Number(((base + platformFee) * 0.18).toFixed(2));
  const total = Number((base + platformFee + gst).toFixed(2));

  return { base, platformFee, gst, total };
}

function getListingLabel(item) {
  if (item.resourceType === "subscription") {
    return "Monthly Basic Subscription";
  }

  return "Course";
}

export function MarketplacePage() {
  const { user } = useAuth();
  const { showSuccess, showError } = useToast();
  const [items, setItems] = useState([]);
  const [myItems, setMyItems] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [courseTagFilter, setCourseTagFilter] = useState("all");
  const [form, setForm] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [busyId, setBusyId] = useState("");

  const visibleItems = useMemo(() => {
    return items.filter((item) => {
      if (courseTagFilter !== "all" && item.courseTag !== courseTagFilter) {
        return false;
      }
      if (!search.trim()) {
        return true;
      }
      const query = search.trim().toLowerCase();
      return (
        item.title.toLowerCase().includes(query) ||
        String(item.description || "")
          .toLowerCase()
          .includes(query)
      );
    });
  }, [courseTagFilter, items, search]);

  async function loadMarketplace() {
    setLoading(true);
    setError("");
    try {
      const requests = [apiClient.get("/marketplace")];
      if (user) {
        requests.push(
          apiClient.get("/marketplace/mine"),
          apiClient.get("/marketplace/purchases/me")
        );
      }
      const [listResponse, mineResponse, purchasesResponse] = await Promise.all(requests);
      setItems(listResponse.data.data?.items || []);
      setMyItems(mineResponse?.data?.data || []);
      setPurchases(purchasesResponse?.data?.data || []);
      setError("");
    } catch (requestError) {
      const msg =
        requestError.response?.data?.message ||
        (requestError.message === "Network Error"
          ? "Network Error: Cannot connect to the server. Please verify the server is running."
          : requestError.message) ||
        "Failed to load marketplace.";

      if (items.length > 0) {
        showError(msg);
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMarketplace();
  }, []);

  function startEdit(item) {
    setEditingId(item._id);
    setForm({
      title: item.title || "",
      description: item.description || "",
      price: String(item.price ?? 0),
      isPublished: Boolean(item.isPublished),
      downloadUrl: item.downloadUrl || "",
      thumbnailUrl: item.thumbnailUrl || "",
      previewVideoUrl: item.previewVideoUrl || "",
      resourceType: item.resourceType || "course"
    });
    // Scroll to the form at the top of the page so user sees it immediately
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetForm() {
    setEditingId("");
    setForm(initialForm);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);

    try {
      const payload = {
        title: form.title,
        description: form.description,
        price: Number(form.price || 0),
        isPublished: form.isPublished,
        downloadUrl: form.downloadUrl,
        thumbnailUrl: form.thumbnailUrl,
        previewVideoUrl: form.previewVideoUrl,
        resourceType: form.resourceType
      };

      if (editingId) {
        await apiClient.patch(`/marketplace/${editingId}`, payload);
        showSuccess("Course updated successfully.");
      } else {
        await apiClient.post("/marketplace", payload);
        showSuccess("Course listed successfully.");
      }

      resetForm();
      await loadMarketplace();
    } catch (requestError) {
      showError(requestError.response?.data?.message || "Failed to save marketplace course.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleArchive(itemId) {
    const currentPassword = requestDeletePassword("this marketplace course");
    if (!currentPassword) {
      return;
    }
    setBusyId(itemId);
    try {
      await apiClient.delete(`/marketplace/${itemId}`, {
        data: { currentPassword }
      });
      showSuccess("Course archived.");
      if (editingId === itemId) {
        resetForm();
      }
      await loadMarketplace();
    } catch (requestError) {
      showError(requestError.response?.data?.message || "Failed to archive course.");
    } finally {
      setBusyId("");
    }
  }

  async function handlePurchase(itemId) {
    if (!user) {
      showError("Please log in or create an account to purchase or enroll in courses.");
      return;
    }
    setBusyId(itemId);
    try {
      const response = await apiClient.post(`/marketplace/${itemId}/purchase`);
      if (response.data.paymentRequired && response.data.data?.checkout) {
        await openRazorpayCheckout({
          checkout: response.data.data.checkout,
          onSuccess: async (paymentResponse) => {
            const verifyResponse = await apiClient.post(`/marketplace/${itemId}/verify-payment`, {
              paymentOrderId: response.data.data.paymentOrderId,
              razorpayOrderId: paymentResponse.razorpay_order_id,
              razorpayPaymentId: paymentResponse.razorpay_payment_id,
              razorpaySignature: paymentResponse.razorpay_signature
            });
            showSuccess(verifyResponse.data.message || "Payment completed successfully.");
            await loadMarketplace();
          },
          onDismiss: () => {
            showSuccess("Payment window closed. You can try again anytime.");
          }
        });
      } else {
        showSuccess(response.data.message || "Course access granted.");
        await loadMarketplace();
      }
    } catch (requestError) {
      showError(requestError.response?.data?.message || "Unable to complete purchase.");
    } finally {
      setBusyId("");
    }
  }

  const nowMs = Date.now();
  const purchaseItemIds = new Set(
    purchases
      .filter((purchase) => {
        if (purchase.purchaseType !== "monthly-subscription") {
          return true;
        }

        return purchase.accessExpiresAt
          ? new Date(purchase.accessExpiresAt).getTime() > nowMs
          : false;
      })
      .map((purchase) => purchase.item?._id)
      .filter(Boolean)
  );
  const checkoutPreview = calculateCheckoutPreview(form.price);

  if (loading) {
    return (
      <div className="page-stack">
        <SectionCard title="Marketplace" description="Loading course marketplace...">
          <p className="muted">Loading marketplace...</p>
        </SectionCard>
      </div>
    );
  }

  if (error && !items.length) {
    return (
      <div className="page-stack">
        <SectionCard
          title="Marketplace Error"
          description="We encountered an issue while loading the marketplace data."
        >
          <div className="error-state" style={{ padding: "1rem 0" }}>
            <p className="auth-error" style={{ marginBottom: "1rem" }}>{error}</p>
            <button className="auth-submit" onClick={loadMarketplace} type="button">
              Retry Loading
            </button>
          </div>
        </SectionCard>
      </div>
    );
  }

  return (
    <div className="page-stack">
      {user ? (
        <SectionCard
        title="Academic Course Marketplace"
        description="Students, representatives, and admins can list courses for free or paid access."
      >
        {editingId ? (
          <p style={{ color: "var(--accent-primary)", fontWeight: 500, marginBottom: "12px", display: "flex", alignItems: "center", gap: "8px" }}>
            <PortalIcon name="edit" size={15} />
            <span>Editing course — make your changes below and click Update Course.</span>
          </p>
        ) : null}
        <form className="panel-form" onSubmit={handleSubmit}>
          <label className="auth-field">
            <span>Course Title</span>
            <input
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              required
              type="text"
              value={form.title}
            />
          </label>
          <label className="auth-field">
            <span>Listing Type</span>
            <select
              className="college-search"
              onChange={(event) =>
                setForm((current) => ({ ...current, resourceType: event.target.value }))
              }
              value={form.resourceType}
            >
              <option value="course">Course</option>
              <option value="subscription">Monthly Basic Subscription</option>
            </select>
          </label>
          <label className="auth-field">
            <span>Description</span>
            <textarea
              className="panel-textarea"
              onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
              rows={3}
              value={form.description}
            />
          </label>
          <label className="auth-field">
            <span>
              {form.resourceType === "subscription"
                ? "Monthly Subscription Price"
                : "Base Price (0 = Free Course)"}
            </span>
            <input
              min={0}
              onChange={(event) => setForm((current) => ({ ...current, price: event.target.value }))}
              step="0.01"
              type="number"
              value={form.price}
            />
          </label>
          <label className="auth-field">
            <span>Publish Now</span>
            <select
              className="college-search"
              onChange={(event) =>
                setForm((current) => ({ ...current, isPublished: event.target.value === "true" }))
              }
              value={String(form.isPublished)}
            >
              <option value="true">Yes</option>
              <option value="false">No (Draft)</option>
            </select>
          </label>
          <label className="auth-field">
            <span>Course Content URL (optional)</span>
            <input
              onChange={(event) =>
                setForm((current) => ({ ...current, downloadUrl: event.target.value }))
              }
              placeholder="https://..."
              type="url"
              value={form.downloadUrl}
            />
          </label>
          <label className="auth-field">
            <span>Thumbnail Image URL (optional)</span>
            <input
              onChange={(event) =>
                setForm((current) => ({ ...current, thumbnailUrl: event.target.value }))
              }
              placeholder="https://..."
              type="url"
              value={form.thumbnailUrl}
            />
          </label>
          <label className="auth-field">
            <span>Preview Video URL (optional)</span>
            <input
              onChange={(event) =>
                setForm((current) => ({ ...current, previewVideoUrl: event.target.value }))
              }
              placeholder="https://..."
              type="url"
              value={form.previewVideoUrl}
            />
          </label>
          <div className="panel-actions">
            <button className="auth-submit" disabled={submitting} type="submit">
              {submitting ? "Saving..." : editingId ? "Update Course" : "List Course"}
            </button>
            {editingId ? (
              <button className="action-button neutral" onClick={resetForm} type="button">
                Cancel Edit
              </button>
            ) : null}
          </div>
          <p className="muted">
            Current tag: {form.resourceType === "subscription" ? "monthly-basic-subscription" : courseTagFromPrice(form.price)}
          </p>
          {form.resourceType === "subscription" ? (
            <p className="muted">
              Buyers will receive a 30-day basic subscription after payment. Protected resources that allow
              basic subscription access will be unlocked during the active period.
            </p>
          ) : Number(form.price || 0) > 0 ? (
            <p className="muted">
              Checkout Preview | Base: INR {checkoutPreview.base} | Platform Fee: INR {checkoutPreview.platformFee} |
              GST: INR {checkoutPreview.gst} | Total Buyer Pays: INR {checkoutPreview.total}
            </p>
          ) : (
            <p className="muted">This will be listed as a free course.</p>
          )}
        </form>
      </SectionCard>
      ) : null}

      <SectionCard
        title="Browse Courses"
        description="Buy paid courses or enroll in free courses from the community."
      >
        <div className="toolbar-grid">
          <input
            className="college-search"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search courses..."
            type="text"
            value={search}
          />
          <select
            className="college-search"
            onChange={(event) => setCourseTagFilter(event.target.value)}
            value={courseTagFilter}
          >
            <option value="all">All courses</option>
            <option value="free-course">Free courses</option>
            <option value="paid-course">Paid courses</option>
          </select>
        </div>

        {loading ? <p className="muted">Loading marketplace...</p> : null}
        {!loading && !visibleItems.length ? <p className="muted">No courses available.</p> : null}
        <div className="marketplace-grid">
          {visibleItems.map((item) => {
            const isMine = String(item.seller?._id) === String(user?.id);
            const alreadyBought = purchaseItemIds.has(item._id);

            return (
              <article className="marketplace-card-enhanced" key={item._id}>
                <div className="marketplace-card-body">
                  <div className="marketplace-card-top-row">
                    <span className="marketplace-card-icon">
                      <PortalIcon name="shopping-bag" size={16} />
                    </span>
                    <span className="marketplace-type-tag">
                      {getListingLabel(item)}
                    </span>
                    <span className="marketplace-price-tag" style={{ fontVariantNumeric: "tabular-nums" }}>
                      {item.price > 0 ? `${item.currency} ${item.price}` : "Free"}
                    </span>
                  </div>
                  <h3 className="marketplace-card-title">{item.title}</h3>
                  <p className="muted marketplace-card-desc">{item.description || "No description provided."}</p>

                  <div className="marketplace-card-details">
                    <span className="marketplace-detail-item" style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                      <PortalIcon name="tag" size={13} />
                      <span>{item.courseTag}</span>
                    </span>
                    <span className="marketplace-detail-item" style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                      <PortalIcon name="user" size={13} />
                      <span>{item.seller?.fullName || "Unknown"}</span>
                    </span>
                    {item.resourceType === "subscription" ? (
                      <span className="marketplace-detail-item" style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontVariantNumeric: "tabular-nums" }}>
                        <PortalIcon name="clock" size={13} />
                        <span>{item.subscriptionDurationDays || 30} days</span>
                      </span>
                    ) : null}
                  </div>
                  {item.price > 0 ? (
                    <p className="muted" style={{ fontSize: "0.75rem", marginTop: "8px", marginBottom: 0 }}>
                      {item.basePrice > 0
                        ? `Base ${item.currency} ${item.basePrice} + ${item.platformFeePercent ?? 5}% platform fee + ${item.gstPercent ?? 18}% GST. `
                        : "Includes platform fee & 18% GST. "}
                      Non-refundable one-time Razorpay payment.
                    </p>
                  ) : null}
                </div>
                
                <div className="marketplace-card-footer">
                  {!isMine ? (
                    <button
                      className="open-college-button"
                      disabled={busyId === item._id || alreadyBought}
                      onClick={() => handlePurchase(item._id)}
                      type="button"
                    >
                      {alreadyBought
                        ? item.resourceType === "subscription"
                          ? "Subscription Active"
                          : "Already Enrolled"
                        : item.resourceType === "subscription"
                          ? "Start Subscription"
                          : item.price > 0
                            ? "Buy Course"
                            : "Enroll Free"}
                    </button>
                  ) : null}
                  {isMine ? (
                    <button
                      className="action-button approve"
                      onClick={() => startEdit(item)}
                      type="button"
                    >
                      Edit
                    </button>
                  ) : null}
                  {isMine || user?.role === "admin" ? (
                    <button
                      className="action-button reject"
                      disabled={busyId === item._id}
                      onClick={() => handleArchive(item._id)}
                      type="button"
                    >
                      Archive
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      </SectionCard>

      {user ? (
        <SectionCard title="My Purchases" description="Your free enrollments and paid course purchases.">
        {!purchases.length ? <p className="muted">No purchases yet.</p> : null}
        <div className="marketplace-grid">
          {purchases.map((purchase) => (
            <article className="marketplace-card-enhanced" key={purchase._id}>
              <div className="marketplace-card-body">
                <div className="marketplace-card-top-row">
                  <span className="marketplace-card-icon">
                    <PortalIcon name="shopping-bag" size={16} />
                  </span>
                  <span className="marketplace-type-tag">
                    {purchase.purchaseType}
                  </span>
                  <span className="marketplace-price-tag" style={{ fontVariantNumeric: "tabular-nums" }}>
                    {purchase.amount > 0 ? `${purchase.currency} ${purchase.amount}` : "Free"}
                  </span>
                </div>
                <h3 className="marketplace-card-title">{purchase.item?.title || "Course"}</h3>

                <div className="marketplace-card-details">
                  {purchase.purchaseType === "monthly-subscription" ? (
                    <span className="marketplace-detail-item" style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontVariantNumeric: "tabular-nums" }}>
                      <PortalIcon name="clock" size={13} />
                      <span>Active until: {purchase.accessExpiresAt ? new Date(purchase.accessExpiresAt).toLocaleDateString() : "N/A"}</span>
                    </span>
                  ) : null}
                  <span className="marketplace-detail-item" style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <PortalIcon name="user" size={13} />
                    <span>{purchase.seller?.fullName || "Unknown"}</span>
                  </span>
                  <span className="marketplace-detail-item" style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontVariantNumeric: "tabular-nums" }}>
                    <PortalIcon name="calendar" size={13} />
                    <span>{new Date(purchase.createdAt).toLocaleDateString()}</span>
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </SectionCard>
      ) : null}

      {user ? (
        <SectionCard title="My Listed Courses" description="Courses you are currently selling or sharing.">
        {!myItems.length ? <p className="muted">No listed courses yet.</p> : null}
        <div className="marketplace-grid">
          {myItems.map((item) => (
            <article className="marketplace-card-enhanced" key={item._id}>
              <div className="marketplace-card-body">
                <div className="marketplace-card-top-row">
                  <span className="marketplace-card-icon">
                    <PortalIcon name="books" size={16} />
                  </span>
                  <span className="marketplace-type-tag">
                    {getListingLabel(item)}
                  </span>
                  <span className="marketplace-price-tag" style={!item.isPublished ? { background: "var(--btn-danger-bg)", color: "var(--btn-danger-text)" } : undefined}>
                    {item.isPublished ? "Published" : "Draft"}
                  </span>
                </div>
                <h3 className="marketplace-card-title">{item.title}</h3>

                <div className="marketplace-card-details">
                  <span className="marketplace-detail-item" style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <PortalIcon name="tag" size={13} />
                    <span>{item.courseTag}</span>
                  </span>
                  <span className="marketplace-detail-item" style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontVariantNumeric: "tabular-nums" }}>
                    <PortalIcon name="database" size={13} />
                    <span>{item.currency} {item.price}</span>
                  </span>
                  {item.resourceType === "subscription" ? (
                    <span className="marketplace-detail-item" style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontVariantNumeric: "tabular-nums" }}>
                      <PortalIcon name="clock" size={13} />
                      <span>{item.subscriptionDurationDays || 30} days</span>
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="marketplace-card-footer">
                <button
                  className="action-button approve"
                  onClick={() => startEdit(item)}
                  type="button"
                >
                  Edit
                </button>
                <button
                  className="action-button reject"
                  disabled={busyId === item._id}
                  onClick={() => handleArchive(item._id)}
                  type="button"
                >
                  Archive
                </button>
              </div>
            </article>
          ))}
        </div>
      </SectionCard>
      ) : null}
    </div>
  );
}
