import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminDashboardView } from './components/AdminDashboardView.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { CheckoutView } from './components/CheckoutView.tsx';
import { Header } from './components/Header.tsx';
import { OrdersView } from './components/OrdersView.tsx';
import { ProductDetailModal } from './components/ProductDetailModal.tsx';
import { StorefrontView } from './components/StorefrontView.tsx';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import type { ActiveView, CartItem, Order, Product } from './types/store.ts';

function StorefrontApp() {
  const { profile, authFetch } = useAuth();

  const [activeView, setActiveView] = useState<ActiveView>('storefront');
  const [trackedOrderNumber, setTrackedOrderNumber] = useState<string | null>(
    null,
  );

  // Catalog state
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState('featured');

  // Modals & Drawers
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);

  // Cart state (synced with PostgreSQL when authenticated)
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const guestCartRef = useRef<CartItem[]>([]);
  const syncedUidRef = useRef<string | null>(null);

  // Toast notice
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    setCatalogError(null);
    try {
      const params = new URLSearchParams();
      if (selectedCategory !== 'All') params.set('category', selectedCategory);
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      if (sortOrder) params.set('sort', sortOrder);

      const res = await fetch(`/api/products?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Unable to load catalog.');
      }
      setProducts(data.products || []);
    } catch (err) {
      setCatalogError(
        err instanceof Error ? err.message : 'Unable to reach store catalog.',
      );
    } finally {
      setLoadingProducts(false);
    }
  }, [selectedCategory, searchQuery, sortOrder]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadProducts();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [loadProducts]);

  // Synchronize guest cart to PostgreSQL when user signs in
  useEffect(() => {
    if (!profile) {
      syncedUidRef.current = null;
      return;
    }

    if (syncedUidRef.current === profile.uid) {
      return;
    }
    syncedUidRef.current = profile.uid;

    const syncCart = async () => {
      try {
        const pendingGuest = guestCartRef.current;
        if (pendingGuest.length > 0) {
          const res = await authFetch('/api/cart/merge', {
            method: 'POST',
            body: JSON.stringify({
              items: pendingGuest.map((i) => ({
                productId: i.productId,
                quantity: i.quantity,
              })),
            }),
          });
          if (res.ok) {
            const data = await res.json();
            guestCartRef.current = [];
            setCartItems(data.items || []);
            return;
          }
        }

        const res = await authFetch('/api/cart');
        if (res.ok) {
          const data = await res.json();
          setCartItems(data.items || []);
        }
      } catch (err) {
        console.error('Cart sync error:', err);
      }
    };

    void syncCart();
  }, [profile, authFetch]);

  const handleAddToCart = async (product: Product, quantity = 1) => {
    if (product.stock <= 0) return;

    const existing = cartItems.find((i) => i.productId === product.id);
    const nextQty = Math.min(
      (existing?.quantity ?? 0) + quantity,
      product.stock,
    );

    if (profile) {
      try {
        const res = await authFetch('/api/cart', {
          method: 'PUT',
          body: JSON.stringify({
            productId: product.id,
            quantity: nextQty,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          setCartItems(data.items || []);
          showToast(`Added ${product.name} to bag`);
          return;
        }
      } catch (err) {
        console.error('Add to bag failed:', err);
      }
    }

    setCartItems((prev) => {
      const idx = prev.findIndex((i) => i.productId === product.id);
      let updated: CartItem[];
      if (idx >= 0) {
        updated = prev.map((item) =>
          item.productId === product.id ? { ...item, quantity: nextQty } : item,
        );
      } else {
        updated = [
          ...prev,
          {
            productId: product.id,
            sku: product.sku,
            name: product.name,
            slug: product.slug,
            category: product.category,
            priceCents: product.priceCents,
            stock: product.stock,
            imageUrl: product.imageUrl,
            quantity: nextQty,
          },
        ];
      }
      guestCartRef.current = updated;
      return updated;
    });
    showToast(`Added ${product.name} to bag`);
  };

  const handleUpdateCartQuantity = async (
    productId: number,
    quantity: number,
  ) => {
    if (profile) {
      try {
        const res = await authFetch('/api/cart', {
          method: 'PUT',
          body: JSON.stringify({ productId, quantity }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          setCartItems(data.items || []);
          return;
        }
      } catch (err) {
        console.error('Update bag quantity failed:', err);
      }
    }

    setCartItems((prev) => {
      const updated =
        quantity <= 0
          ? prev.filter((item) => item.productId !== productId)
          : prev.map((item) =>
              item.productId === productId
                ? { ...item, quantity: Math.min(quantity, item.stock) }
                : item,
            );
      guestCartRef.current = updated;
      return updated;
    });
  };

  const handleNavigate = (view: ActiveView, sectionId?: string) => {
    setActiveView(view);
    if (view === 'storefront' && sectionId) {
      window.setTimeout(() => {
        document
          .getElementById(sectionId)
          ?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOrderSuccess = (_order: Order) => {
    setCartItems([]);
    guestCartRef.current = [];
    void loadProducts();
  };

  const totalBagCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header
        activeView={activeView}
        onNavigate={handleNavigate}
        cartCount={totalBagCount}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        {activeView === 'storefront' && (
          <StorefrontView
            products={products}
            loading={loadingProducts}
            error={catalogError}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            sortOrder={sortOrder}
            onSortChange={setSortOrder}
            onRetry={() => {
              void loadProducts();
            }}
            onOpenProduct={(p) => setSelectedProduct(p)}
            onAddToCart={(p) => {
              void handleAddToCart(p, 1);
            }}
          />
        )}

        {activeView === 'checkout' && (
          <CheckoutView
            items={cartItems}
            onBackToStore={() => handleNavigate('storefront')}
            onOrderSuccess={handleOrderSuccess}
            onTrackOrder={(orderNumber) => {
              setTrackedOrderNumber(orderNumber);
              handleNavigate('orders');
            }}
          />
        )}

        {activeView === 'orders' && (
          <OrdersView
            initialOrderNumber={trackedOrderNumber}
            onBackToStore={() => handleNavigate('storefront')}
          />
        )}

        {activeView === 'admin' && (
          <AdminDashboardView
            onBackToStore={() => handleNavigate('storefront')}
            onCatalogMutated={() => {
              void loadProducts();
            }}
          />
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="font-display text-lg font-semibold text-slate-900">
              Alder &amp; Stone
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Architectural workspace objects, lighting, and stoneware.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600">
            <button
              type="button"
              onClick={() => handleNavigate('storefront', 'catalog-section')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Catalog
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('orders')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Order Tracking
            </button>
            <span className="text-slate-400">
              © {new Date().getFullYear()} Alder &amp; Stone
            </span>
          </div>
        </div>
      </footer>

      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={(product, qty) => {
          void handleAddToCart(product, qty);
        }}
      />

      <CartDrawer
        open={cartOpen}
        items={cartItems}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={(productId, qty) => {
          void handleUpdateCartQuantity(productId, qty);
        }}
        onCheckout={() => {
          setCartOpen(false);
          handleNavigate('checkout');
        }}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-3 bg-slate-900 text-white text-xs font-medium rounded-lg shadow-lg flex items-center gap-4"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="text-blue-300 hover:text-blue-200 underline underline-offset-2 cursor-pointer"
          >
            View Bag
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <StorefrontApp />
    </AuthProvider>
  );
}
