import { ArrowLeft, CheckCircle2, Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import type { CartItem, Order } from '../types/store.ts';
import {
  FLAT_SHIPPING_CENTS,
  FREE_SHIPPING_THRESHOLD_CENTS,
  formatCurrency,
} from '../utils/format.ts';
import { ProductImage } from './ProductImage.tsx';

interface CheckoutViewProps {
  items: CartItem[];
  onBackToStore: () => void;
  onOrderSuccess: (order: Order) => void;
  onTrackOrder: (orderNumber: string) => void;
}

export function CheckoutView({
  items,
  onBackToStore,
  onOrderSuccess,
  onTrackOrder,
}: CheckoutViewProps) {
  const { profile, authFetch, signInWithGoogle } = useAuth();

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('');
  const [shippingPostalCode, setShippingPostalCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'cod'>('card');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (profile) {
      setCustomerName((prev) => prev || profile.name || '');
      setCustomerEmail((prev) => prev || profile.email || '');
    }
  }, [profile]);

  const subtotalCents = items.reduce(
    (sum, item) => sum + item.priceCents * item.quantity,
    0,
  );
  const shippingCents =
    items.length === 0
      ? 0
      : subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS
        ? 0
        : FLAT_SHIPPING_CENTS;
  const totalCents = subtotalCents + shippingCents;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) {
      setError('Please sign in with Google before placing your order.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await authFetch('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName,
          customerEmail,
          customerPhone,
          shippingAddress,
          shippingCity,
          shippingPostalCode,
          paymentMethod,
          notes,
          items: items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Checkout failed. Please review your details.');
      }

      setConfirmedOrder(data.order);
      onOrderSuccess(data.order);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to complete order.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-10">
          <div className="flex items-start gap-4 pb-6 border-b border-slate-200">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-medium text-emerald-700">
                Order Confirmed · Preparing Shipment
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 mt-1">
                Order {confirmedOrder.orderNumber}
              </h1>
              <p className="text-sm text-slate-600 mt-2">
                Thank you, {confirmedOrder.customerName}. Your order has been recorded and studio stock has been reserved.
              </p>
            </div>
          </div>

          <div className="py-6 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
            <div>
              <p className="font-semibold text-slate-900">Shipping Destination</p>
              <p className="text-slate-600 mt-1">{confirmedOrder.customerName}</p>
              <p className="text-slate-600">{confirmedOrder.shippingAddress}</p>
              <p className="text-slate-600">
                {confirmedOrder.shippingCity}, {confirmedOrder.shippingPostalCode}
              </p>
              <p className="text-slate-500 mt-1">{confirmedOrder.customerPhone}</p>
            </div>
            <div>
              <p className="font-semibold text-slate-900">Payment &amp; Fulfillment</p>
              <p className="text-slate-600 mt-1">
                Method:{' '}
                {confirmedOrder.paymentMethod === 'cod'
                  ? 'Cash on Delivery'
                  : 'Card Payment'}
              </p>
              <p className="text-slate-600">
                Status: Confirmed (48h Studio Dispatch)
              </p>
              <p className="text-slate-600">
                Receipt sent to {confirmedOrder.customerEmail}
              </p>
            </div>
          </div>

          <div className="py-6 space-y-3">
            {confirmedOrder.items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 truncate">
                    {item.productName}
                  </p>
                  <p className="text-xs text-slate-500 font-mono-num">
                    {item.productSku} · Qty {item.quantity}
                  </p>
                </div>
                <span className="font-mono-num text-slate-900 shrink-0">
                  {formatCurrency(item.unitPriceCents * item.quantity)}
                </span>
              </div>
            ))}

            <div className="pt-4 border-t border-slate-200 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono-num">
                  {formatCurrency(confirmedOrder.subtotalCents)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Shipping</span>
                <span className="font-mono-num">
                  {confirmedOrder.shippingCents === 0
                    ? 'Complimentary'
                    : formatCurrency(confirmedOrder.shippingCents)}
                </span>
              </div>
              <div className="flex justify-between text-base font-semibold text-slate-900 pt-2 border-t border-slate-100">
                <span>Total Paid</span>
                <span className="font-mono-num">
                  {formatCurrency(confirmedOrder.totalCents)}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onTrackOrder(confirmedOrder.orderNumber)}
              className="px-5 py-2.5 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              Track Order Status
            </button>
            <button
              type="button"
              onClick={onBackToStore}
              className="px-5 py-2.5 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <button
        type="button"
        onClick={onBackToStore}
        className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900 mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Return to Catalog</span>
      </button>

      <h1 className="font-display text-3xl font-semibold text-slate-900">
        Checkout
      </h1>
      <p className="text-sm text-slate-600 mt-1">
        Verify shipping details and payment terms to reserve your items.
      </p>

      {items.length === 0 ? (
        <div className="mt-8 p-10 bg-white border border-slate-200 rounded-xl text-center">
          <p className="text-base font-semibold text-slate-900">
            Your shopping bag is empty
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Add products from the catalog before proceeding to checkout.
          </p>
          <button
            type="button"
            onClick={onBackToStore}
            className="mt-4 px-5 py-2.5 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            Browse Catalog
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Form Column */}
          <div className="lg:col-span-7 space-y-6">
            {!profile && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Sign in to place your order
                  </p>
                  <p className="text-xs text-slate-600 mt-1">
                    Your account links your order receipt and live shipment tracking.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void signInWithGoogle();
                  }}
                  className="px-4 py-2.5 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sign In with Google
                </button>
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
            >
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Recipient &amp; Shipping Address
                </h2>
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="checkout-name"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Full Name
                    </label>
                    <input
                      id="checkout-name"
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Alex Mercer"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-email"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Email Address
                    </label>
                    <input
                      id="checkout-email"
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="alex@example.com"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-phone"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Phone Number
                    </label>
                    <input
                      id="checkout-phone"
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+1 415 555 0192"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="checkout-address"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Street Address
                    </label>
                    <input
                      id="checkout-address"
                      type="text"
                      required
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="742 Evergreen Terrace, Suite 4B"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-city"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      City
                    </label>
                    <input
                      id="checkout-city"
                      type="text"
                      required
                      value={shippingCity}
                      onChange={(e) => setShippingCity(e.target.value)}
                      placeholder="San Francisco"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-postal"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Postal Code
                    </label>
                    <input
                      id="checkout-postal"
                      type="text"
                      required
                      value={shippingPostalCode}
                      onChange={(e) => setShippingPostalCode(e.target.value)}
                      placeholder="94107"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg font-mono-num focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="checkout-notes"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Delivery Instructions (Optional)
                    </label>
                    <input
                      id="checkout-notes"
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Gate code or preferred drop-off location"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-slate-200">
                <h2 className="text-base font-semibold text-slate-900">
                  Payment Method
                </h2>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card')}
                    className={`p-4 text-left border rounded-lg transition-colors cursor-pointer ${
                      paymentMethod === 'card'
                        ? 'border-slate-900 bg-slate-50'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <p className="text-xs font-semibold text-slate-900">
                      Card Payment
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Instant order confirmation and priority dispatch.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cod')}
                    className={`p-4 text-left border rounded-lg transition-colors cursor-pointer ${
                      paymentMethod === 'cod'
                        ? 'border-slate-900 bg-slate-50'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <p className="text-xs font-semibold text-slate-900">
                      Cash on Delivery (COD)
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Pay courier upon physical inspection at delivery.
                    </p>
                  </button>
                </div>
              </div>

              {error && (
                <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !profile}
                className="w-full py-3.5 px-6 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>
                  {submitting
                    ? 'Confirming Order...'
                    : `Place Order · ${formatCurrency(totalCents)}`}
                </span>
              </button>
            </form>
          </div>

          {/* Right Order Summary Column */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 sticky top-24">
            <h2 className="text-base font-semibold text-slate-900 pb-4 border-b border-slate-200">
              Order Summary ({items.reduce((s, i) => s + i.quantity, 0)} items)
            </h2>

            <div className="divide-y divide-slate-100 my-4">
              {items.map((item) => (
                <div key={item.productId} className="py-3 flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                    <ProductImage
                      src={item.imageUrl}
                      alt={item.name}
                      category={item.category}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-slate-500 font-mono-num mt-0.5">
                      Qty {item.quantity} × {formatCurrency(item.priceCents)}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-slate-900 font-mono-num">
                    {formatCurrency(item.priceCents * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono-num text-slate-900">
                  {formatCurrency(subtotalCents)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Insured Shipping</span>
                <span className="font-mono-num text-slate-900">
                  {shippingCents === 0 ? 'Complimentary' : formatCurrency(shippingCents)}
                </span>
              </div>
              <div className="flex justify-between text-base font-semibold text-slate-900 pt-3 border-t border-slate-200">
                <span>Total Due</span>
                <span className="font-mono-num">{formatCurrency(totalCents)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
