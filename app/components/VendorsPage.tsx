"use client";
import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  Download,
  Eye,
  Pencil,
  X,
  Building2,
  CheckCircle2,
  Trash2,
} from "lucide-react";
type Vendor = {
  id: string;
  vendorCode: string;
  name: string;
  contact: string;
  phone: string;
  email: string;
  gstin: string | null;
  state: string;
  paymentTerms: string;
  status: "Active" | "Inactive";
};
type VendorForm = {
  name: string;
  contact: string;
  phone: string;
  email: string;
  gstin: string;
  state: string;
  paymentTerms: string;
  status: "Active" | "Inactive";
};
const emptyVendor: VendorForm = {
  name: "",
  contact: "",
  phone: "",
  email: "",
  gstin: "",
  state: "Kerala",
  paymentTerms: "30 Days",
  status: "Active",
};
function normalizeVendor(record: any): Vendor {
  const status = String(record?.status ?? "Active");
  return {
    id: String(record?.id ?? ""),
    vendorCode: String(record?.vendorCode ?? record?.code ?? ""),
    name: String(record?.name ?? record?.vendorName ?? ""),
    contact: String(record?.contact ?? record?.contactPerson ?? ""),
    phone: String(record?.phone ?? ""),
    email: String(record?.email ?? ""),
    gstin: record?.gstin == null ? null : String(record.gstin),
    state: String(record?.state ?? ""),
    paymentTerms: String(record?.paymentTerms ?? ""),
    status: status.toLowerCase() === "inactive" ? "Inactive" : "Active",
  };
}
export default function VendorsPage({ role }: { role: "owner" | "admin" | "hr" | "employee" }) {
  const canManage = role === "owner" || role === "admin";
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [selectedVendor, setSelectedVendor] = useState<Vendor | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<VendorForm>(emptyVendor);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // Fetch vendors from PostgreSQL
  async function loadVendors() {
    try {
      setLoading(true);
      setError("");
      const response = await fetch("/api/vendors", {
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to load vendors.");
      }
      const rows = Array.isArray(data)
        ? data
        : Array.isArray(data.vendors)
          ? data.vendors
          : [];
      setVendors(rows.map(normalizeVendor));
    } catch (err) {
      console.error("Load vendors error:", err);
      setError(
        err instanceof Error ? err.message : "Failed to load vendors."
      );
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    loadVendors();
  }, []);
  const activeCount = vendors.filter(
    (vendor) => vendor.status === "Active"
  ).length;
  const inactiveCount = vendors.filter(
    (vendor) => vendor.status === "Inactive"
  ).length;
  const filteredVendors = useMemo(() => {
    return vendors.filter((vendor) => {
      const term = search.toLowerCase();
      const matchesSearch =
        vendor.name.toLowerCase().includes(term) ||
        vendor.vendorCode.toLowerCase().includes(term) ||
        vendor.contact.toLowerCase().includes(term) ||
        vendor.phone.toLowerCase().includes(term) ||
        vendor.email.toLowerCase().includes(term) ||
        (vendor.gstin || "").toLowerCase().includes(term);
      const matchesStatus =
        activeFilter === "All" || vendor.status === activeFilter;
      return matchesSearch && matchesStatus;
    });
  }, [vendors, search, activeFilter]);
  function openCreateForm() {
    setEditingId(null);
    setForm(emptyVendor);
    setShowForm(true);
  }
  function openEditForm(vendor: Vendor) {
    setEditingId(vendor.id);
    setForm({
      name: vendor.name,
      contact: vendor.contact,
      phone: vendor.phone,
      email: vendor.email,
      gstin: vendor.gstin || "",
      state: vendor.state,
      paymentTerms: vendor.paymentTerms,
      status: vendor.status,
    });
    setShowForm(true);
    setSelectedVendor(null);
  }
  // Create or update vendor in PostgreSQL
  async function saveVendor() {
    if (!canManage) return;
    if (
      !form.name.trim() ||
      !form.contact.trim() ||
      !form.phone.trim() ||
      !form.email.trim() ||
      !form.state.trim()
    ) {
      alert("Please complete all required fields.");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      alert("Please enter a valid email address.");
      return;
    }
    // GSTIN is optional. Validate only when entered.
    const normalizedGstin = form.gstin.trim().toUpperCase();
    const gstinPattern =
      /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
    if (normalizedGstin && !gstinPattern.test(normalizedGstin)) {
      alert(
        "Enter a valid 15-character GSTIN, or leave the GSTIN field empty."
      );
      return;
    }
    try {
      setSaving(true);
      setError("");
      const url = editingId
        ? `/api/vendors/${editingId}`
        : "/api/vendors";
      const method = editingId ? "PUT" : "POST";
      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...form,
          name: form.name.trim(),
          contact: form.contact.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          gstin: normalizedGstin || null,
          state: form.state.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Could not save vendor.");
      }
      await loadVendors();
      setShowForm(false);
      setEditingId(null);
      setForm(emptyVendor);
      alert(
        editingId
          ? "Vendor updated successfully."
          : "Vendor created successfully."
      );
    } catch (err) {
      console.error("Save vendor error:", err);
      alert(
        err instanceof Error
          ? err.message
          : "Something went wrong while saving the vendor."
      );
    } finally {
      setSaving(false);
    }
  }
  // Delete vendor from PostgreSQL
  async function deleteVendor(vendor: Vendor) {
    if (!canManage) return;
    const confirmed = window.confirm(
      `Are you sure you want to delete "${vendor.name}"? This action cannot be undone.`
    );
    if (!confirmed) return;
    try {
      setError("");
      const response = await fetch(`/api/vendors/${vendor.id}`, {
        method: "DELETE",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Could not delete vendor.");
      }
      await loadVendors();
      setSelectedVendor(null);
      alert("Vendor deleted successfully.");
    } catch (err) {
      console.error("Delete vendor error:", err);
      alert(
        err instanceof Error
          ? err.message
          : "Failed to delete vendor."
      );
    }
  }
  // Export vendors to CSV
  function exportVendors() {
    if (vendors.length === 0) {
      alert("There are no vendors to export.");
      return;
    }
    const headers = [
      "Vendor ID",
      "Vendor Name",
      "Contact",
      "Phone",
      "Email",
      "GSTIN",
      "State",
      "Payment Terms",
      "Status",
    ];
    const rows = vendors.map((vendor) => [
      vendor.vendorCode,
      vendor.name,
      vendor.contact,
      vendor.phone,
      vendor.email,
      vendor.gstin || "",
      vendor.state,
      vendor.paymentTerms,
      vendor.status,
    ]);
    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map(
            (value) =>
              `"${String(value).replaceAll('"', '""')}"`
          )
          .join(",")
      )
      .join("\n");
    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "orbit-vendors.csv";
    link.click();
    URL.revokeObjectURL(url);
  }
  return (
    <div className="module-content">
      <div className="module-intro">
        <p className="module-description">
          Manage vendor information, GST details and purchase payment terms.
        </p>
        <div className="module-actions">
          <button
            className="btn btn-secondary"
            onClick={exportVendors}
          >
            <Download size={15} /> Export
          </button>
          {canManage && (
            <button
              className="btn btn-primary"
              onClick={openCreateForm}
            >
              <Plus size={16} /> Add Vendor
            </button>
          )}
        </div>
      </div>
      {/* KPI cards */}
      <div className="module-kpis">
        <div className="mini-kpi">
          <span>Total Vendors</span>
          <b>{vendors.length}</b>
          <small>All registered vendors</small>
        </div>
        <div className="mini-kpi">
          <span>Active Vendors</span>
          <b>{activeCount}</b>
          <small>Currently available</small>
        </div>
        <div className="mini-kpi">
          <span>Inactive Vendors</span>
          <b>{inactiveCount}</b>
          <small>Currently inactive</small>
        </div>
        <div className="mini-kpi">
          <span>Vendor States</span>
          <b>{new Set(vendors.map((v) => v.state)).size}</b>
          <small>States represented</small>
        </div>
      </div>
      {/* Vendors table */}
      <div className="panel data-panel">
        <div className="data-toolbar">
          <div className="data-tabs">
            {["All", "Active", "Inactive"].map((tab) => (
              <button
                key={tab}
                className={
                  activeFilter === tab ? "data-tab-active" : ""
                }
                onClick={() => setActiveFilter(tab)}
              >
                {tab}
                {tab === "All" && <span>{vendors.length}</span>}
              </button>
            ))}
          </div>
          <div className="data-tools">
            <label className="table-search">
              <Search size={15} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search vendors..."
              />
            </label>
          </div>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Vendor</th>
                <th>Contact Person</th>
                <th>Phone / Email</th>
                <th>GSTIN</th>
                <th>State</th>
                <th>Payment Terms</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredVendors.map((vendor) => (
                <tr key={vendor.id}>
                  <td>
                    <div className="record-name">{vendor.name}</div>
                    <small>{vendor.vendorCode}</small>
                  </td>
                  <td>{vendor.contact}</td>
                  <td>
                    <div>{vendor.phone}</div>
                    <small>{vendor.email}</small>
                  </td>
                  <td>{vendor.gstin || "—"}</td>
                  <td>{vendor.state}</td>
                  <td>{vendor.paymentTerms}</td>
                  <td>
                    <span
                      className={`status-badge status-${vendor.status.toLowerCase()}`}
                    >
                      <i />
                      {vendor.status}
                    </span>
                  </td>
                  <td>
                    <div className="module-actions">
                      <button
                        className="row-more"
                        title="View vendor"
                        onClick={() => setSelectedVendor(vendor)}
                      >
                        <Eye size={16} />
                      </button>
                      {canManage && <>
                        <button
                          className="row-more"
                          title="Edit vendor"
                          onClick={() => openEditForm(vendor)}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          className="row-more"
                          title="Delete vendor"
                          onClick={() => deleteVendor(vendor)}
                          style={{ color: "#dc2626" }}
                        >
                          <Trash2 size={16} />
                        </button>
                      </>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && filteredVendors.length === 0 && (
            <div className="no-results">
              <Building2 size={25} />
              <b>No vendors found</b>
              <span>
                {vendors.length === 0
                  ? "Add your first vendor to get started."
                  : "Try changing your search or filter."}
              </span>
            </div>
          )}
          {loading && (
            <div className="no-results">
              <span>Loading vendors...</span>
            </div>
          )}
          {error && (
            <div className="no-results">
              <b>Unable to load vendors</b>
              <span>{error}</span>
              <button
                className="btn btn-secondary"
                onClick={loadVendors}
              >
                Try Again
              </button>
            </div>
          )}
        </div>
        <div className="table-footer">
          <span>
            Showing <b>{filteredVendors.length}</b> of{" "}
            <b>{vendors.length}</b> vendors
          </span>
          <span>PostgreSQL database</span>
        </div>
      </div>
      {/* Create / Edit Vendor modal */}
      {showForm && (
        <div
          className="modal-backdrop"
          onMouseDown={() => {
            if (!saving) setShowForm(false);
          }}
        >
          <div
            className="create-modal vendor-modal"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-title">
              <div>
                <span className="eyebrow">VENDOR MANAGEMENT</span>
                <h2>
                  {editingId ? "Edit Vendor" : "Add New Vendor"}
                </h2>
              </div>
              <button
                className="icon-button"
                onClick={() => setShowForm(false)}
                aria-label="Close"
                disabled={saving}
              >
                <X size={18} />
              </button>
            </div>
            <div className="vendor-form-grid">
              <label className="form-field">
                <span>Vendor Name *</span>
                <input
                  value={form.name}
                  onChange={(e) =>
                    setForm({ ...form, name: e.target.value })
                  }
                  placeholder="Enter vendor name"
                />
              </label>
              <label className="form-field">
                <span>Contact Person *</span>
                <input
                  value={form.contact}
                  onChange={(e) =>
                    setForm({ ...form, contact: e.target.value })
                  }
                  placeholder="Enter contact person"
                />
              </label>
              <label className="form-field">
                <span>Phone Number *</span>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) =>
                    setForm({ ...form, phone: e.target.value })
                  }
                  placeholder="Enter phone number"
                />
              </label>
              <label className="form-field">
                <span>Email Address *</span>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) =>
                    setForm({ ...form, email: e.target.value })
                  }
                  placeholder="Enter email"
                />
              </label>
              <label className="form-field">
                <span>GSTIN (Optional)</span>
                <input
                  value={form.gstin}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      gstin: e.target.value.replace(/\s/g, "").toUpperCase(),
                    })
                  }
                  placeholder="Enter 15-character GSTIN (optional)"
                  maxLength={15}
                />
              </label>
              <label className="form-field">
                <span>State *</span>
                <select
                  value={form.state}
                  onChange={(e) =>
                    setForm({ ...form, state: e.target.value })
                  }
                >
                  <option>Kerala</option>
                  <option>Karnataka</option>
                  <option>Tamil Nadu</option>
                  <option>Maharashtra</option>
                  <option>Telangana</option>
                  <option>Andhra Pradesh</option>
                  <option>Delhi</option>
                  <option>Other</option>
                </select>
              </label>
              <label className="form-field">
                <span>Payment Terms</span>
                <select
                  value={form.paymentTerms}
                  onChange={(e) =>
                    setForm({ ...form, paymentTerms: e.target.value })
                  }
                >
                  <option>Immediate</option>
                  <option>7 Days</option>
                  <option>15 Days</option>
                  <option>30 Days</option>
                  <option>45 Days</option>
                  <option>60 Days</option>
                </select>
              </label>
              <label className="form-field">
                <span>Status</span>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      status: e.target.value as "Active" | "Inactive",
                    })
                  }
                >
                  <option>Active</option>
                  <option>Inactive</option>
                </select>
              </label>
            </div>
            <div className="modal-actions">
              <button
                className="btn btn-secondary"
                onClick={() => setShowForm(false)}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={saveVendor}
                disabled={saving}
              >
                <CheckCircle2 size={15} />
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Save Changes"
                    : "Create Vendor"}
              </button>
            </div>
            <small className="modal-disclaimer">
              Vendor information is saved securely in the PostgreSQL database.
            </small>
          </div>
        </div>
      )}
      {/* View Vendor modal */}
      {selectedVendor && (
        <div
          className="modal-backdrop"
          onMouseDown={() => setSelectedVendor(null)}
        >
          <div
            className="create-modal"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-title">
              <div>
                <span className="eyebrow">VENDOR DETAILS</span>
                <h2>{selectedVendor.name}</h2>
              </div>
              <button
                className="icon-button"
                onClick={() => setSelectedVendor(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <div className="approval-details">
              <div>
                <span>Vendor ID</span>
                <b>{selectedVendor.vendorCode}</b>
              </div>
              <div>
                <span>Contact Person</span>
                <b>{selectedVendor.contact}</b>
              </div>
              <div>
                <span>Phone</span>
                <b>{selectedVendor.phone}</b>
              </div>
              <div>
                <span>Email</span>
                <b>{selectedVendor.email}</b>
              </div>
              <div>
                <span>GSTIN</span>
                <b>{selectedVendor.gstin || "—"}</b>
              </div>
              <div>
                <span>State</span>
                <b>{selectedVendor.state}</b>
              </div>
              <div>
                <span>Payment Terms</span>
                <b>{selectedVendor.paymentTerms}</b>
              </div>
              <div>
                <span>Status</span>
                <b>{selectedVendor.status}</b>
              </div>
            </div>
            <div className="modal-actions">
              {canManage && <>
                <button
                  className="btn btn-secondary"
                  onClick={() => openEditForm(selectedVendor)}
                >
                  <Pencil size={15} /> Edit Vendor
                </button>
                <button
                  className="btn btn-secondary"
                  onClick={() => deleteVendor(selectedVendor)}
                  style={{ color: "#dc2626" }}
                >
                  <Trash2 size={15} /> Delete Vendor
                </button>
              </>}
              <button
                className="btn btn-primary"
                onClick={() => setSelectedVendor(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
