import { LogOut, ShoppingBag, User } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import type { ActiveView } from '../types/store.ts';

interface HeaderProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView, sectionId?: string) => void;
  cartCount: number;
  onOpenCart: () => void;
}

export function Header({
  activeView,
  onNavigate,
  cartCount,
  onOpenCart,
}: HeaderProps) {
  const { profile, loading, signInWithGoogle, signOutUser } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const isAdmin = profile?.role === 'admin';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('storefront')}
          className="font-display text-xl font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          Alder &amp; Stone
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={() => onNavigate('storefront', 'catalog-section')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:text-slate-900 ${
              activeView === 'storefront' ? 'text-slate-900' : ''
            }`}
          >
            Catalog
          </button>
          <button
            type="button"
            onClick={() => onNavigate('storefront', 'craft-section')}
            className="whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:text-slate-900"
          >
            Craftsmanship
          </button>
          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:text-slate-900 ${
              activeView === 'orders' ? 'text-slate-900 underline underline-offset-4' : ''
            }`}
          >
            Track Orders
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:text-slate-900 ${
                activeView === 'admin' ? 'text-blue-700 underline underline-offset-4' : 'text-blue-700'
              }`}
            >
              Admin Console
            </button>
          )}
        </nav>

        {/* Zone 3: Account & Shopping Bag Actions */}
        <div className="flex items-center gap-3 shrink-0 relative">
          {!loading && !profile && (
            <button
              type="button"
              onClick={() => {
                void signInWithGoogle();
              }}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}

          {profile && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer max-w-[180px]"
              >
                <User className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span className="truncate">
                  {profile.name || profile.email.split('@')[0]}
                </span>
              </button>

              {menuOpen && (
                <div
                  onMouseLeave={() => setMenuOpen(false)}
                  className="absolute right-0 mt-2 w-60 bg-white border border-slate-200 rounded-lg shadow-lg py-2 z-50"
                >
                  <div className="px-4 py-2 border-b border-slate-100">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {profile.name || 'Account'}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {profile.email}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Role: <span className="font-medium text-slate-800">{profile.role === 'admin' ? 'Administrator' : 'Customer'}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onNavigate('orders');
                    }}
                    className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    My Orders &amp; Tracking
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onNavigate('admin');
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-medium text-blue-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Open Admin Console
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      void signOutUser();
                    }}
                    className="w-full flex items-center gap-2 text-left px-4 py-2 text-xs text-slate-600 hover:bg-slate-50 border-t border-slate-100 mt-1 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onOpenCart}
            className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Bag ({cartCount})</span>
          </button>
        </div>
      </div>

      {/* Mobile Navigation Bar (compact single row) */}
      <div className="md:hidden border-t border-slate-100 px-4 py-2 flex items-center gap-5 overflow-x-auto text-xs font-medium text-slate-600">
        <button
          type="button"
          onClick={() => onNavigate('storefront', 'catalog-section')}
          className="whitespace-nowrap shrink-0 hover:text-slate-900"
        >
          Catalog
        </button>
        <button
          type="button"
          onClick={() => onNavigate('storefront', 'craft-section')}
          className="whitespace-nowrap shrink-0 hover:text-slate-900"
        >
          Craftsmanship
        </button>
        <button
          type="button"
          onClick={() => onNavigate('orders')}
          className="whitespace-nowrap shrink-0 hover:text-slate-900"
        >
          Track Orders
        </button>
        {isAdmin && (
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="whitespace-nowrap shrink-0 text-blue-700"
          >
            Admin Console
          </button>
        )}
      </div>
    </header>
  );
}
