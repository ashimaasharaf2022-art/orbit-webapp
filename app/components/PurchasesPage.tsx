

'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Download,
  SlidersHorizontal,
  MoreHorizontal,
  ShoppingCart,
  FileText,
  X,
  Trash2,
  Eye,
  Package,
} from 'lucide-react';

type Vendor = {
  id: string;
  vendorCode: string;
  name: string;
  status: string;
};

type PurchaseItem = {
  id: string;
  name: string;
  sku: string;
  quantity: number;
  unitPrice: number;
};

type PurchaseOrder = {
  id: string;
  poNumber: string;
  vendorId: string;
  vendor: string;
  date: string;
  expectedDate: string;
  expectedDateISO: string;
  amount: number;
  status:
    | 'Draft'
    | 'Pending Approval'
    | 'Approved'
    | 'Ordered'
    | 'Received'
    | 'Rejected';
  items?: PurchaseItem[];
  notes?: string;
  gstEnabled?: boolean;
  gstRate?: number;
  subtotal?: number;
  gstAmount?: number;
};

const statuses = [
  'All',
  'Draft',
  'Pending Approval',
  'Approved',
  'Ordered',
  'Received',
  'Rejected',
];

const statusClass = (status: string) =>
  status.toLowerCase().replaceAll(' ', '-');

const money = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);

const emptyItem = (): PurchaseItem => ({
  id: `${Date.now()}-${Math.random()}`,
  name: '',
  sku: '',
  quantity: 1,
  unitPrice: 0,
});

