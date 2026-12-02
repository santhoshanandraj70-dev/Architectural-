import { ArrowRight, Search } from 'lucide-react';
import type { Product } from '../types/store.ts';
import { formatCurrency } from '../utils/format.ts';
import { ProductImage } from './ProductImage.tsx';

interface StorefrontViewProps {
  products: Product[];
  loading: boolean;
  error: string | null;
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  sortOrder: string;
  onSortChange: (sort: string) => void;
  onRetry: () => void;
  onOpenProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

const CATEGORIES = ['All', 'Lighting', 'Tableware', 'Workspace'];

export function StorefrontView({
  products,
  loading,
  error,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  sortOrder,
  onSortChange,
  onRetry,
  onOpenProduct,
  onAddToCart,
}: StorefrontViewProps) {
  const scrollToCatalog = () => {
    const el = document.getElementById('catalog-section');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="bg-slate-50">
      {/* 1. Storefront Hero */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-center py-2">
              <p className="text-xs font-medium text-slate-500 tracking-wide">
                Autumn / Winter Release · Studio Collection
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900 mt-3 leading-[1.08] [text-wrap:balance]">
                Architectural objects built for quiet workspaces.
              </h1>
              <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-lg">
                Machined aluminum lighting, kiln-fired stoneware, and solid timber workspace tools crafted in small numbered batches.
              </p>
              <div className="mt-7 flex items-center gap-4">
                <button
                  type="button"
                  onClick={scrollToCatalog}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Explore Collection</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="aspect-[16/9] lg:aspect-auto lg:h-[420px] rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                <ProductImage
                  src="/src/assets/images/hero_architectural_lighting_1796184566824.jpg"
                  alt="Brushed aluminum pendant light and stoneware vessel in architectural studio"
                  category="Studio Collection"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* 4-Column Studio Guarantee Strip */}
          <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-xs font-semibold text-slate-900">Solid Materials</p>
              <p className="text-xs text-slate-500 mt-1">
                CNC aluminum, C360 brass, and American walnut.
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-900">48-Hour Dispatch</p>
              <p className="text-xs text-slate-500 mt-1">
                Packed in custom recycled pulp cradles from studio stock.
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-900">Complimentary Shipping</p>
              <p className="text-xs text-slate-500 mt-1">
                Insured delivery included on orders over $250.
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-900">Two-Year Warranty</p>
              <p className="text-xs text-slate-500 mt-1">
                Full hardware coverage and replacement parts support.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Featured Collection Grid */}
      <section
        id="catalog-section"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-slate-200">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900">
              Object Catalog
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Select an object to inspect dimensions, material specs, and live inventory.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Category Filter Tabs */}
            <div
              role="tablist"
              aria-label="Filter products by category"
              className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto"
            >
              {CATEGORIES.map((category) => (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={selectedCategory === category}
                  onClick={() => onSelectCategory(category)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedCategory === category
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search objects or SKU..."
                aria-label="Search catalog"
                className="w-full sm:w-52 pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {/* Sort Select */}
            <select
              value={sortOrder}
              onChange={(e) => onSortChange(e.target.value)}
              aria-label="Sort products"
              className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
            >
              <option value="featured">Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Newest Arrivals</option>
            </select>
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div className="mt-8 p-6 bg-white border border-red-200 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-red-900">
                Unable to load catalog
              </p>
              <p className="text-xs text-red-700 mt-1">{error}</p>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading Skeleton */}
        {loading && !error && (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-slate-200" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-24 bg-slate-200 rounded" />
                  <div className="h-5 w-48 bg-slate-200 rounded" />
                  <div className="h-4 w-20 bg-slate-200 rounded" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && products.length === 0 && (
          <div className="mt-10 py-16 px-6 bg-white border border-slate-200 rounded-xl text-center">
            <p className="text-base font-semibold text-slate-900">
              No matching objects found
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Try clearing your search filter or switching to another category.
            </p>
            <button
              type="button"
              onClick={() => {
                onSelectCategory('All');
                onSearchChange('');
              }}
              className="mt-4 px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        )}

        {/* 3-Column Product Grid */}
        {!loading && !error && products.length > 0 && (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {products.map((product) => {
              const outOfStock = product.stock <= 0;
              return (
                <article
                  key={product.id}
                  className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => onOpenProduct(product)}
                    className="aspect-[4/3] w-full bg-slate-100 overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    <ProductImage
                      src={product.imageUrl}
                      alt={product.name}
                      category={product.category}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </button>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <div className="flex items-center gap-1.5">
                          <span className="uppercase tracking-wider">
                            {product.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">{product.sku}</span>
                        </div>
                        <span
                          className={`font-medium ${
                            outOfStock
                              ? 'text-red-700'
                              : product.stock <= 5
                                ? 'text-amber-700'
                                : 'text-slate-500'
                          }`}
                        >
                          {outOfStock
                            ? 'Sold Out'
                            : product.stock <= 5
                              ? `${product.stock} left`
                              : 'In Stock'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenProduct(product)}
                        className="mt-2 text-left block w-full cursor-pointer"
                      >
                        <h3 className="text-base font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                          {product.name}
                        </h3>
                      </button>

                      <p className="mt-1.5 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {product.description}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                      <span className="text-[15px] font-semibold text-slate-900 font-mono-num">
                        {formatCurrency(product.priceCents)}
                      </span>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenProduct(product)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          disabled={outOfStock}
                          onClick={() => onAddToCart(product)}
                          className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {outOfStock ? 'Sold Out' : 'Add to Bag'}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Craftsmanship & Provenance Section */}
      <section
        id="craft-section"
        className="bg-white border-t border-slate-200 py-14"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6">
            <p className="text-xs font-medium text-slate-500">
              Material Provenance
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 mt-2 [text-wrap:balance]">
              Precision tolerances paired with tactile natural surfaces.
            </h2>
            <p className="mt-4 text-sm text-slate-600 leading-relaxed max-w-xl">
              Every Alder &amp; Stone object is specified for daily mechanical longevity rather than seasonal trends. Our aluminum housings are CNC-milled and bead-blasted prior to anodizing, while stoneware vessels are reduction-fired to develop a dense, unglazed matte surface that deepens with use.
            </p>
          </div>
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-6 border-t lg:border-t-0 lg:border-l border-slate-200 pt-8 lg:pt-0 lg:pl-10">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                01. Serviceable Hardware
              </h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Standardized metric fasteners and modular LED drivers allow every lamp and desk unit to be repaired years after purchase.
              </p>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                02. Numbered Small Batches
              </h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Each production run is tracked by SKU with live studio inventory, ensuring zero backorder surprises at checkout.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
