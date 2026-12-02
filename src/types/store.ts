export type UserRole = 'admin' | 'user';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: string;
}

export type ProductCategory = 'Lighting' | 'Tableware' | 'Workspace';

export interface Product {
  id: number;
  sku: string;
  name: string;
  slug: string;
  category: ProductCategory | string;
  description: string;
  dimensions: string;
  materials: string;
  priceCents: number;
  stock: number;
  imageUrl: string;
  featured: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  productId: number;
  sku: string;
  name: string;
  slug: string;
  category: string;
  priceCents: number;
  stock: number;
  imageUrl: string;
  quantity: number;
}

export type OrderStatus =
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number;
  productName: string;
  productSku: string;
  productImage: string;
  unitPriceCents: number;
  quantity: number;
}

export interface Order {
  id: number;
  orderNumber: string;
  userId: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingPostalCode: string;
  paymentMethod: 'card' | 'cod' | string;
  status: OrderStatus;
  trackingCode: string;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export interface AdminStats {
  totalRevenueCents: number;
  totalOrders: number;
  pendingFulfillment: number;
  activeProducts: number;
  lowStockCount: number;
}

export type ActiveView = 'storefront' | 'checkout' | 'orders' | 'admin';
