import { ArrowLeft, PackageCheck, Search, Truck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import type { Order } from '../types/store.ts';
import {
  formatCurrency,
  formatDate,
  getOrderStatusMeta,
} from '../utils/format.ts';
import { ProductImage } from './ProductImage.tsx';

interface OrdersViewProps {
  initialOrderNumber?: string | null;
  onBackToStore: () => void;
}

const TIMELINE_STEPS = [
  'Confirmed',
  'Preparing Shipment',
  'In Transit',
  'Delivered',
];

export function OrdersView({
  initialOrderNumber,
  onBackToStore,
}: OrdersViewProps) {
  const { profile, loading: authLoading, authFetch, signInWithGoogle } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [lookupInput, setLookupInput] = useState(initialOrderNumber || '');
  const [highlightedOrder, setHighlightedOrder] = useState<Order | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const fetchUserOrders = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/orders');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load orders.');
      }
      setOrders(data.orders || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load order history.',
      );
    } finally {
      setLoading(false);
    }
  }, [authFetch, profile]);

  useEffect(() => {
    if (profile) {
      void fetchUserOrders();
    }
  }, [profile, fetchUserOrders]);

  useEffect(() => {
    if (initialOrderNumber && orders.length > 0) {
      const match = orders.find(
        (o) => o.orderNumber.toUpperCase() === initialOrderNumber.toUpperCase(),
      );
      if (match) {
        setHighlightedOrder(match);
      }
    }
  }, [initialOrderNumber, orders]);

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = lookupInput.trim().toUpperCase();
    if (!cleaned) {
      setHighlightedOrder(null);
      setLookupError(null);
      return;
    }

    setLookupError(null);
    try {
      const res = await authFetch(`/api/orders/${encodeURIComponent(cleaned)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Order not found.');
      }
      setHighlightedOrder(data.order);
    } catch (err) {
      setHighlightedOrder(null);
      setLookupError(
        err instanceof Error ? err.message : 'Unable to find that order.',
      );
    }
  };

  if (authLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
        <div className="h-8 w-48 bg-slate-200 rounded animate-pulse" />
        <div className="mt-6 h-40 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <Truck className="w-10 h-10 text-slate-400 mx-auto mb-3 stroke-[1.5]" />
          <h1 className="font-display text-2xl font-semibold text-slate-900">
            Track Your Orders
          </h1>
          <p className="text-sm text-slate-600 mt-2 max-w-md mx-auto">
            Sign in with your Google account to view live order fulfillment stages, courier tracking numbers, and itemized receipts.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                void signInWithGoogle();
              }}
              className="px-5 py-2.5 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              Sign In with Google
            </button>
            <button
              type="button"
              onClick={onBackToStore}
              className="px-5 py-2.5 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Back to Catalog
            </button>
          </div>
        </div>
      </div>
    );
  }

  const displayedOrders = highlightedOrder ? [highlightedOrder] : orders;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <button
        type="button"
        onClick={onBackToStore}
        className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900 mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Return to Catalog</span>
      </button>

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="font-display text-3xl font-semibold text-slate-900">
            Order Tracking
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Live fulfillment status and shipment tracking for {profile.email}.
          </p>
        </div>

        <form onSubmit={handleLookup} className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              placeholder="Order # (e.g. AS-2026-...)"
              aria-label="Lookup order number"
              className="w-56 pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg font-mono-num focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            Find
          </button>
          {highlightedOrder && (
            <button
              type="button"
              onClick={() => {
                setHighlightedOrder(null);
                setLookupInput('');
                setLookupError(null);
              }}
              className="px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Show All
            </button>
          )}
        </form>
      </div>

      {lookupError && (
        <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
          {lookupError}
        </div>
      )}

      {error && (
        <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between text-xs text-red-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void fetchUserOrders()}
            className="px-3 py-1.5 bg-slate-900 text-white rounded-md cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="mt-8 space-y-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-44 bg-white border border-slate-200 rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : displayedOrders.length === 0 ? (
        <div className="mt-10 py-14 px-6 bg-white border border-slate-200 rounded-xl text-center">
          <PackageCheck className="w-10 h-10 text-slate-300 mx-auto mb-3 stroke-[1.5]" />
          <p className="text-base font-semibold text-slate-900">
            No orders placed yet
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Once you complete checkout, your order receipt and tracking timeline will appear here.
          </p>
          <button
            type="button"
            onClick={onBackToStore}
            className="mt-4 px-5 py-2.5 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            Explore Catalog
          </button>
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          {displayedOrders.map((order) => {
            const meta = getOrderStatusMeta(order.status);
            return (
              <article
                key={order.id}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono-num font-semibold text-slate-900">
                        {order.orderNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Placed {formatDate(order.createdAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Card'}
                      </span>
                    </div>
                    <p className={`text-sm font-semibold mt-1.5 ${meta.textColor}`}>
                      {meta.label}
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="text-xs text-slate-500">Order Total</p>
                    <p className="text-lg font-semibold text-slate-900 font-mono-num">
                      {formatCurrency(order.totalCents)}
                    </p>
                  </div>
                </div>

                {/* Progress Timeline */}
                {order.status !== 'cancelled' ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {TIMELINE_STEPS.map((step, idx) => {
                      const active = idx <= meta.stepIndex;
                      return (
                        <div key={step} className="space-y-1.5">
                          <div
                            className={`h-1.5 rounded-full ${
                              active ? 'bg-slate-900' : 'bg-slate-200'
                            }`}
                          />
                          <p
                            className={`text-xs ${
                              active
                                ? 'font-semibold text-slate-900'
                                : 'text-slate-400'
                            }`}
                          >
                            0{idx + 1}. {step}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-red-700">
                    This order was cancelled. Contact studio support if you need assistance.
                  </p>
                )}

                {/* Tracking & Destination */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 border-y border-slate-100 text-xs">
                  <div>
                    <p className="text-slate-500">Shipping Address</p>
                    <p className="text-slate-900 font-medium mt-1">
                      {order.customerName} · {order.shippingAddress},{' '}
                      {order.shippingCity} {order.shippingPostalCode}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Courier Tracking Number</p>
                    <p className="text-slate-900 font-mono-num mt-1">
                      {order.trackingCode || 'Pending studio dispatch assignment'}
                    </p>
                  </div>
                </div>

                {/* Items */}
                <div className="space-y-3">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-md overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                          <ProductImage
                            src={item.productImage}
                            alt={item.productName}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 truncate">
                            {item.productName}
                          </p>
                          <p className="text-[11px] text-slate-500 font-mono-num">
                            {item.productSku} · Qty {item.quantity} ×{' '}
                            {formatCurrency(item.unitPriceCents)}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-slate-900 font-mono-num shrink-0">
                        {formatCurrency(item.unitPriceCents * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
