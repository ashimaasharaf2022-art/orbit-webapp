
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle, ArrowDownUp, Boxes, CheckCircle2, ClipboardList,
  Download, Eye, History, Package, Pencil, Plus, Search, X,
} from "lucide-react";
import { downloadSheet } from "./exportSheet";
import { downloadPdf } from "./pdfExport";

type StockItem = {
  id: string;
  sku: string;
  name: string;
  category: string | null;
  unit: string;
  quantity: number;
  reorderLevel: number;
  location: string | null;
  active: boolean;
  low?: boolean;
  createdAt?: string;
  updatedAt?: string;
};

type Movement = {
  id: string;
  stockItemId: string;
  type: string;
  quantity: number;
  balanceAfter: number;
  note: string | null;
  createdAt: string;
  createdById?: string | null;
  item?: { id: string; sku: string; name: string } | null;
};

const BOXES = Array.from({ length: 20 }, (_, i) => ({
  id: `Box ${String(i + 1).padStart(2, "0")}`,
  label: `Box ${String(i + 1).padStart(2, "0")}`,
}));

const EMPTY_FORM = {
  sku: "",
  name: "",
  category: "",
  unit: "pcs",
  reorderLevel: "0",
  location: "Box 01",
  stockType: "box",
  otherLocation: "IT Equipment Store",
  openingQuantity: "0",
};

function stockStatus(item: StockItem) {
  if (item.quantity <= 0) return "Out of stock";
  if (item.quantity <= item.reorderLevel) return "Low stock";
  return "In stock";
}

function formatDate(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      payload?.error ||
      payload?.message ||
      `Request failed (${response.status})`
    );
  }

  return payload as T;
}

