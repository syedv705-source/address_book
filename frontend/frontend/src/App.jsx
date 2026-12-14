import { useEffect, useState, useMemo } from "react";
import {
  Users,
  Search,
  Plus,
  Star,
  Phone,
  Mail,
  Building2,
  Tag,
  Clock,
  Sparkles,
  Trash2,
  Edit3,
  X,
  MessageSquare,
  Layers,
  Database,
  CheckCircle2,
  AlertCircle
} from "lucide-react";
import "./App.css";

const API = "http://localhost:5000/api";

export default function App() {
  // State for data
  const [contacts, setContacts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [groups, setGroups] = useState([]);
  const [dbStatus, setDbStatus] = useState("Connected");

  // State for filters & search
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedGroup, setSelectedGroup] = useState("");
  const [selectedPriority, setSelectedPriority] = useState("");
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  // Modals state
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [isTimelineModalOpen, setIsTimelineModalOpen] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);

  // Active contact for timeline or edit
  const [activeContact, setActiveContact] = useState(null);
  const [timelineActivities, setTimelineActivities] = useState([]);
  const [newActivity, setNewActivity] = useState({
    activity_type: "NOTE",
    subject: "",
    description: ""
  });

  // AI & Duplicates state
  const [aiReport, setAiReport] = useState(null);
  const [duplicateList, setDuplicateList] = useState([]);
  const [aiLoading, setAiLoading] = useState(false);

  // Contact Form State
  const initialForm = {
    id: null,
    first_name: "",
    last_name: "",
    job_title: "",
    organization_name: "",
    priority: "MEDIUM",
    email: "",
    phone: "",
    is_whatsapp: false,
    notes: "",
    category_ids: []
  };
  const [contactForm, setContactForm] = useState(initialForm);

  // New Category & Group Form
  const [newCatName, setNewCatName] = useState("");
  const [newCatColor, setNewCatColor] = useState("#2563EB");
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupType, setNewGroupType] = useState("MANUAL");

  // Notifications
  const [notification, setNotification] = useState({ message: "", type: "" });

  function showToast(message, type = "success") {
    setNotification({ message, type });
    setTimeout(() => setNotification({ message: "", type: "" }), 3500);
  }

  // Fetch all initial data
  async function loadData() {
    try {
      // Build contacts query params
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.append("search", searchQuery.trim());
      if (selectedCategory) params.append("category_id", selectedCategory);
      if (selectedGroup) params.append("group_id", selectedGroup);
      if (selectedPriority) params.append("priority", selectedPriority);
      if (onlyFavorites) params.append("is_favorite", "true");

      const [contactsRes, categoriesRes, groupsRes, healthRes] = await Promise.all([
        fetch(`${API}/contacts?${params.toString()}`).then(r => r.json()),
        fetch(`${API}/categories`).then(r => r.json()),
        fetch(`${API}/groups`).then(r => r.json()),
        fetch(`${API}/health`).then(r => r.json()).catch(() => ({ database: "Offline" }))
      ]);

      setContacts(contactsRes.contacts || []);
      setCategories(Array.isArray(categoriesRes) ? categoriesRes : []);
      setGroups(Array.isArray(groupsRes) ? groupsRes : []);
      if (healthRes.database) setDbStatus(healthRes.database);
    } catch (err) {
      console.error("Load error:", err);
      showToast("Error loading data: " + err.message, "error");
    }
  }

  useEffect(() => {
    loadData();
  }, [searchQuery, selectedCategory, selectedGroup, selectedPriority, onlyFavorites]);

  // Open Add Contact Modal
  function handleOpenAdd() {
    setContactForm(initialForm);
    setIsContactModalOpen(true);
  }

  // Open Edit Contact Modal
  async function handleOpenEdit(contact) {
    try {
      const res = await fetch(`${API}/contacts/${contact.id}`).then(r => r.json());
      setContactForm({
        id: res.id,
        first_name: res.first_name || "",
        last_name: res.last_name || "",
        job_title: res.job_title || "",
        organization_name: res.organization_name || "",
        priority: res.priority || "MEDIUM",
        email: res.emails?.[0]?.email || contact.primary_email || "",
        phone: res.phones?.[0]?.phone_number || contact.primary_phone || "",
        is_whatsapp: Boolean(res.phones?.[0]?.is_whatsapp),
        notes: res.notes || "",
        category_ids: (res.categories || []).map(c => c.id)
      });
      setIsContactModalOpen(true);
    } catch (e) {
      showToast("Could not load contact details: " + e.message, "error");
    }
  }

  // Save Contact (Create or Update)
  async function handleSaveContact(e) {
    e.preventDefault();
    if (!contactForm.first_name.trim() || !contactForm.last_name.trim()) {
      showToast("First and last names are required.", "error");
      return;
    }

    try {
      const url = contactForm.id ? `${API}/contacts/${contactForm.id}` : `${API}/contacts`;
      const method = contactForm.id ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(contactForm)
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");

      showToast(contactForm.id ? "Contact updated successfully!" : "Contact created successfully!");
      setIsContactModalOpen(false);
      loadData();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  // Toggle Favorite
  async function handleToggleFavorite(id, e) {
    e.stopPropagation();
    try {
      const res = await fetch(`${API}/contacts/${id}/favorite`, { method: "PATCH" });
      if (!res.ok) throw new Error("Could not update favorite");
      setContacts(prev =>
        prev.map(c => (c.id === id ? { ...c, is_favorite: !c.is_favorite } : c))
      );
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  // Soft Delete Contact
  async function handleDeleteContact(id) {
    if (!window.confirm("Move this contact to deleted records?")) return;
    try {
      const res = await fetch(`${API}/contacts/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      showToast("Contact moved to deleted records.");
      loadData();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  // Open Timeline
  async function handleOpenTimeline(contact) {
    setActiveContact(contact);
    setIsTimelineModalOpen(true);
    try {
      const res = await fetch(`${API}/contacts/${contact.id}/activities`).then(r => r.json());
      setTimelineActivities(Array.isArray(res) ? res : []);
    } catch (e) {
      showToast("Could not load timeline activities.", "error");
    }
  }

  // Add Activity to Timeline
  async function handleAddActivity(e) {
    e.preventDefault();
    if (!activeContact) return;
    try {
      const res = await fetch(`${API}/contacts/${activeContact.id}/activities`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newActivity)
      });
      if (!res.ok) throw new Error("Could not log activity");

      showToast("Activity logged!");
      setNewActivity({ activity_type: "NOTE", subject: "", description: "" });
      const updated = await fetch(`${API}/contacts/${activeContact.id}/activities`).then(r => r.json());
      setTimelineActivities(Array.isArray(updated) ? updated : []);
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  // Open AI & Duplicate Audit
  async function handleOpenAiAudit() {
    setIsAiModalOpen(true);
    setAiLoading(true);
    try {
      const [reportRes, dupRes] = await Promise.all([
        fetch(`${API}/agent/run`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ request: "Full database audit for contact data quality and duplicates" })
        }).then(r => r.json()),
        fetch(`${API}/duplicates`).then(r => r.json())
      ]);

      setAiReport(reportRes.report);
      setDuplicateList(Array.isArray(dupRes) ? dupRes : []);
    } catch (e) {
      showToast("AI Audit failed: " + e.message, "error");
    } finally {
      setAiLoading(false);
    }
  }

  // Merge Duplicates
  async function handleMerge(primaryId, secondaryId) {
    if (!window.confirm(`Merge contact #${secondaryId} into #${primaryId}?`)) return;
    try {
      const res = await fetch(`${API}/contacts/merge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          primary_id: primaryId,
          secondary_id: secondaryId,
          merge_reason: "AI duplicate resolution"
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Merge failed");
      showToast(data.message);
      handleOpenAiAudit();
      loadData();
    } catch (e) {
      showToast(e.message, "error");
    }
  }

  // Create Category
  async function handleCreateCategory(e) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      const res = await fetch(`${API}/categories`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newCatName.trim(), color_hex: newCatColor })
      });
      if (!res.ok) throw new Error("Category creation failed");
      showToast("Category created!");
      setNewCatName("");
      loadData();
    } catch (e) {
      showToast(e.message, "error");
    }
  }

  // Create Group
  async function handleCreateGroup(e) {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    try {
      const res = await fetch(`${API}/groups`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ group_name: newGroupName.trim(), group_type: newGroupType })
      });
      if (!res.ok) throw new Error("Group creation failed");
      showToast("Group created!");
      setNewGroupName("");
      loadData();
    } catch (e) {
      showToast(e.message, "error");
    }
  }

  return (
    <div className="app-wrapper">
      {/* Toast Notification */}
      {notification.message && (
        <div
          style={{
            position: "fixed",
            bottom: "24px",
            right: "24px",
            backgroundColor: notification.type === "error" ? "#ef4444" : "#10b981",
            color: "#fff",
            padding: "12px 20px",
            borderRadius: "8px",
            boxShadow: "0 10px 25px rgba(0,0,0,0.5)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            gap: "8px",
            fontWeight: 500,
            fontSize: "14px"
          }}
        >
          {notification.type === "error" ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
          {notification.message}
        </div>
      )}

      {/* Header */}
      <header className="app-header">
        <div className="brand-title">
          <div className="brand-icon">
            <Users size={28} />
          </div>
          <div>
            <h1>Address Book System</h1>
            <p className="brand-subtitle">
              Enterprise Contact Directory • React + Node.js + MySQL
            </p>
          </div>
          <span className="db-badge">
            <Database size={14} /> DB: {dbStatus}
          </span>
        </div>

        <div className="header-actions">
          <button className="btn btn-secondary" onClick={() => setIsCategoryModalOpen(true)}>
            <Layers size={16} /> Manage Tags & Groups
          </button>
          <button className="btn btn-secondary" onClick={handleOpenAiAudit}>
            <Sparkles size={16} color="#fbbf24" /> AI Quality & Duplicates
          </button>
          <button className="btn btn-primary" onClick={handleOpenAdd}>
            <Plus size={16} /> Add Contact
          </button>
        </div>
      </header>

      {/* Control Bar: Search & Filters */}
      <div className="control-bar">
        <div className="search-row">
          <div className="search-input-wrapper">
            <Search className="search-icon" size={18} />
            <input
              type="text"
              className="search-input"
              placeholder="Search contacts by name, title, company, phone, email, or notes (MySQL Full-Text)..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="filter-row">
          {/* Groups Filter */}
          <select
            className="filter-select"
            value={selectedGroup}
            onChange={e => setSelectedGroup(e.target.value)}
          >
            <option value="">All Groups ({groups.length})</option>
            {groups.map(g => (
              <option key={g.id} value={g.id}>
                {g.group_name} {g.group_type === "SMART" ? "(Smart)" : `(${g.member_count || 0})`}
              </option>
            ))}
          </select>

          {/* Categories Filter */}
          <select
            className="filter-select"
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
          >
            <option value="">All Categories ({categories.length})</option>
            {categories.map(c => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {/* Priority Filter */}
          <select
            className="filter-select"
            value={selectedPriority}
            onChange={e => setSelectedPriority(e.target.value)}
          >
            <option value="">All Priorities</option>
            <option value="VIP">⭐ VIP Priority</option>
            <option value="HIGH">High Priority</option>
            <option value="MEDIUM">Medium Priority</option>
            <option value="LOW">Low Priority</option>
          </select>

          {/* Starred Only Toggle */}
          <button
            className={`toggle-btn ${onlyFavorites ? "active" : ""}`}
            onClick={() => setOnlyFavorites(!onlyFavorites)}
          >
            <Star size={15} fill={onlyFavorites ? "#fbbf24" : "none"} />
            Starred Only
          </button>

          {(searchQuery || selectedCategory || selectedGroup || selectedPriority || onlyFavorites) && (
            <button
              className="btn btn-icon-only"
              title="Reset all filters"
              onClick={() => {
                setSearchQuery("");
                setSelectedCategory("");
                setSelectedGroup("");
                setSelectedPriority("");
                setOnlyFavorites(false);
              }}
            >
              <X size={15} /> Reset
            </button>
          )}
        </div>
      </div>

      {/* Contacts Grid */}
      {contacts.length === 0 ? (
        <div className="empty-state">
          <Users size={48} style={{ opacity: 0.3, marginBottom: "12px" }} />
          <h3>No contacts found</h3>
          <p>Try adjusting your search filters or click "Add Contact" to create one.</p>
        </div>
      ) : (
        <div className="contacts-grid">
          {contacts.map(contact => {
            const initials = (contact.display_name || "C")
              .split(" ")
              .map(n => n[0])
              .join("")
              .slice(0, 2)
              .toUpperCase();

            return (
              <div key={contact.id} className="contact-card">
                <div>
                  <div className="card-top">
                    <div className="card-avatar-row">
                      <div className="avatar">{initials}</div>
                      <div className="card-name-block">
                        <h3>{contact.display_name}</h3>
                        <div className="card-title-company">
                          {contact.job_title ? (
                            <span>{contact.job_title}</span>
                          ) : (
                            <span style={{ color: "var(--text-dim)" }}>No designation</span>
                          )}
                          {contact.organization_name && (
                            <span> • {contact.organization_name}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      className="btn-icon-only"
                      style={{ border: "none" }}
                      onClick={e => handleToggleFavorite(contact.id, e)}
                      title={contact.is_favorite ? "Remove from starred" : "Star this contact"}
                    >
                      <Star
                        size={18}
                        color={contact.is_favorite ? "#fbbf24" : "var(--text-dim)"}
                        fill={contact.is_favorite ? "#fbbf24" : "none"}
                      />
                    </button>
                  </div>

                  {/* Priority Badge */}
                  <div style={{ marginBottom: "10px" }}>
                    <span className={`priority-badge priority-${contact.priority || "MEDIUM"}`}>
                      {contact.priority || "MEDIUM"}
                    </span>
                  </div>

                  {/* Communication Channels */}
                  <div className="card-channels">
                    {contact.primary_phone ? (
                      <div className="channel-item">
                        <Phone size={14} />
                        <span>{contact.primary_phone}</span>
                        {contact.is_whatsapp ? (
                          <span className="whatsapp-pill">WhatsApp</span>
                        ) : null}
                      </div>
                    ) : (
                      <div className="channel-item" style={{ color: "var(--text-dim)" }}>
                        <Phone size={14} /> No phone recorded
                      </div>
                    )}

                    {contact.primary_email ? (
                      <div className="channel-item">
                        <Mail size={14} />
                        <a href={`mailto:${contact.primary_email}`}>{contact.primary_email}</a>
                      </div>
                    ) : (
                      <div className="channel-item" style={{ color: "var(--text-dim)" }}>
                        <Mail size={14} /> No email recorded
                      </div>
                    )}
                  </div>

                  {/* Category Pills */}
                  {contact.categories && contact.categories.length > 0 && (
                    <div className="card-categories">
                      {contact.categories.map(cat => (
                        <span
                          key={cat.id}
                          className="category-tag"
                          style={{
                            backgroundColor: `${cat.color_hex || "#3b82f6"}22`,
                            color: cat.color_hex || "#60a5fa",
                            borderColor: `${cat.color_hex || "#3b82f6"}55`
                          }}
                        >
                          <Tag size={10} style={{ marginRight: "4px" }} />
                          {cat.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Card Action Buttons */}
                <div className="card-actions">
                  <button
                    className="btn btn-secondary"
                    style={{ fontSize: "12px", padding: "6px 10px" }}
                    onClick={() => handleOpenTimeline(contact)}
                  >
                    <Clock size={13} /> Timeline
                  </button>

                  <div className="card-actions-right">
                    <button
                      className="btn-icon-only"
                      title="Edit contact"
                      onClick={() => handleOpenEdit(contact)}
                    >
                      <Edit3 size={15} />
                    </button>
                    <button
                      className="btn-icon-only"
                      title="Delete contact"
                      style={{ color: "#f87171" }}
                      onClick={() => handleDeleteContact(contact.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ================= MODAL: ADD / EDIT CONTACT ================= */}
      {isContactModalOpen && (
        <div className="modal-overlay" onClick={() => setIsContactModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{contactForm.id ? "Edit Contact" : "Add New Contact"}</h2>
              <button className="btn-icon-only" onClick={() => setIsContactModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveContact}>
              <div className="form-grid">
                <div>
                  <label className="form-label">First Name *</label>
                  <input
                    type="text"
                    required
                    className="form-input"
                    value={contactForm.first_name}
                    onChange={e => setContactForm({ ...contactForm, first_name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="form-label">Last Name *</label>
                  <input
                    type="text"
                    required
                    className="form-input"
                    value={contactForm.last_name}
                    onChange={e => setContactForm({ ...contactForm, last_name: e.target.value })}
                  />
                </div>

                <div>
                  <label className="form-label">Job Title</label>
                  <input
                    type="text"
                    className="form-input"
                    value={contactForm.job_title}
                    onChange={e => setContactForm({ ...contactForm, job_title: e.target.value })}
                  />
                </div>
                <div>
                  <label className="form-label">Company / Organization</label>
                  <input
                    type="text"
                    className="form-input"
                    value={contactForm.organization_name}
                    onChange={e =>
                      setContactForm({ ...contactForm, organization_name: e.target.value })
                    }
                  />
                </div>

                <div>
                  <label className="form-label">Primary Email</label>
                  <input
                    type="email"
                    className="form-input"
                    placeholder="name@company.com"
                    value={contactForm.email}
                    onChange={e => setContactForm({ ...contactForm, email: e.target.value })}
                  />
                </div>
                <div>
                  <label className="form-label">Primary Phone</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="9848012345"
                    value={contactForm.phone}
                    onChange={e => setContactForm({ ...contactForm, phone: e.target.value })}
                  />
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      marginTop: "6px",
                      fontSize: "12px",
                      color: "var(--text-muted)"
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={contactForm.is_whatsapp}
                      onChange={e =>
                        setContactForm({ ...contactForm, is_whatsapp: e.target.checked })
                      }
                    />
                    Available on WhatsApp
                  </label>
                </div>

                <div>
                  <label className="form-label">Priority</label>
                  <select
                    className="form-select"
                    value={contactForm.priority}
                    onChange={e => setContactForm({ ...contactForm, priority: e.target.value })}
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="VIP">⭐ VIP</option>
                  </select>
                </div>

                <div className="form-group-full">
                  <label className="form-label">Assign Categories</label>
                  <div className="category-checkboxes">
                    {categories.map(cat => {
                      const isSelected = contactForm.category_ids.includes(cat.id);
                      return (
                        <label
                          key={cat.id}
                          className={`cat-check-label ${isSelected ? "selected" : ""}`}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={e => {
                              if (e.target.checked) {
                                setContactForm({
                                  ...contactForm,
                                  category_ids: [...contactForm.category_ids, cat.id]
                                });
                              } else {
                                setContactForm({
                                  ...contactForm,
                                  category_ids: contactForm.category_ids.filter(id => id !== cat.id)
                                });
                              }
                            }}
                          />
                          {cat.name}
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="form-group-full">
                  <label className="form-label">Notes & Remarks</label>
                  <textarea
                    className="form-textarea"
                    placeholder="Add background notes or instructions..."
                    value={contactForm.notes}
                    onChange={e => setContactForm({ ...contactForm, notes: e.target.value })}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setIsContactModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {contactForm.id ? "Save Changes" : "Create Contact"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: TIMELINE & ACTIVITY ================= */}
      {isTimelineModalOpen && activeContact && (
        <div className="modal-overlay" onClick={() => setIsTimelineModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>Activity Timeline</h2>
                <p style={{ margin: "3px 0 0", fontSize: "13px", color: "var(--text-muted)" }}>
                  {activeContact.display_name} • {activeContact.organization_name || "Personal"}
                </p>
              </div>
              <button className="btn-icon-only" onClick={() => setIsTimelineModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            {/* Log New Activity Form */}
            <form onSubmit={handleAddActivity}>
              <div style={{ display: "flex", gap: "8px", marginBottom: "8px" }}>
                <select
                  className="form-select"
                  style={{ width: "130px" }}
                  value={newActivity.activity_type}
                  onChange={e => setNewActivity({ ...newActivity, activity_type: e.target.value })}
                >
                  <option value="NOTE">Note</option>
                  <option value="CALL">Call</option>
                  <option value="MEETING">Meeting</option>
                  <option value="EMAIL">Email</option>
                  <option value="TASK">Task</option>
                </select>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Subject (e.g., Intro Call)..."
                  value={newActivity.subject}
                  onChange={e => setNewActivity({ ...newActivity, subject: e.target.value })}
                />
              </div>

              <textarea
                className="form-textarea"
                style={{ minHeight: "60px", marginBottom: "8px" }}
                placeholder="Log discussion details or action items..."
                value={newActivity.description}
                onChange={e => setNewActivity({ ...newActivity, description: e.target.value })}
              />

              <div style={{ textAlign: "right" }}>
                <button type="submit" className="btn btn-primary" style={{ padding: "6px 14px" }}>
                  <Plus size={14} /> Log Activity
                </button>
              </div>
            </form>

            <h4 style={{ margin: "20px 0 10px", fontSize: "14px", color: "var(--text-muted)" }}>
              Past Interactions ({timelineActivities.length})
            </h4>

            <div className="timeline-list">
              {timelineActivities.length === 0 ? (
                <p style={{ color: "var(--text-dim)", fontSize: "13px" }}>
                  No logged activities yet.
                </p>
              ) : (
                timelineActivities.map(act => (
                  <div key={act.id} className="timeline-item">
                    <div className="timeline-top">
                      <span className="timeline-type">
                        [{act.activity_type}] {act.subject || ""}
                      </span>
                      <span style={{ color: "var(--text-dim)" }}>
                        {new Date(act.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    {act.description && <p className="timeline-desc">{act.description}</p>}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: AI QUALITY & DUPLICATES ================= */}
      {isAiModalOpen && (
        <div className="modal-overlay" onClick={() => setIsAiModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>AI Data Quality & Duplicate Detection</h2>
              <button className="btn-icon-only" onClick={() => setIsAiModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            {aiLoading ? (
              <p style={{ color: "var(--text-muted)" }}>Running AI quality audit on MySQL...</p>
            ) : (
              <div>
                {aiReport && (
                  <div
                    style={{
                      background: "var(--bg-input)",
                      padding: "14px",
                      borderRadius: "8px",
                      marginBottom: "16px",
                      fontSize: "13px"
                    }}
                  >
                    <p style={{ margin: "0 0 6px" }}>
                      <strong>Total Active Contacts:</strong> {aiReport.totalContacts}
                    </p>
                    <p style={{ margin: "0 0 6px" }}>
                      <strong>Missing Job Titles:</strong> {aiReport.contactsMissingJobTitle}
                    </p>
                    <p style={{ margin: "0 0 6px" }}>
                      <strong>Missing Company / Org:</strong> {aiReport.contactsMissingOrganization}
                    </p>
                    <p style={{ margin: 0 }}>
                      <strong>⭐ VIP Priority Contacts:</strong> {aiReport.vipContactsCount}
                    </p>
                  </div>
                )}

                <h4 style={{ margin: "16px 0 10px", fontSize: "14px" }}>
                  Detected Duplicate Candidates ({duplicateList.length})
                </h4>

                {duplicateList.length === 0 ? (
                  <p style={{ color: "#34d399", fontSize: "13px" }}>
                    ✓ No duplicate contact names detected! Data is clean.
                  </p>
                ) : (
                  duplicateList.map((dup, idx) => (
                    <div
                      key={idx}
                      style={{
                        background: "var(--bg-input)",
                        padding: "12px",
                        borderRadius: "8px",
                        marginBottom: "10px",
                        border: "1px solid var(--border-color)"
                      }}
                    >
                      <strong style={{ color: "#fbbf24", fontSize: "13px" }}>
                        Matching Key: "{dup.key}"
                      </strong>

                      <div style={{ marginTop: "8px", display: "flex", flexDirection: "column", gap: "6px" }}>
                        {dup.contacts.map((c, cIdx) => (
                          <div
                            key={c.id}
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              fontSize: "13px"
                            }}
                          >
                            <span>
                              #{c.id} {c.display_name} ({c.organization_name || "No Org"})
                            </span>

                            {cIdx > 0 && (
                              <button
                                className="btn btn-primary"
                                style={{ padding: "4px 8px", fontSize: "11px" }}
                                onClick={() => handleMerge(dup.contacts[0].id, c.id)}
                              >
                                Merge into #{dup.contacts[0].id}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= MODAL: CATEGORIES & GROUPS ================= */}
      {isCategoryModalOpen && (
        <div className="modal-overlay" onClick={() => setIsCategoryModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Categories & Groups Management</h2>
              <button className="btn-icon-only" onClick={() => setIsCategoryModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            {/* Create Category */}
            <form onSubmit={handleCreateCategory} style={{ marginBottom: "20px" }}>
              <h4 style={{ margin: "0 0 8px", fontSize: "14px" }}>Add New Category</h4>
              <div style={{ display: "flex", gap: "8px" }}>
                <input
                  type="text"
                  required
                  placeholder="Category Name (e.g. Partner, Alumni)..."
                  className="form-input"
                  value={newCatName}
                  onChange={e => setNewCatName(e.target.value)}
                />
                <input
                  type="color"
                  value={newCatColor}
                  onChange={e => setNewCatColor(e.target.value)}
                  style={{
                    width: "44px",
                    height: "38px",
                    padding: 0,
                    border: "none",
                    borderRadius: "6px",
                    cursor: "pointer"
                  }}
                />
                <button type="submit" className="btn btn-primary">
                  Add
                </button>
              </div>
            </form>

            {/* Create Group */}
            <form onSubmit={handleCreateGroup} style={{ marginBottom: "24px" }}>
              <h4 style={{ margin: "0 0 8px", fontSize: "14px" }}>Add New Group</h4>
              <div style={{ display: "flex", gap: "8px" }}>
                <input
                  type="text"
                  required
                  placeholder="Group Name (e.g. 2026 Batch)..."
                  className="form-input"
                  value={newGroupName}
                  onChange={e => setNewGroupName(e.target.value)}
                />
                <select
                  className="form-select"
                  style={{ width: "120px" }}
                  value={newGroupType}
                  onChange={e => setNewGroupType(e.target.value)}
                >
                  <option value="MANUAL">Manual</option>
                  <option value="SMART">Smart</option>
                </select>
                <button type="submit" className="btn btn-primary">
                  Add
                </button>
              </div>
            </form>

            <h4 style={{ margin: "0 0 8px", fontSize: "14px" }}>Active Categories</h4>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "16px" }}>
              {categories.map(c => (
                <span
                  key={c.id}
                  className="category-tag"
                  style={{
                    backgroundColor: `${c.color_hex || "#3b82f6"}22`,
                    color: c.color_hex || "#60a5fa",
                    borderColor: `${c.color_hex || "#3b82f6"}55`
                  }}
                >
                  {c.name}
                </span>
              ))}
            </div>

            <h4 style={{ margin: "0 0 8px", fontSize: "14px" }}>Active Groups</h4>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              {groups.map(g => (
                <div
                  key={g.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    padding: "8px 12px",
                    background: "var(--bg-input)",
                    borderRadius: "6px",
                    fontSize: "13px"
                  }}
                >
                  <span>
                    <strong>{g.group_name}</strong> ({g.group_type})
                  </span>
                  <span style={{ color: "var(--text-muted)" }}>
                    {g.group_type === "SMART" ? "Dynamic Filter" : `${g.member_count || 0} members`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
