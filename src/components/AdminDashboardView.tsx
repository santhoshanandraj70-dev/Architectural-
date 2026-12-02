import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Edit3,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import type {
  AdminStats,
  Order,
  OrderStatus,
  Product,
  UserProfile,
} from '../types/store.ts';
import {
  STUDIO_IMAGE_PRESETS,
  formatCurrency,
  formatDate,
  getOrderStatusMeta,
} from '../utils/format.ts';
import { ProductImage } from './ProductImage.tsx';

interface AdminDashboardViewProps {
  onBackToStore: () => void;
  onCatalogMutated: () => void;
}

type AdminTab = 'products' | 'orders' | 'users';

interface ProductFormState {
  id?: number;
  sku: string;
  name: string;
  category: string;
  description: string;
  dimensions: string;
  materials: string;
  priceDollars: string;
  stock: string;
  imageUrl: string;
  featured: boolean;
  isActive: boolean;
}

const EMPTY_FORM: ProductFormState = {
  sku: '',
  name: '',
  category: 'Workspace',
  description: '',
  dimensions: '',
  materials: '',
  priceDollars: '',
  stock: '10',
  imageUrl: STUDIO_IMAGE_PRESETS[0].url,
  featured: false,
  isActive: true,
};

export function AdminDashboardView({
  onBackToStore,
  onCatalogMutated,
}: AdminDashboardViewProps) {
  const { profile, authFetch } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('products');

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Product Form Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [formState, setFormState] = useState<ProductFormState>(EMPTY_FORM);
  const [savingProduct, setSavingProduct] = useState(false);

  // Order edits
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);
  const [orderDrafts, setOrderDrafts] = useState<
    Record<number, { status: OrderStatus; trackingCode: string }>
  >({});
  const [savingOrderId, setSavingOrderId] = useState<number | null>(null);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsRes, prodRes, ordRes, usrRes] = await Promise.all([
        authFetch('/api/admin/stats'),
        authFetch('/api/admin/products'),
        authFetch('/api/admin/orders'),
        authFetch('/api/admin/users'),
      ]);

      if (!statsRes.ok || !prodRes.ok || !ordRes.ok || !usrRes.ok) {
        throw new Error('Failed to load store administration data.');
      }

      const [statsData, prodData, ordData, usrData] = await Promise.all([
        statsRes.json(),
        prodRes.json(),
        ordRes.json(),
        usrRes.json(),
      ]);

      setStats(statsData.stats);
      setProducts(prodData.products || []);
      const loadedOrders: Order[] = ordData.orders || [];
      setOrders(loadedOrders);
      const drafts: Record<number, { status: OrderStatus; trackingCode: string }> = {};
      for (const o of loadedOrders) {
        drafts[o.id] = { status: o.status, trackingCode: o.trackingCode || '' };
      }
      setOrderDrafts(drafts);
      setUsers(usrData.users || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load admin workspace.',
      );
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    if (profile?.role === 'admin') {
      void loadAdminData();
    }
  }, [profile, loadAdminData]);

  if (!profile || profile.role !== 'admin') {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <h1 className="font-display text-2xl font-semibold text-slate-900">
            Administrator Access Required
          </h1>
          <p className="text-sm text-slate-600 mt-2">
            Your account does not currently have store administration permissions.
          </p>
          <button
            type="button"
            onClick={onBackToStore}
            className="mt-6 px-5 py-2.5 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            Return to Storefront
          </button>
        </div>
      </div>
    );
  }

  const openNewProduct = () => {
    setFormState(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditProduct = (product: Product) => {
    setFormState({
      id: product.id,
      sku: product.sku,
      name: product.name,
      category: product.category,
      description: product.description,
      dimensions: product.dimensions,
      materials: product.materials,
      priceDollars: (product.priceCents / 100).toFixed(2),
      stock: String(product.stock),
      imageUrl: product.imageUrl,
      featured: product.featured,
      isActive: product.isActive,
    });
    setModalOpen(true);
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    setFeedback(null);

    const priceCents = Math.round(Number.parseFloat(formState.priceDollars) * 100);
    const stock = Number.parseInt(formState.stock, 10);

    if (!Number.isFinite(priceCents) || priceCents < 100) {
      setFeedback('Price must be at least $1.00.');
      setSavingProduct(false);
      return;
    }
    if (!Number.isInteger(stock) || stock < 0) {
      setFeedback('Stock must be zero or greater.');
      setSavingProduct(false);
      return;
    }

    try {
      const payload = {
        sku: formState.sku,
        name: formState.name,
        category: formState.category,
        description: formState.description,
        dimensions: formState.dimensions,
        materials: formState.materials,
        priceCents,
        stock,
        imageUrl: formState.imageUrl,
        featured: formState.featured,
        isActive: formState.isActive,
      };

      const isEdit = Boolean(formState.id);
      const url = isEdit
        ? `/api/admin/products/${formState.id}`
        : '/api/admin/products';
      const method = isEdit ? 'PATCH' : 'POST';

      const res = await authFetch(url, {
        method,
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save product.');
      }

      setModalOpen(false);
      setFeedback(
        isEdit
          ? `Updated "${data.product.name}".`
          : `Added "${data.product.name}" to catalog.`,
      );
      await loadAdminData();
      onCatalogMutated();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    try {
      const res = await authFetch(`/api/admin/products/${product.id}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to remove product.');
      }
      setFeedback(
        data.archived
          ? `Archived "${product.name}" (preserved for existing order history).`
          : `Deleted "${product.name}".`,
      );
      await loadAdminData();
      onCatalogMutated();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleUpdateOrder = async (orderId: number) => {
    const draft = orderDrafts[orderId];
    if (!draft) return;

    setSavingOrderId(orderId);
    setFeedback(null);
    try {
      const res = await authFetch(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        body: JSON.stringify(draft),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update order.');
      }
      setFeedback(`Updated order ${data.order.orderNumber}.`);
      await loadAdminData();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Order update failed.');
    } finally {
      setSavingOrderId(null);
    }
  };

  const handleRoleChange = async (userId: number, role: 'admin' | 'user') => {
    setFeedback(null);
    try {
      const res = await authFetch(`/api/admin/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update role.');
      }
      setFeedback(`Updated role for ${data.user.email} to ${data.user.role}.`);
      await loadAdminData();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Role update failed.');
    }
  };

  const filteredOrders =
    orderStatusFilter === 'all'
      ? orders
      : orders.filter((o) => o.status === orderStatusFilter);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Top Breadcrumb & Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Storefront</span>
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900">
            Store Administration
          </h1>
        </div>

        <button
          type="button"
          onClick={openNewProduct}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Product</span>
        </button>
      </div>

      {/* 4 KPI Cards */}
      {stats && (
        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Total Revenue</p>
            <p className="text-2xl font-semibold text-slate-900 font-mono-num mt-1.5">
              {formatCurrency(stats.totalRevenueCents)}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Total Orders</p>
            <p className="text-2xl font-semibold text-slate-900 font-mono-num mt-1.5">
              {stats.totalOrders}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Pending Fulfillment</p>
            <p className="text-2xl font-semibold text-amber-700 font-mono-num mt-1.5">
              {stats.pendingFulfillment}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Active Products / Low Stock</p>
            <p className="text-2xl font-semibold text-slate-900 font-mono-num mt-1.5">
              {stats.activeProducts}{' '}
              <span className="text-sm font-normal text-slate-500">
                ({stats.lowStockCount} low)
              </span>
            </p>
          </div>
        </div>
      )}

      {feedback && (
        <div className="mt-6 p-3.5 bg-slate-900 text-white rounded-lg text-xs flex items-center justify-between">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-300 hover:text-white cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadAdminData()}
            className="px-3 py-1.5 bg-slate-900 text-white rounded cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Segmented Workspace Tabs */}
      <div className="mt-8 flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        {(
          [
            ['products', `Products (${products.length})`],
            ['orders', `Orders (${orders.length})`],
            ['users', `Access & Roles (${users.length})`],
          ] as Array<[AdminTab, string]>
        ).map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === tab
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {loading ? (
          <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
        ) : activeTab === 'products' ? (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4">SKU</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4 text-right">Price</th>
                    <th className="py-3 px-4 text-right">Stock</th>
                    <th className="py-3 px-4">Visibility</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {products.map((product) => (
                    <tr key={product.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-md overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                            <ProductImage
                              src={product.imageUrl}
                              alt={product.name}
                            />
                          </div>
                          <span className="font-semibold text-slate-900">
                            {product.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono-num text-slate-600">
                        {product.sku}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {product.category}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-medium text-slate-900">
                        {formatCurrency(product.priceCents)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono-num font-medium ${
                          product.stock <= 5 ? 'text-amber-700' : 'text-slate-900'
                        }`}
                      >
                        {product.stock}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={
                            product.isActive
                              ? 'text-emerald-700 font-medium'
                              : 'text-slate-400'
                          }
                        >
                          {product.isActive ? 'Published' : 'Archived'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditProduct(product)}
                            aria-label={`Edit ${product.name}`}
                            className="p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded-md cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void handleDeleteProduct(product);
                            }}
                            aria-label={`Remove ${product.name}`}
                            className="p-1.5 text-slate-500 hover:text-red-600 border border-slate-200 rounded-md cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : activeTab === 'orders' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 flex-wrap">
                {(
                  [
                    'all',
                    'confirmed',
                    'processing',
                    'shipped',
                    'delivered',
                    'cancelled',
                  ] as const
                ).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setOrderStatusFilter(st)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors capitalize cursor-pointer ${
                      orderStatusFilter === st
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="p-12 bg-white border border-slate-200 rounded-xl text-center text-xs text-slate-500">
                No orders match the selected filter.
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                        <th className="py-3 px-4">Order</th>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4 text-right">Total</th>
                        <th className="py-3 px-4">Fulfillment Status</th>
                        <th className="py-3 px-4">Tracking Code</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {filteredOrders.map((order) => {
                        const draft = orderDrafts[order.id] ?? {
                          status: order.status,
                          trackingCode: order.trackingCode,
                        };
                        const meta = getOrderStatusMeta(order.status);
                        const isExpanded = expandedOrderId === order.id;

                        return (
                          <>
                            <tr key={order.id} className="hover:bg-slate-50/70">
                              <td className="py-3 px-4">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedOrderId(
                                      isExpanded ? null : order.id,
                                    )
                                  }
                                  className="inline-flex items-center gap-1.5 font-mono-num font-semibold text-slate-900 hover:text-blue-700 cursor-pointer"
                                >
                                  {isExpanded ? (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  )}
                                  <span>{order.orderNumber}</span>
                                </button>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                  {formatDate(order.createdAt)}
                                </p>
                              </td>
                              <td className="py-3 px-4">
                                <p className="font-medium text-slate-900">
                                  {order.customerName}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {order.customerEmail}
                                </p>
                              </td>
                              <td className="py-3 px-4 text-right font-mono-num font-semibold text-slate-900">
                                {formatCurrency(order.totalCents)}
                              </td>
                              <td className="py-3 px-4">
                                <select
                                  value={draft.status}
                                  aria-label={`Status for ${order.orderNumber}`}
                                  onChange={(e) =>
                                    setOrderDrafts((prev) => ({
                                      ...prev,
                                      [order.id]: {
                                        ...draft,
                                        status: e.target.value as OrderStatus,
                                      },
                                    }))
                                  }
                                  className={`px-2.5 py-1.5 border border-slate-200 rounded-md bg-white text-xs font-medium ${meta.textColor}`}
                                >
                                  <option value="confirmed">Confirmed</option>
                                  <option value="processing">
                                    Preparing Shipment
                                  </option>
                                  <option value="shipped">In Transit</option>
                                  <option value="delivered">Delivered</option>
                                  <option value="cancelled">Cancelled</option>
                                </select>
                              </td>
                              <td className="py-3 px-4">
                                <input
                                  type="text"
                                  value={draft.trackingCode}
                                  onChange={(e) =>
                                    setOrderDrafts((prev) => ({
                                      ...prev,
                                      [order.id]: {
                                        ...draft,
                                        trackingCode: e.target.value,
                                      },
                                    }))
                                  }
                                  placeholder="e.g. DHL-9920184"
                                  className="w-40 px-2.5 py-1.5 border border-slate-200 rounded-md font-mono-num text-xs"
                                />
                              </td>
                              <td className="py-3 px-4 text-right">
                                <button
                                  type="button"
                                  disabled={savingOrderId === order.id}
                                  onClick={() => {
                                    void handleUpdateOrder(order.id);
                                  }}
                                  className="px-3 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-md hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                                >
                                  {savingOrderId === order.id ? 'Saving...' : 'Save'}
                                </button>
                              </td>
                            </tr>
                            {isExpanded && (
                              <tr className="bg-slate-50/80">
                                <td colSpan={6} className="px-6 py-4">
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                                    <div>
                                      <p className="font-semibold text-slate-900">
                                        Items Ordered
                                      </p>
                                      <ul className="mt-2 space-y-1">
                                        {order.items.map((item) => (
                                          <li
                                            key={item.id}
                                            className="flex justify-between text-slate-700"
                                          >
                                            <span>
                                              {item.quantity} × {item.productName} ({item.productSku})
                                            </span>
                                            <span className="font-mono-num">
                                              {formatCurrency(
                                                item.unitPriceCents * item.quantity,
                                              )}
                                            </span>
                                          </li>
                                        ))}
                                      </ul>
                                    </div>
                                    <div>
                                      <p className="font-semibold text-slate-900">
                                        Shipping &amp; Payment
                                      </p>
                                      <p className="text-slate-600 mt-1.5">
                                        {order.shippingAddress}, {order.shippingCity}{' '}
                                        {order.shippingPostalCode} · Phone:{' '}
                                        {order.customerPhone}
                                      </p>
                                      <p className="text-slate-500 mt-1">
                                        Payment:{' '}
                                        {order.paymentMethod === 'cod'
                                          ? 'Cash on Delivery'
                                          : 'Card'}
                                        {order.notes ? ` · Note: ${order.notes}` : ''}
                                      </p>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Joined</th>
                    <th className="py-3 px-4 text-right">Access Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {u.name || 'Customer'}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{u.email}</td>
                      <td className="py-3 px-4 text-slate-500">
                        {formatDate(u.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <select
                          value={u.role}
                          disabled={u.id === profile.id}
                          onChange={(e) => {
                            void handleRoleChange(
                              u.id,
                              e.target.value as 'admin' | 'user',
                            );
                          }}
                          className="px-2.5 py-1.5 border border-slate-200 rounded-md bg-white text-xs font-medium text-slate-800 disabled:opacity-60"
                        >
                          <option value="user">Customer (User)</option>
                          <option value="admin">Store Admin</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={formState.id ? 'Edit Product' : 'Add Product'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-xs p-4 overflow-y-auto"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-xl p-6 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <h2 className="font-display text-xl font-semibold text-slate-900">
                {formState.id ? 'Edit Product' : 'Add New Product'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Product Name
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.name}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, name: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    SKU
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.sku}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, sku: e.target.value }))
                    }
                    placeholder="AS-WRK-07"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-num"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={formState.category}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, category: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="Lighting">Lighting</option>
                    <option value="Tableware">Tableware</option>
                    <option value="Workspace">Workspace</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Price (USD)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      required
                      value={formState.priceDollars}
                      onChange={(e) =>
                        setFormState((s) => ({
                          ...s,
                          priceDollars: e.target.value,
                        }))
                      }
                      placeholder="195.00"
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Stock
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={formState.stock}
                      onChange={(e) =>
                        setFormState((s) => ({ ...s, stock: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-num"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Description
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={formState.description}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, description: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Materials
                  </label>
                  <input
                    type="text"
                    value={formState.materials}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, materials: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Dimensions
                  </label>
                  <input
                    type="text"
                    value={formState.dimensions}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, dimensions: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-num"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Studio Photo Preset or Image URL
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={
                        STUDIO_IMAGE_PRESETS.some(
                          (p) => p.url === formState.imageUrl,
                        )
                          ? formState.imageUrl
                          : ''
                      }
                      onChange={(e) => {
                        if (e.target.value) {
                          setFormState((s) => ({
                            ...s,
                            imageUrl: e.target.value,
                          }));
                        }
                      }}
                      className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="">Custom Image URL</option>
                      {STUDIO_IMAGE_PRESETS.map((preset) => (
                        <option key={preset.url} value={preset.url}>
                          {preset.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={formState.imageUrl}
                      onChange={(e) =>
                        setFormState((s) => ({ ...s, imageUrl: e.target.value }))
                      }
                      placeholder="https://... or /src/assets/..."
                      className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2 flex items-center gap-6 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formState.featured}
                      onChange={(e) =>
                        setFormState((s) => ({
                          ...s,
                          featured: e.target.checked,
                        }))
                      }
                    />
                    <span>Feature in Storefront</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formState.isActive}
                      onChange={(e) =>
                        setFormState((s) => ({
                          ...s,
                          isActive: e.target.checked,
                        }))
                      }
                    />
                    <span>Published (Active)</span>
                  </label>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-5 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  {savingProduct ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