function formatDate(value: string | Date) {
  return new Date(value).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function mapPurchaseOrder(order: any): PurchaseOrder {
  return {
    id: order.id,
    poNumber: order.poNumber,
    vendorId: order.vendorId,
    vendor: order.vendor?.name ?? 'Unknown Vendor',
    date: formatDate(order.orderDate),
    expectedDate: formatDate(order.expectedDate),
    expectedDateISO: new Date(order.expectedDate)
      .toISOString()
      .split('T')[0],
    amount: Number(order.totalAmount),
    status: order.status,
    notes: order.notes ?? '',
    gstEnabled: order.gstEnabled,
    gstRate: Number(order.gstRate),
    subtotal: Number(order.subtotal),
    gstAmount: Number(order.gstAmount),
    items: (order.items ?? []).map((item: any) => ({
      id: item.id,
      name: item.name,
      sku: item.sku ?? '',
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
    })),
  };
}

export default function PurchaseOrdersPage({ role }: { role: "owner" | "admin" | "hr" | "employee" }) {
  const canManage = role === "owner" || role === "admin";
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState('');

  async function loadPurchaseData() {
    try {
      setLoading(true);
      setApiError('');

      const [vendorsResponse, ordersResponse] = await Promise.all([
        fetch('/api/vendors'),
        fetch('/api/purchase-orders'),
      ]);

      if (!vendorsResponse.ok || !ordersResponse.ok) {
        throw new Error('Failed to load vendors or purchase orders.');
      }

      const vendorsData: Vendor[] = await vendorsResponse.json();
      const ordersData = await ordersResponse.json();

      setVendors(vendorsData);
      setOrders(ordersData.map(mapPurchaseOrder));
    } catch (error) {
      console.error('Purchase Orders loading error:', error);
      setApiError(
        error instanceof Error ? error.message : 'Unable to load purchase orders.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPurchaseData();
  }, []);
  const [search, setSearch] = useState('');
  const [activeStatus, setActiveStatus] = useState('All');
  const [showCreate, setShowCreate] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedOrder, setSelectedOrder] =
    useState<PurchaseOrder | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);

  const [vendor, setVendor] = useState('');
  const [expectedDate, setExpectedDate] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<PurchaseItem[]>([emptyItem()]);
  const [gstEnabled, setGstEnabled] = useState(false);
  const [gstRate, setGstRate] = useState(18);

  const subtotal = items.reduce(
    (total, item) =>
      total + item.quantity * item.unitPrice,
    0
  );
  const gstAmount = gstEnabled ? (subtotal * gstRate) / 100 : 0;
  const grandTotal = subtotal + gstAmount;

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const term = search.toLowerCase();

      const matchesSearch =
        order.poNumber.toLowerCase().includes(term) ||
        order.id.toLowerCase().includes(term) ||
        order.vendor.toLowerCase().includes(term);

      const matchesStatus =
        activeStatus === 'All' || order.status === activeStatus;

      return matchesSearch && matchesStatus;
    });
  }, [orders, search, activeStatus]);

  const pendingCount = orders.filter(
    (order) => order.status === 'Pending Approval'
  ).length;

  const approvedCount = orders.filter(
    (order) =>
      order.status === 'Approved' || order.status === 'Ordered'
  ).length;

  const totalValue = orders.reduce(
    (total, order) => total + order.amount,
    0
  );

  function updateItem(
    id: string,
    field: keyof PurchaseItem,
    value: string | number
  ) {
    setItems((current) =>
      current.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      )
    );
  }

  function addItem() {
    setItems((current) => [...current, emptyItem()]);
  }

  function removeItem(id: string) {
    setItems((current) =>
      current.length > 1
        ? current.filter((item) => item.id !== id)
        : current
    );
  }

  function resetForm() {
    setVendor('');
    setExpectedDate('');
    setNotes('');
    setItems([emptyItem()]);
    setGstEnabled(false);
    setGstRate(18);
    setEditingOrderId(null);
  }

  function startEdit(order: PurchaseOrder) {
    if (!canManage) return;
    if (order.status !== 'Draft' && order.status !== 'Rejected') {
      alert('Only Draft or Rejected purchase orders can be edited.');
      return;
    }

    setEditingOrderId(order.id);
    setVendor(order.vendorId);
    setExpectedDate(order.expectedDateISO || '');
    setNotes(order.notes || '');
    setItems(
      order.items?.length
        ? order.items.map((item) => ({ ...item }))
        : [emptyItem()]
    );
    setGstEnabled(order.gstEnabled ?? false);
    setGstRate(order.gstRate ?? 18);
    setOpenMenuId(null);
    setSelectedOrder(null);
    setShowCreate(true);
  }

  async function changeOrderStatus(
    order: PurchaseOrder,
    status: PurchaseOrder['status']
  ) {
    if (!canManage) return;
    try {
      const response = await fetch(`/api/purchase-orders/${order.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          result.message || 'Failed to update purchase order status.'
        );
      }

      await loadPurchaseData();

      setSelectedOrder((current) =>
        current?.id === order.id
          ? { ...current, status }
          : current
      );

      setOpenMenuId(null);
      alert(result.message || 'Purchase order status updated successfully.');
    } catch (error) {
      console.error('Purchase order status update error:', error);

      alert(
        error instanceof Error
          ? error.message
          : 'Could not update purchase order status.'
      );
    }
  }

  function deleteOrder(order: PurchaseOrder) {
    if (!canManage) return;
    if (order.status !== 'Draft' && order.status !== 'Rejected') {
      alert('Only Draft or Rejected purchase orders can be deleted.');
      return;
    }
    if (!window.confirm(`Delete purchase order ${order.poNumber || order.id}? This cannot be undone.`)) return;
    (async () => {
      try {
        const response = await fetch(`/api/purchase-orders/${order.id}`, {
          method: 'DELETE',
        });
        if (!response.ok) {
          const result = await response.json().catch(() => ({}));
          throw new Error(result.message || 'Failed to delete purchase order.');
        }
        await loadPurchaseData();
        setOpenMenuId(null);
      } catch (error) {
        alert(error instanceof Error ? error.message : 'Could not delete purchase order.');
      }
    })();
  }

  async function createOrder() {
    if (!canManage) return;
    if (!vendor || !expectedDate) {
      alert('Please select a vendor and expected delivery date.');
      return;
    }

    if (items.some((item) => !item.name.trim())) {
      alert('Please enter the name of every purchase item.');
      return;
    }

    if (
      gstEnabled &&
      (!Number.isFinite(gstRate) || gstRate < 0 || gstRate > 100)
    ) {
      alert('Please enter a GST rate between 0 and 100%.');
      return;
    }

    if (
      items.some(
        (item) =>
          !Number.isInteger(item.quantity) ||
          item.quantity <= 0 ||
          !Number.isFinite(item.unitPrice) ||
          item.unitPrice <= 0
      )
    ) {
      alert('Each item must have a valid quantity and unit price.');
      return;
    }

    const payload = {
      vendorId: vendor,
      expectedDate,
      subtotal,
      gstEnabled,
      gstRate: gstEnabled ? gstRate : 0,
      gstAmount,
      totalAmount: grandTotal,
      notes: notes.trim(),
      items: items.map((item) => ({
        name: item.name.trim(),
        sku: item.sku.trim() || null,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        totalPrice: item.quantity * item.unitPrice,
      })),
    };

    try {
      const response = await fetch(
        editingOrderId
          ? `/api/purchase-orders/${editingOrderId}`
          : '/api/purchase-orders',
        {
          method: editingOrderId ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.message || 'Failed to save purchase order.');
      }

      await loadPurchaseData();
      resetForm();
      setShowCreate(false);
    } catch (error) {
      console.error('Save purchase order error:', error);
      alert(error instanceof Error ? error.message : 'Could not save purchase order.');
    }
  }

  function exportOrders() {
    const header = [
      'PO Number',
      'Vendor',
      'Date',
      'Expected Date',
      'Amount',
      'Status',
      'Items',
      'Notes',
    ];

    const csvRows = orders.map((order) => [
      order.id,
      order.vendor,
      order.date,
      order.expectedDate,
      order.amount,
      order.status,
      order.items?.map(
        (item) =>
          `${item.name} (${item.sku}) x ${item.quantity}`
      ).join('; ') ?? '',
      order.notes ?? '',
    ]);

    const csv = [header, ...csvRows]
      .map((row) =>
        row
          .map((value) =>
            `"${String(value).replaceAll('"', '""')}"`
          )
          .join(',')
      )
      .join('\n');

    const blob = new Blob([csv], {
      type: 'text/csv;charset=utf-8;',
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = 'purchase-orders.csv';
    link.click();

    URL.revokeObjectURL(url);
  }

  function printOrder(order: PurchaseOrder) {
    const itemRows = order.items?.length
      ? order.items.map((item) => `
          <tr>
            <td>${escapeHtml(item.name)}</td>
            <td>${escapeHtml(item.sku || '-')}</td>
            <td>${item.quantity}</td>
            <td>${money(item.unitPrice)}</td>
            <td>${money(item.quantity * item.unitPrice)}</td>
          </tr>
        `).join('')
      : '<tr><td colspan="5">Item details are unavailable for this older demo order.</td></tr>';

    const printWindow = window.open('', '_blank');

    if (!printWindow) {
      alert('Please allow pop-ups to print this purchase order.');
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>${escapeHtml(order.id)}</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            padding: 40px;
            color: #18343b;
          }
          h1 { color: #0e7480; }
          .meta { margin: 25px 0; line-height: 1.9; }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 25px;
          }
          th, td {
            border: 1px solid #dce5e7;
            padding: 12px;
            text-align: left;
          }
          th { background: #f1f7f7; }
          .total {
            text-align: right;
            margin-top: 25px;
            font-size: 20px;
            font-weight: bold;
          }
          .notes { margin-top: 30px; }
        </style>
      </head>
      <body>
        <h1>EDUBOTICS GLOBAL</h1>
        <h2>Purchase Order</h2>
        <div class="meta">
          <b>PO Number:</b> ${escapeHtml(order.id)}<br>
          <b>Vendor:</b> ${escapeHtml(order.vendor)}<br>
          <b>Order Date:</b> ${escapeHtml(order.date)}<br>
          <b>Expected Delivery:</b> ${escapeHtml(order.expectedDate)}<br>
          <b>Status:</b> ${escapeHtml(order.status)}
        </div>
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>SKU</th>
              <th>Quantity</th>
              <th>Unit Price</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>${itemRows}</tbody>
        </table>
        <div class="total">Order Total: ${money(order.amount)}</div>
        <div class="notes">
          <b>Notes:</b> ${escapeHtml(order.notes || 'None')}
        </div>
        <script>
          window.onload = () => window.print();
        </script>
      </body>
      </html>
    `);

    printWindow.document.close();
  }

  function escapeHtml(value: string) {
    return value.replace(/[&<>"']/g, (character) => {
      const entities: Record<string, string> = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      };
      return entities[character];
    });
  }

  return (
    <div className="module-content">
      <style jsx>{`
        .dropdown-action {
          display: flex;
          align-items: center;
          gap: 9px;
          width: 100%;
          padding: 9px 10px;
          border: 0;
          border-radius: 7px;
          background: transparent;
          color: var(--text);
          text-align: left;
          font: inherit;
          font-size: 12px;
          cursor: pointer;
        }
        .dropdown-action:hover {
          background: var(--surface-alt);
        }
      `}</style>
      {/* Page introduction */}
      <div className="module-intro">
        <div>
          <p className="module-description">
            Create, manage and track purchase orders across your vendors.
          </p>
        </div>

        <div className="module-actions">
          <button className="btn btn-secondary" onClick={exportOrders}>
            <Download size={15} /> Export
          </button>

          {canManage && (
            <button
              className="btn btn-primary"
              onClick={() => { resetForm(); setShowCreate(true); }}
            >
              <Plus size={16} /> New Purchase Order
            </button>
          )}
        </div>
      </div>

      {/* Summary cards */}
      <div className="module-kpis">
        <div className="mini-kpi">
          <span>Total Purchase Orders</span>
          <b>{orders.length}</b>
          <small>All recorded orders</small>
        </div>

        <div className="mini-kpi">
          <span>Pending Approval</span>
          <b className="attention-number">{pendingCount}</b>
          <small>Waiting for approval</small>
        </div>

        <div className="mini-kpi">
          <span>Approved / Ordered</span>
          <b>{approvedCount}</b>
          <small>Orders progressing</small>
        </div>

        <div className="mini-kpi">
          <span>Total Order Value</span>
          <b>{money(totalValue)}</b>
          <small>Across all recorded orders</small>
        </div>
      </div>

      {/* Purchase order table */}
      {apiError && <div className="module-note"><p>{apiError}</p></div>}
      {loading && <div className="module-note"><p>Loading purchase orders...</p></div>}
      <div className="panel data-panel">
        <div className="data-toolbar">
          <div className="data-tabs">
            {statuses.map((status) => (
              <button
                key={status}
                className={
                  activeStatus === status ? 'data-tab-active' : ''
                }
                onClick={() => setActiveStatus(status)}
              >
                {status}
                {status === 'All' && <span>{orders.length}</span>}
              </button>
            ))}
          </div>

          <div className="data-tools">
            <label className="table-search">
              <Search size={15} />
              <input
                placeholder="Search PO number or vendor..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>

            <button
              className={`btn btn-secondary filter-button ${
                showFilters ? 'filter-active' : ''
              }`}
              onClick={() => setShowFilters(!showFilters)}
            >
              <SlidersHorizontal size={15} /> Filter
            </button>
          </div>
        </div>

        {showFilters && (
          <div className="filter-info">
            <SlidersHorizontal size={14} />
            Select a status tab above to filter purchase orders.
          </div>
        )}

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>PO Number</th>
                <th>Vendor</th>
                <th>Order Date</th>
                <th>Expected Delivery</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredOrders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <div className="record-name">{order.poNumber || order.id}</div>
                  </td>

                  <td>
                    <span className="owner-cell">
                      <i>{order.vendor.slice(0, 2).toUpperCase()}</i>
                      {order.vendor}
                    </span>
                  </td>

                  <td>{order.date}</td>
                  <td>{order.expectedDate}</td>

                  <td className="amount-cell">
                    {money(order.amount)}
                  </td>

                  <td>
                    <span
                      className={`status-badge status-${statusClass(
                        order.status
                      )}`}
                    >
                      <i />
                      {order.status}
                    </span>
                  </td>

                  <td>
                    <div style={{ position: 'relative', display: 'inline-block' }}>
                      <button
                        className="row-more"
                        aria-label={`Actions for ${order.poNumber || order.id}`}
                        aria-expanded={openMenuId === order.id}
                        onClick={() => setOpenMenuId(openMenuId === order.id ? null : order.id)}
                      >
                        <MoreHorizontal size={17} />
                      </button>
                      {openMenuId === order.id && (
                        <div
                          style={{
                            position: 'absolute',
                            right: 0,
                            top: 'calc(100% + 6px)',
                            zIndex: 30,
                            minWidth: 180,
                            padding: 6,
                            border: '1px solid var(--border)',
                            borderRadius: 10,
                            background: 'var(--surface)',
                            boxShadow: '0 12px 30px rgba(0,0,0,.14)',
                          }}
                        >
                          <button className="dropdown-action" onClick={() => {
                            setSelectedOrder(order);
                            setOpenMenuId(null);
                          }}><Eye size={14} /> View details</button>
                          {canManage && (order.status === 'Draft' || order.status === 'Rejected') && (
                            <>
                              <button className="dropdown-action" onClick={() => startEdit(order)}>
                                <FileText size={14} /> Edit order
                              </button>
                              {order.status === 'Draft' && (
                                <button className="dropdown-action" onClick={() => {
                                  if (window.confirm(`Submit ${order.poNumber || order.id} for approval?`)) {
                                    changeOrderStatus(order, 'Pending Approval');
                                  } else {
                                    setOpenMenuId(null);
                                  }
                                }}>Submit for approval</button>
                              )}
                              <button className="dropdown-action" style={{ color: '#c2410c' }} onClick={() => deleteOrder(order)}>
                                <Trash2 size={14} /> Delete order
                              </button>
                            </>
                          )}
                          {canManage && order.status === 'Approved' && (
                            <button className="dropdown-action" onClick={() => {
                              if (window.confirm(`Mark ${order.poNumber || order.id} as Ordered?`)) changeOrderStatus(order, 'Ordered');
                            }}>Mark as ordered</button>
                          )}
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredOrders.length === 0 && (
            <div className="no-results">
              <ShoppingCart size={25} />
              <b>No purchase orders found</b>
              <span>Try another search or status filter.</span>
            </div>
          )}
        </div>

        <div className="table-footer">
          <span>
            Showing <b>{filteredOrders.length}</b> of{' '}
            <b>{orders.length}</b> orders
          </span>
          <span>Connected to PostgreSQL</span>
        </div>
      </div>

      <div className="module-note">
        <span><FileText size={14} /></span>
        <p>
          <b>Purchase workflow:</b> Create an order → Submit for approval →
          Approve → Record delivery → Generate vendor bill → Record payment.
        </p>
      </div>

      {/* Create Purchase Order Modal */}
      {showCreate && (
        <div
          className="modal-backdrop"
          onMouseDown={() => setShowCreate(false)}
        >
          <div
            className="create-modal"
            style={{ width: 'min(850px, 100%)' }}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-title">
              <div>
                <span className="eyebrow">PURCHASE MANAGEMENT</span>
                <h2>{editingOrderId ? 'Edit Purchase Order' : 'New Purchase Order'}</h2>
              </div>

              <button
                className="icon-button"
                aria-label="Close"
                onClick={() => setShowCreate(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="vendor-form-grid">
              <label className="form-field">
                <span>Vendor Name *</span>
                <select
                  value={vendor}
                  onChange={(event) => setVendor(event.target.value)}
                  required
                >
                  <option value="">Select a vendor</option>
                  {vendors
                    .filter((item) => item.status === 'Active')
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} ({item.vendorCode})
                      </option>
                    ))}
                </select>
              </label>

              <label className="form-field">
                <span>Expected Delivery Date *</span>
                <input
                  type="date"
                  value={expectedDate}
                  onChange={(event) =>
                    setExpectedDate(event.target.value)
                  }
                />
              </label>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: 24,
                marginBottom: 12,
                gap: 12,
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: 15 }}>
                  Purchase Items
                </h3>
                <small style={{ color: 'var(--text-muted)' }}>
                  Add the products and quantities you want to purchase.
                </small>
              </div>

              <button
                className="btn btn-secondary"
                onClick={addItem}
                type="button"
              >
                <Plus size={14} /> Add Item
              </button>
            </div>

            <div
              style={{
                overflowX: 'auto',
                border: '1px solid var(--border)',
                borderRadius: 10,
              }}
            >
              <table
                style={{
                  width: '100%',
                  minWidth: 650,
                  borderCollapse: 'collapse',
                  fontSize: 12,
                }}
              >
                <thead>
                  <tr style={{ background: 'var(--surface-alt)' }}>
                    {[
                      'Item Name',
                      'SKU / Code',
                      'Quantity',
                      'Unit Price (₹)',
                      'Line Total',
                      '',
                    ].map((heading) => (
                      <th
                        key={heading}
                        style={{
                          padding: 11,
                          textAlign: 'left',
                          borderBottom: '1px solid var(--border)',
                          color: 'var(--text-muted)',
                          fontWeight: 600,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td style={{ padding: 7 }}>
                        <input
                          value={item.name}
                          onChange={(event) =>
                            updateItem(item.id, 'name', event.target.value)
                          }
                          placeholder="e.g. ESP32 Board"
                          style={lineInputStyle}
                        />
                      </td>

                      <td style={{ padding: 7 }}>
                        <input
                          value={item.sku}
                          onChange={(event) =>
                            updateItem(item.id, 'sku', event.target.value)
                          }
                          placeholder="SKU code"
                          style={lineInputStyle}
                        />
                      </td>

                      <td style={{ padding: 7 }}>
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(event) =>
                            updateItem(
                              item.id,
                              'quantity',
                              Number(event.target.value)
                            )
                          }
                          style={{ ...lineInputStyle, width: 75 }}
                        />
                      </td>

                      <td style={{ padding: 7 }}>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.unitPrice || ''}
                          onChange={(event) =>
                            updateItem(
                              item.id,
                              'unitPrice',
                              Number(event.target.value)
                            )
                          }
                          placeholder="0.00"
                          style={{ ...lineInputStyle, width: 110 }}
                        />
                      </td>

                      <td
                        style={{
                          padding: 7,
                          whiteSpace: 'nowrap',
                          fontWeight: 600,
                        }}
                      >
                        {money(item.quantity * item.unitPrice)}
                      </td>

                      <td style={{ padding: 7 }}>
                        <button
                          type="button"
                          className="icon-button"
                          aria-label="Remove item"
                          onClick={() => removeItem(item.id)}
                          disabled={items.length === 1}
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div
              style={{
                marginTop: 18,
                padding: 14,
                border: '1px solid var(--border)',
                borderRadius: 10,
                background: 'var(--surface-alt)',
              }}
            >
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                <input
                  type="checkbox"
                  checked={gstEnabled}
                  onChange={(event) => setGstEnabled(event.target.checked)}
                  style={{ width: 16, height: 16, accentColor: 'var(--brand)' }}
                />
                Apply GST to this purchase order
                <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
                  (Optional)
                </span>
              </label>

              {gstEnabled && (
                <div style={{ marginTop: 13, maxWidth: 220 }}>
                  <label className="form-field">
                    <span>GST Rate</span>
                    <input
                      type="number"
                      list="gst-rate-options"
                      min="0"
                      max="100"
                      step="0.01"
                      value={gstRate}
                      onChange={(event) => setGstRate(Number(event.target.value))}
                      placeholder="Enter GST percentage"
                    />
                    <datalist id="gst-rate-options">
                      <option value="0" />
                      <option value="5" />
                      <option value="12" />
                      <option value="18" />
                      <option value="28" />
                    </datalist>
                  </label>
                </div>
              )}
            </div>

            <label className="form-field" style={{ marginTop: 17 }}>
              <span>Notes / Purchase Purpose</span>
              <textarea
                rows={3}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Enter purchase details or project requirements..."
              />
            </label>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                marginTop: 20,
              }}
            >
              <div
                style={{
                  width: 280,
                  padding: 16,
                  background: 'var(--surface-alt)',
                  borderRadius: 10,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    color: 'var(--text-muted)',
                    fontSize: 13,
                  }}
                >
                  <span>Total Items</span>
                  <b>{items.reduce((sum, item) => sum + item.quantity, 0)}</b>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginTop: 12,
                    fontSize: 14,
                  }}
                >
                  <span>Order Subtotal</span>
                  <b>{money(subtotal)}</b>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginTop: 9,
                    fontSize: 13,
                    color: 'var(--text-muted)',
                  }}
                >
                  <span>{gstEnabled ? `GST (${gstRate}%)` : 'GST (Not applied)'}</span>
                  <b>{money(gstAmount)}</b>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    borderTop: '1px solid var(--border)',
                    paddingTop: 12,
                    marginTop: 12,
                    fontSize: 16,
                  }}
                >
                  <b>Grand Total</b>
                  <b style={{ color: 'var(--brand)' }}>{money(grandTotal)}</b>
                </div>
              </div>
            </div>

            <div className="modal-actions">
              <button
                className="btn btn-secondary"
                onClick={() => {
                  resetForm();
                  setShowCreate(false);
                }}
              >
                Cancel
              </button>

              <button className="btn btn-primary" onClick={createOrder}>
                <Plus size={15} /> {editingOrderId ? 'Save Changes' : 'Create Draft'}
              </button>
            </div>

    
          </div>
        </div>
      )}

      {/* Purchase Order Details Modal */}
      {selectedOrder && (
        <div
          className="modal-backdrop"
          onMouseDown={() => setSelectedOrder(null)}
        >
          <div
            className="create-modal"
            style={{ width: 'min(700px, 100%)' }}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-title">
              <div>
                <span className="eyebrow">PURCHASE ORDER DETAILS</span>
                <h2>{selectedOrder.poNumber || selectedOrder.id}</h2>
              </div>

              <button
                className="icon-button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="vendor-form-grid">
              <div className="form-field">
                <span>Vendor</span>
                <b>{selectedOrder.vendor}</b>
              </div>

              <div className="form-field">
                <span>Order Status</span>
                <b>{selectedOrder.status}</b>
              </div>

              <div className="form-field">
                <span>Order Date</span>
                <b>{selectedOrder.date}</b>
              </div>

              <div className="form-field">
                <span>Expected Delivery</span>
                <b>{selectedOrder.expectedDate}</b>
              </div>
            </div>

            <h3 style={{ fontSize: 14, marginTop: 22 }}>
              Ordered Items
            </h3>

            {selectedOrder.items?.length ? (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>SKU</th>
                      <th>Quantity</th>
                      <th>Unit Price</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedOrder.items.map((item) => (
                      <tr key={item.id}>
                        <td>{item.name}</td>
                        <td>{item.sku || '-'}</td>
                        <td>{item.quantity}</td>
                        <td>{money(item.unitPrice)}</td>
                        <td>
                          {money(item.quantity * item.unitPrice)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="module-note">
                <span><Package size={15} /></span>
                <p>
                  No individual item details are recorded for this order.
                </p>
              </div>
            )}

            {selectedOrder.notes && (
              <div className="module-note" style={{ marginTop: 15 }}>
                <span><FileText size={14} /></span>
                <p><b>Notes:</b> {selectedOrder.notes}</p>
              </div>
            )}

            <div
              style={{
                marginTop: 20,
                marginLeft: 'auto',
                width: 'min(320px, 100%)',
                padding: 14,
                borderRadius: 10,
                background: 'var(--surface-alt)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                <span>Subtotal</span>
                <b>{money(selectedOrder.subtotal ?? selectedOrder.amount)}</b>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 13, color: 'var(--text-muted)' }}>
                <span>
                  {selectedOrder.gstEnabled
                    ? `GST (${selectedOrder.gstRate ?? 0}%)`
                    : 'GST (Not applied)'}
                </span>
                <b>{money(selectedOrder.gstEnabled ? selectedOrder.gstAmount ?? 0 : 0)}</b>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border)', paddingTop: 11, marginTop: 11, fontSize: 16 }}>
                <b>Grand Total</b>
                <b style={{ color: 'var(--brand)' }}>{money(selectedOrder.amount)}</b>
              </div>
            </div>

            <div className="modal-actions">
              {canManage && (selectedOrder.status === 'Draft' || selectedOrder.status === 'Rejected') && (
                <button
                  className="btn btn-secondary"
                  onClick={() => startEdit(selectedOrder)}
                >
                  Edit Order
                </button>
              )}
              {selectedOrder.items?.length ? (
                <button
                  className="btn btn-secondary"
                  onClick={() => printOrder(selectedOrder)}
                >
                  <FileText size={15} /> Print Purchase Order
                </button>
              ) : null}

              <button
                className="btn btn-secondary"
                onClick={() => setSelectedOrder(null)}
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

const lineInputStyle: React.CSSProperties = {
  width: '100%',
  minWidth: 90,
  padding: '9px 10px',
  border: '1px solid var(--border)',
  borderRadius: 7,
  background: 'var(--surface)',
  color: 'var(--text)',
  fontSize: 12,
  outline: 'none',
};