export default function StockPage({ role }: { role: "owner" | "admin" | "hr" | "employee" }) {
  const [items, setItems] = useState<StockItem[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [selectedBox, setSelectedBox] = useState("All");
  const [stockScope, setStockScope] = useState<"all" | "boxes" | "other">("all");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<StockItem | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const [adjustItem, setAdjustItem] = useState<StockItem | null>(null);
  const [adjustment, setAdjustment] = useState({ change: "", note: "" });

  const [historyItem, setHistoryItem] = useState<StockItem | null>(null);
  const [historyRows, setHistoryRows] = useState<Movement[]>([]);
  const [detailsItem, setDetailsItem] = useState<StockItem | null>(null);

  // Use the authenticated role from the existing Orbit session, not a browser preview selector.
  const canManage = role === "owner" || role === "admin";

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [stock, moveRows] = await Promise.all([
        request<StockItem[]>("/api/stock-items"),
        request<Movement[]>("/api/stock-movements"),
      ]);

      setItems(Array.isArray(stock) ? stock : []);
      setMovements(Array.isArray(moveRows) ? moveRows : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load inventory."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeItems = useMemo(
    () => items.filter((item) => item.active !== false),
    [items]
  );

  const isBoxLocation = (location?: string | null) =>
    BOXES.some(
      (box) =>
        box.id.toLowerCase() === (location || "").trim().toLowerCase()
    );

  const boxItems = useMemo(
    () =>
      activeItems.filter(
        (item) =>
          (item.location || "").trim().toLowerCase() ===
          selectedBox.toLowerCase()
      ),
    [activeItems, selectedBox]
  );

  const visibleItems = useMemo(() => {
    let source = selectedBox === "All" ? activeItems : boxItems;

    if (stockScope === "boxes") {
      source = source.filter((item) => isBoxLocation(item.location));
    }

    if (stockScope === "other") {
      source = source.filter((item) => !isBoxLocation(item.location));
    }

    const term = search.trim().toLowerCase();

    return source.filter((item) => {
      const status = stockStatus(item);

      const matchesSearch =
        `${item.name} ${item.sku} ${item.category ?? ""} ${item.location ?? ""}`
          .toLowerCase()
          .includes(term);

      const matchesStatus =
        statusFilter === "All" ||
        (statusFilter === "Low stock" && status === "Low stock") ||
        (statusFilter === "Out of stock" && status === "Out of stock") ||
        (statusFilter === "In stock" && status === "In stock");

      return matchesSearch && matchesStatus;
    });
  }, [activeItems, boxItems, selectedBox, search, statusFilter, stockScope]);

  const boxStockItems = activeItems.filter((item) =>
    isBoxLocation(item.location)
  );

  const otherStockItems = activeItems.filter(
    (item) => !isBoxLocation(item.location)
  );

  const totalUnits = activeItems.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  const lowCount = activeItems.filter(
    (item) => item.quantity > 0 && item.quantity <= item.reorderLevel
  ).length;

  const outCount = activeItems.filter(
    (item) => item.quantity <= 0
  ).length;

  const boxCount = BOXES.filter((box) =>
    activeItems.some(
      (item) =>
        (item.location || "").toLowerCase() === box.id.toLowerCase()
    )
  ).length;

  function startCreate(box = selectedBox !== "All" ? selectedBox : "Box 01") {
    if (!canManage) return;

    setEditing(null);

    setForm({
      ...EMPTY_FORM,
      location: box,
      stockType: isBoxLocation(box) ? "box" : "other",
      otherLocation: "IT Equipment Store",
    });

    setError("");
    setShowForm(true);
  }

  function startEdit(item: StockItem) {
    if (!canManage) return;

    setEditing(item);

    setForm({
      sku: item.sku,
      name: item.name,
      category: item.category ?? "",
      unit: item.unit || "pcs",
      reorderLevel: String(item.reorderLevel ?? 0),
      location: isBoxLocation(item.location)
        ? item.location || "Box 01"
        : "Box 01",
      stockType: isBoxLocation(item.location) ? "box" : "other",
      otherLocation: isBoxLocation(item.location)
        ? "IT Equipment Store"
        : item.location || "General Stock",
      openingQuantity: "0",
    });

    setError("");
    setShowForm(true);
  }

  async function saveItem() {
    if (!canManage) {
      setError("You do not have permission to manage stock.");
      return;
    }

    if (
      !form.sku.trim() ||
      !form.name.trim() ||
      (form.stockType === "other" && !form.otherLocation.trim())
    ) {
      setError("Enter the item name, SKU and a valid storage location.");
      return;
    }

    const reorder = Number(form.reorderLevel);
    const opening = Number(form.openingQuantity);

    if (
      !Number.isInteger(reorder) ||
      reorder < 0 ||
      (!editing && (!Number.isInteger(opening) || opening < 0))
    ) {
      setError("Enter valid non-negative whole-number quantities.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      if (editing) {
        await request(`/api/stock-items/${editing.id}`, {
          method: "PUT",
          body: JSON.stringify({
            sku: form.sku.trim(),
            name: form.name.trim(),
            category: form.category.trim() || null,
            unit: form.unit,
            reorderLevel: reorder,
            location:
              form.stockType === "box"
                ? form.location
                : form.otherLocation.trim(),
          }),
        });

        setSuccess("Component details updated.");
      } else {
        await request("/api/stock-items", {
          method: "POST",
          body: JSON.stringify({
            sku: form.sku.trim(),
            name: form.name.trim(),
            category: form.category.trim() || null,
            unit: form.unit,
            reorderLevel: reorder,
            location:
              form.stockType === "box"
                ? form.location
                : form.otherLocation.trim(),
            openingQuantity: opening,
          }),
        });

        setSuccess("Component added to inventory.");
      }

      setShowForm(false);
      setEditing(null);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save component."
      );
    } finally {
      setBusy(false);
    }
  }

  async function saveAdjustment() {
    if (!canManage) {
      setError("You do not have permission to adjust stock.");
      return;
    }

    if (!adjustItem) return;

    const change = Number(adjustment.change);

    if (
      !Number.isInteger(change) ||
      change === 0 ||
      !adjustment.note.trim()
    ) {
      setError("Enter a non-zero whole-number change and a reason.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      await request(`/api/stock-items/${adjustItem.id}/adjust`, {
        method: "POST",
        body: JSON.stringify({
          change,
          note: adjustment.note.trim(),
        }),
      });

      setAdjustItem(null);
      setAdjustment({ change: "", note: "" });
      setSuccess("Stock adjustment recorded.");

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to adjust stock."
      );
    } finally {
      setBusy(false);
    }
  }

  async function openHistory(item: StockItem) {
    setHistoryItem(item);
    setHistoryRows([]);

    try {
      const rows = await request<Movement[]>(
        `/api/stock-movements?itemId=${encodeURIComponent(item.id)}`
      );

      setHistoryRows(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load movement history."
      );
    }
  }

  function exportCsv() {
    const headers = [
      "SKU",
      "Component",
      "Category",
      "Box",
      "Total quantity",
      "Reorder level",
      "Unit",
      "Status",
    ];

    const rows = visibleItems.map((item) => [
      item.sku,
      item.name,
      item.category ?? "",
      item.location ?? "",
      item.quantity,
      item.reorderLevel,
      item.unit,
      stockStatus(item),
    ]);

    downloadSheet("orbit-box-inventory", [{ name: "Inventory", rows: [headers, ...rows] }]);
  }

  function exportPdf() {
    downloadPdf("orbit-box-inventory", {
      title: "Stock report",
      subtitle: `${visibleItems.length} item(s)`,
      blocks: [{ type: "table", columns: [{ label: "SKU" }, { label: "Component", width: 2 }, { label: "Category", width: 1.2 }, { label: "Box" }, { label: "Quantity", align: "right" }, { label: "Reorder at", align: "right" }, { label: "Unit" }, { label: "Status" }],
        rows: visibleItems.map((item) => [item.sku, item.name, item.category ?? "", item.location ?? "", item.quantity, item.reorderLevel, item.unit, stockStatus(item)]) }],
      footerNote: "Orbit · Inventory",
    });
  }

  return (
    <div className="module-content ui-stack">
      <div className="module-intro">
        <div>
          <p className="module-description">
            Browse the component store by physical box. Stock balances and
            movement history are loaded from Orbit.
          </p>
        </div>

        <div className="module-actions">
          <button className="btn btn-secondary" onClick={exportCsv}>
            <Download size={15} /> Excel
          </button>
          <button className="btn btn-secondary" onClick={exportPdf}>
            <Download size={15} /> PDF
          </button>

          {canManage && (
            <button
              className="btn btn-primary"
              onClick={() => {
                if (stockScope === "other") {
                  startCreate("IT Equipment Store");
                  setForm((current) => ({
                    ...current,
                    stockType: "other",
                    otherLocation: "IT Equipment Store",
                  }));
                } else {
                  startCreate(
                    selectedBox !== "All" ? selectedBox : "Box 01"
                  );
                }
              }}
            >
              <Plus size={16} /> Add stock
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="module-note" role="alert">
          <AlertTriangle size={16} />
          <p>{error}</p>
        </div>
      )}

      {success && (
        <div className="module-note">
          <CheckCircle2 size={16} />
          <p>{success}</p>
          <button
            className="btn btn-secondary"
            onClick={() => setSuccess("")}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="module-kpis">
        <div className="mini-kpi">
          <span>Physical boxes</span>
          <b>20</b>
          <small>{boxCount} boxes currently contain components</small>
        </div>

        <div className="mini-kpi">
          <span>Other stock / assets</span>
          <b>{otherStockItems.length}</b>
          <small>Items not assigned to Box 01–Box 20</small>
        </div>

        <div className="mini-kpi">
          <span>Component types</span>
          <b>{activeItems.length}</b>
          <small>Active stock records</small>
        </div>

        <div className="mini-kpi">
          <span>Total stock quantity</span>
          <b>{totalUnits.toLocaleString("en-IN")}</b>
          <small>Units recorded in stock</small>
        </div>

        <div className="mini-kpi">
          <span>Low / out of stock</span>
          <b className={lowCount + outCount ? "attention-number" : ""}>
            {lowCount} / {outCount}
          </b>
          <small>Based on reorder levels</small>
        </div>
      </div>

      <section className="panel data-panel">
        <div className="data-toolbar stock-scope-toolbar">
          <div>
            <strong>Stock categories</strong>
            <p className="module-description">
              Manage components stored in boxes and other assets such as
              laptops, monitors and tools.
            </p>
          </div>

          <div className="data-tabs stock-scope-tabs">
            <button
              className={stockScope === "all" ? "data-tab-active" : ""}
              onClick={() => {
                setStockScope("all");
                setSelectedBox("All");
              }}
            >
              All stock <b>{activeItems.length}</b>
            </button>

            <button
              className={stockScope === "boxes" ? "data-tab-active" : ""}
              onClick={() => {
                setStockScope("boxes");
                setSelectedBox("All");
              }}
            >
              Box components <b>{boxStockItems.length}</b>
            </button>

            <button
              className={stockScope === "other" ? "data-tab-active" : ""}
              onClick={() => {
                setStockScope("other");
                setSelectedBox("All");
              }}
            >
              Other stock / Assets <b>{otherStockItems.length}</b>
            </button>
          </div>
        </div>
      </section>

      {stockScope !== "other" && (
        <section className="panel data-panel">
          <div className="data-toolbar box-selector-toolbar">
            <div>
              <strong>Box Inventory</strong>
              <p className="module-description">
                Choose a box number. Its component list will appear below.
              </p>
            </div>

            <div className="box-selector-controls">
              <label
                className="box-select-label"
                htmlFor="inventory-box-select"
              >
                Select storage box
              </label>

              <select
                id="inventory-box-select"
                className="box-select"
                value={selectedBox}
                onChange={(event) => setSelectedBox(event.target.value)}
              >
                <option value="All">All boxes / components</option>
                {BOXES.map((box) => (
                  <option key={box.id} value={box.id}>
                    {box.label}
                  </option>
                ))}
              </select>

              <button
                className={`btn ${
                  selectedBox === "All" ? "btn-primary" : "btn-secondary"
                }`}
                onClick={() => setSelectedBox("All")}
              >
                Show all
              </button>
            </div>
          </div>

          <div className="box-inventory-grid">
            {BOXES.map((box, index) => {
              const contents = activeItems.filter(
                (item) =>
                  (item.location || "").toLowerCase() ===
                  box.id.toLowerCase()
              );

              const quantity = contents.reduce(
                (sum, item) => sum + item.quantity,
                0
              );

              const low = contents.filter(
                (item) => item.quantity <= item.reorderLevel
              ).length;

              const active = selectedBox === box.id;

              return (
                <button
                  key={box.id}
                  type="button"
                  className={`box-inventory-card ${
                    active ? "is-selected" : ""
                  }`}
                  onClick={() => setSelectedBox(box.id)}
                >
                  <span className="box-card-top">
                    <Boxes size={18} />
                    <small>{String(index + 1).padStart(2, "0")}</small>
                  </span>

                  <strong>{box.label}</strong>
                  <span>{contents.length} component types</span>

                  <span className="box-card-quantity">
                    {quantity.toLocaleString("en-IN")} <small>units</small>
                  </span>

                  <span className="box-card-foot">
                    <span>
                      {low ? `${low} low stock` : "Stock status healthy"}
                    </span>
                    <span>
                      {active ? "Viewing contents" : "View components →"}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <section className="panel data-panel">
        <div className="data-toolbar">
          <div>
            <strong>
              {stockScope === "other"
                ? "Other stock and assets"
                : selectedBox === "All"
                  ? "All components"
                  : `${selectedBox} · Components`}
            </strong>

            <p className="module-description">
              {stockScope === "other"
                ? "Laptops, monitors, tools and other stock that are not stored in Box 01–Box 20."
                : selectedBox === "All"
                  ? "Search across all 20 storage boxes."
                  : `Components assigned to ${selectedBox}.`}
            </p>
          </div>

          {canManage && (
            <button
              className="btn btn-primary"
              onClick={() => {
                if (stockScope === "other") {
                  startCreate("IT Equipment Store");
                } else if (selectedBox !== "All") {
                  startCreate(selectedBox);
                } else {
                  startCreate("Box 01");
                }

                if (stockScope === "other") {
                  setForm((current) => ({
                    ...current,
                    stockType: "other",
                    otherLocation: "IT Equipment Store",
                  }));
                }
              }}
            >
              <Plus size={14} />
              {stockScope === "other"
                ? "Add asset / stock"
                : selectedBox !== "All"
                  ? `Add to ${selectedBox}`
                  : "Add component"}
            </button>
          )}
        </div>

        <div className="data-toolbar">
          <div className="data-tabs">
            {["All", "In stock", "Low stock", "Out of stock"].map((tab) => (
              <button
                key={tab}
                className={statusFilter === tab ? "data-tab-active" : ""}
                onClick={() => setStatusFilter(tab)}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="data-tools">
            <label className="table-search">
              <Search size={15} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search component, SKU..."
              />
            </label>
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Component / SKU</th>
                <th>Category</th>
                <th>Box</th>
                <th>Total quantity</th>
                <th>Reorder level</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {visibleItems.map((item) => {
                const status = stockStatus(item);

                return (
                  <tr key={item.id}>
                    <td>
                      <div className="record-name">{item.name}</div>
                      <small>{item.sku}</small>
                    </td>

                    <td>{item.category || "Uncategorised"}</td>
                    <td>{item.location || "Unassigned"}</td>

                    <td>
                      <strong>{item.quantity}</strong>{" "}
                      <small>{item.unit}</small>
                    </td>

                    <td>
                      {item.reorderLevel} {item.unit}
                    </td>

                    <td>
                      <span
                        className={`status-badge status-${status
                          .toLowerCase()
                          .replaceAll(" ", "-")}`}
                      >
                        <i />
                        {status}
                      </span>
                    </td>

                    <td>
                      <div className="inventory-row-actions">
                        {/* All roles can view stock details. */}
                        <button
                          className="btn btn-secondary"
                          title="View details"
                          onClick={() => setDetailsItem(item)}
                        >
                          <Eye size={14} />
                        </button>

                        {/* All roles can view movement history. */}
                        <button
                          className="btn btn-secondary"
                          title="Movement history"
                          onClick={() => void openHistory(item)}
                        >
                          <History size={14} />
                        </button>

                        {/* Only Owner and Admin can edit stock. */}
                        {canManage && (
                          <button
                            className="btn btn-secondary"
                            title="Edit component"
                            onClick={() => startEdit(item)}
                          >
                            <Pencil size={14} />
                          </button>
                        )}

                        {/* Only Owner and Admin can adjust stock. */}
                        {canManage && (
                          <button
                            className="btn btn-secondary"
                            title="Adjust stock"
                            onClick={() => {
                              setAdjustItem(item);
                              setAdjustment({
                                change: "",
                                note: "",
                              });
                            }}
                          >
                            <ArrowDownUp size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {!loading && visibleItems.length === 0 && (
            <div className="no-results">
              <Package size={24} />

              <b>
                {selectedBox === "All"
                  ? "No components found"
                  : `${selectedBox} has no components assigned yet`}
              </b>

              <span>
                {selectedBox === "All"
                  ? "Try another search or filter."
                  : "Add a component to this box, or edit an existing component and set its Storage box to this box number."}
              </span>
            </div>
          )}

          {loading && (
            <div className="no-results">Loading inventory…</div>
          )}
        </div>

        <div className="table-footer">
          <span>
            Showing <b>{visibleItems.length}</b> of{" "}
            <b>{activeItems.length}</b> components
          </span>
          <span>Live data from Orbit stock APIs</span>
        </div>
      </section>

      <section className="panel data-panel">
        <div className="data-toolbar">
          <div>
            <strong>Recent stock movements</strong>
            <p className="module-description">
              Existing stock movement history from Orbit.
            </p>
          </div>

          <span className="status-badge">
            {movements.length} records loaded
          </span>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Component</th>
                <th>Movement</th>
                <th>Quantity change</th>
                <th>Balance after</th>
                <th>Reason / note</th>
              </tr>
            </thead>

            <tbody>
              {movements.slice(0, 12).map((movement) => (
                <tr key={movement.id}>
                  <td>{formatDate(movement.createdAt)}</td>
                  <td>
                    {movement.item?.name || movement.stockItemId}
                  </td>
                  <td>{movement.type}</td>
                  <td>
                    {movement.quantity > 0
                      ? `+${movement.quantity}`
                      : movement.quantity}
                  </td>
                  <td>{movement.balanceAfter}</td>
                  <td>{movement.note || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {!loading && movements.length === 0 && (
            <div className="no-results">
              <History size={22} />
              <b>No movement records</b>
            </div>
          )}
        </div>
      </section>

      <div className="module-note">
        <ClipboardList size={16} />
        <p>
          <b>Employee issues and returns:</b> use the existing{" "}
          <a href="/inventory/requests">Inventory Requests</a> workflow for now.
          Direct employee custody tracking and separate partial-return records
          require the additional backend work described in the implementation
          plan.
        </p>
      </div>

      {showForm && canManage && (
        <div
          className="modal-backdrop"
          onMouseDown={() => setShowForm(false)}
        >
          <div
            className="create-modal"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-title">
              <div>
                <span className="eyebrow">BOX INVENTORY</span>
                <h2>{editing ? "Edit component" : "Add component"}</h2>
              </div>

              <button
                className="icon-button"
                onClick={() => setShowForm(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="vendor-form-grid">
              <label className="form-field">
                <span>Component name *</span>
                <input
                  value={form.name}
                  onChange={(event) =>
                    setForm({ ...form, name: event.target.value })
                  }
                />
              </label>

              <label className="form-field">
                <span>SKU *</span>
                <input
                  value={form.sku}
                  onChange={(event) =>
                    setForm({ ...form, sku: event.target.value })
                  }
                />
              </label>

              <label className="form-field">
                <span>Category</span>
                <input
                  value={form.category}
                  onChange={(event) =>
                    setForm({ ...form, category: event.target.value })
                  }
                  placeholder="Sensors, Microcontrollers…"
                />
              </label>

              <label className="form-field">
                <span>Unit</span>
                <select
                  value={form.unit}
                  onChange={(event) =>
                    setForm({ ...form, unit: event.target.value })
                  }
                >
                  <option value="pcs">Pieces</option>
                  <option value="sets">Sets</option>
                  <option value="meters">Meters</option>
                  <option value="rolls">Rolls</option>
                  <option value="kg">Kilograms</option>
                </select>
              </label>

              <label className="form-field">
                <span>Stock storage type *</span>
                <select
                  value={form.stockType}
                  onChange={(event) =>
                    setForm({ ...form, stockType: event.target.value })
                  }
                >
                  <option value="box">Stored in a physical box</option>
                  <option value="other">
                    Other stock / Asset (not in a box)
                  </option>
                </select>
              </label>

              {form.stockType === "box" ? (
                <label className="form-field">
                  <span>Storage box *</span>
                  <select
                    value={form.location}
                    onChange={(event) =>
                      setForm({ ...form, location: event.target.value })
                    }
                  >
                    {BOXES.map((box) => (
                      <option key={box.id} value={box.id}>
                        {box.label}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <label className="form-field">
                  <span>Storage location *</span>
                  <input
                    value={form.otherLocation}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        otherLocation: event.target.value,
                      })
                    }
                    placeholder="e.g. IT Equipment Store, Office Room 2"
                  />
                </label>
              )}

              <label className="form-field">
                <span>Minimum stock level</span>
                <input
                  type="number"
                  min="0"
                  value={form.reorderLevel}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      reorderLevel: event.target.value,
                    })
                  }
                />
              </label>

              {!editing && (
                <label className="form-field">
                  <span>Opening quantity</span>
                  <input
                    type="number"
                    min="0"
                    value={form.openingQuantity}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        openingQuantity: event.target.value,
                      })
                    }
                  />
                </label>
              )}
            </div>

            <div className="modal-actions">
              <button
                className="btn btn-secondary"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>

              <button
                className="btn btn-primary"
                disabled={busy}
                onClick={() => void saveItem()}
              >
                {busy
                  ? "Saving…"
                  : editing
                    ? "Save changes"
                    : "Add component"}
              </button>
            </div>
          </div>
        </div>
      )}

      {adjustItem && canManage && (
        <div
          className="modal-backdrop"
          onMouseDown={() => setAdjustItem(null)}
        >
          <div
            className="create-modal"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-title">
              <div>
                <span className="eyebrow">STOCK MOVEMENT</span>
                <h2>Adjust {adjustItem.name}</h2>
              </div>

              <button
                className="icon-button"
                onClick={() => setAdjustItem(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <p className="module-description">
              Current physical quantity:{" "}
              <b>
                {adjustItem.quantity} {adjustItem.unit}
              </b>
              . Use a positive number to add stock and a negative number to
              remove stock.
            </p>

            <label className="form-field">
              <span>Quantity change *</span>
              <input
                type="number"
                step="1"
                value={adjustment.change}
                onChange={(event) =>
                  setAdjustment({
                    ...adjustment,
                    change: event.target.value,
                  })
                }
                placeholder="e.g. 5 or -2"
              />
            </label>

            <label className="form-field">
              <span>Reason *</span>
              <textarea
                value={adjustment.note}
                onChange={(event) =>
                  setAdjustment({
                    ...adjustment,
                    note: event.target.value,
                  })
                }
                placeholder="Explain the stock adjustment"
              />
            </label>

            <div className="modal-actions">
              <button
                className="btn btn-secondary"
                onClick={() => setAdjustItem(null)}
              >
                Cancel
              </button>

              <button
                className="btn btn-primary"
                disabled={busy}
                onClick={() => void saveAdjustment()}
              >
                {busy ? "Saving…" : "Record adjustment"}
              </button>
            </div>
          </div>
        </div>
      )}

      {detailsItem && (
        <div
          className="modal-backdrop"
          onMouseDown={() => setDetailsItem(null)}
        >
          <div
            className="create-modal"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-title">
              <div>
                <span className="eyebrow">COMPONENT DETAILS</span>
                <h2>{detailsItem.name}</h2>
              </div>

              <button
                className="icon-button"
                onClick={() => setDetailsItem(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="approval-details">
              <div>
                <span>SKU</span>
                <b>{detailsItem.sku}</b>
              </div>

              <div>
                <span>Category</span>
                <b>{detailsItem.category || "—"}</b>
              </div>

              <div>
                <span>Box</span>
                <b>{detailsItem.location || "Unassigned"}</b>
              </div>

              <div>
                <span>Total physical stock</span>
                <b>
                  {detailsItem.quantity} {detailsItem.unit}
                </b>
              </div>

              <div>
                <span>Minimum stock</span>
                <b>
                  {detailsItem.reorderLevel} {detailsItem.unit}
                </b>
              </div>

              <div>
                <span>Status</span>
                <b>{stockStatus(detailsItem)}</b>
              </div>

              <div>
                <span>Last updated</span>
                <b>{formatDate(detailsItem.updatedAt)}</b>
              </div>
            </div>

            <div className="modal-actions">
              <button
                className="btn btn-secondary"
                onClick={() => setDetailsItem(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {historyItem && (
        <div
          className="modal-backdrop"
          onMouseDown={() => setHistoryItem(null)}
        >
          <div
            className="create-modal"
            style={{ width: "min(760px, 100%)" }}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-title">
              <div>
                <span className="eyebrow">AUDIT HISTORY</span>
                <h2>{historyItem.name}</h2>
              </div>

              <button
                className="icon-button"
                onClick={() => setHistoryItem(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Quantity</th>
                    <th>Balance after</th>
                    <th>Note</th>
                  </tr>
                </thead>

                <tbody>
                  {historyRows.map((row) => (
                    <tr key={row.id}>
                      <td>{formatDate(row.createdAt)}</td>
                      <td>{row.type}</td>
                      <td>
                        {row.quantity > 0
                          ? `+${row.quantity}`
                          : row.quantity}
                      </td>
                      <td>{row.balanceAfter}</td>
                      <td>{row.note || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {historyRows.length === 0 && (
                <div className="no-results">
                  No movement history found.
                </div>
              )}
            </div>

            <div className="modal-actions">
              <button
                className="btn btn-primary"
                onClick={() => setHistoryItem(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .stock-scope-toolbar {
          align-items: center;
          flex-wrap: wrap;
        }

        .stock-scope-tabs {
          display: flex;
          gap: 6px;
          flex-wrap: wrap;
        }

        .stock-scope-tabs button {
          white-space: nowrap;
        }

        .box-selector-toolbar {
          align-items: center;
        }

        .box-selector-controls {
          display: flex;
          align-items: center;
          gap: 9px;
          flex-wrap: wrap;
        }

        .box-select-label {
          font-size: 11px;
          color: var(--muted);
          font-weight: 600;
        }

        .box-select {
          min-width: 190px;
          border: 1px solid var(--line);
          border-radius: 8px;
          padding: 9px 12px;
          background: var(--surface);
          color: var(--ink);
          font: inherit;
        }

        .box-inventory-grid {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 10px;
          padding: 14px;
        }

        .box-inventory-card {
          border: 1px solid var(--line);
          border-radius: 10px;
          background: var(--surface);
          color: var(--ink);
          padding: 13px;
          text-align: left;
          display: flex;
          flex-direction: column;
          gap: 7px;
          cursor: pointer;
          min-width: 0;
          transition: border-color 0.15s, transform 0.15s;
        }

        .box-inventory-card:hover {
          border-color: var(--brand);
          transform: translateY(-1px);
        }

        .box-inventory-card.is-selected {
          border: 1.5px solid var(--brand);
          background: var(--mint);
        }

        .box-card-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          color: var(--brand);
        }

        .box-card-top small {
          font-size: 10px;
          color: var(--muted);
        }

        .box-inventory-card strong {
          font-size: 13px;
        }

        .box-inventory-card > span:not(.box-card-top):not(.box-card-foot) {
          font-size: 10px;
          color: var(--muted);
        }

        .box-card-quantity {
          font-size: 20px !important;
          font-weight: 750;
          color: var(--ink) !important;
        }

        .box-card-quantity small {
          font-size: 10px;
          font-weight: 500;
          color: var(--muted);
        }

        .box-card-foot {
          display: flex;
          justify-content: space-between;
          gap: 6px;
          font-size: 9px;
          color: var(--muted);
          flex-wrap: wrap;
        }

        .inventory-row-actions {
          display: flex;
          gap: 5px;
        }

        @media (max-width: 1100px) {
          .box-inventory-grid {
            grid-template-columns: repeat(4, minmax(0, 1fr));
          }
        }

        @media (max-width: 760px) {
          .box-inventory-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .box-selector-controls {
            width: 100%;
          }

          .box-select {
            flex: 1;
            min-width: 140px;
          }
        }
      `}</style>
    </div>
  );
}
