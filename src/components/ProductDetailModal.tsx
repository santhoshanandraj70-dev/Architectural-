import { Minus, Plus, X } from 'lucide-react';
import { useState } from 'react';
import type { Product } from '../types/store.ts';
import { formatCurrency } from '../utils/format.ts';
import { ProductImage } from './ProductImage.tsx';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
}

export function ProductDetailModal({
  product,
  onClose,
  onAddToCart,
}: ProductDetailModalProps) {
  const [quantity, setQuantity] = useState(1);

  if (!product) return null;

  const outOfStock = product.stock <= 0;
  const maxQty = Math.max(1, product.stock);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-xs p-4 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden grid grid-cols-1 md:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute top-4 right-4 z-10 w-9 h-9 flex items-center justify-center rounded-lg bg-white/90 border border-slate-200 text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Sticky Gallery Left */}
        <div className="bg-slate-100 aspect-[4/3] md:aspect-auto md:h-full">
          <ProductImage
            src={product.imageUrl}
            alt={product.name}
            category={product.category}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Contiguous Purchase Module Right */}
        <div className="p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>{product.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{product.sku}</span>
            </div>

            <h2
              id="pdp-title"
              className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 mt-2"
            >
              {product.name}
            </h2>

            <div className="mt-3 flex items-baseline gap-4">
              <span className="text-xl font-semibold text-slate-900 font-mono-num">
                {formatCurrency(product.priceCents)}
              </span>
              <span
                className={`text-xs font-medium ${
                  outOfStock
                    ? 'text-red-700'
                    : product.stock <= 5
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                }`}
              >
                {outOfStock
                  ? 'Sold Out'
                  : product.stock <= 5
                    ? `Low Stock (${product.stock} remaining)`
                    : `In Stock (${product.stock} available)`}
              </span>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-slate-600">
              {product.description}
            </p>

            {(product.materials || product.dimensions) && (
              <dl className="mt-6 border-t border-slate-200 divide-y divide-slate-100 text-xs">
                {product.materials && (
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-500 shrink-0">Materials</dt>
                    <dd className="text-slate-800 text-right">{product.materials}</dd>
                  </div>
                )}
                {product.dimensions && (
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-500 shrink-0">Dimensions</dt>
                    <dd className="text-slate-800 text-right font-mono-num">
                      {product.dimensions}
                    </dd>
                  </div>
                )}
              </dl>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center gap-3">
            <div className="flex items-center border border-slate-200 rounded-lg">
              <button
                type="button"
                disabled={outOfStock || quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="w-10 h-10 flex items-center justify-center text-slate-600 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-9 text-center text-sm font-medium font-mono-num">
                {quantity}
              </span>
              <button
                type="button"
                disabled={outOfStock || quantity >= maxQty}
                onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                aria-label="Increase quantity"
                className="w-10 h-10 flex items-center justify-center text-slate-600 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={() => {
                onAddToCart(product, quantity);
                setQuantity(1);
                onClose();
              }}
              className="flex-1 py-2.5 px-5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
            >
              {outOfStock
                ? 'Currently Unavailable'
                : `Add to Bag · ${formatCurrency(product.priceCents * quantity)}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
