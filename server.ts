import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { requireAdmin, requireAuth } from './src/middleware/auth.ts';
import type { AuthRequest } from './src/middleware/auth.ts';
import {
  createProduct,
  deleteOrArchiveProduct,
  listProducts,
  getProductBySlug,
  updateProduct,
} from './src/db/products.ts';
import {
  clearCartForUser,
  getCartForUser,
  mergeGuestCart,
  setCartItemQuantity,
} from './src/db/cart.ts';
import {
  ALLOWED_ORDER_STATUSES,
  createOrderTransactional,
  getAdminDashboardStats,
  getOrderByNumber,
  listAllOrdersAdmin,
  listOrdersForUser,
  updateOrderStatusAdmin,
} from './src/db/orders.ts';
import type { OrderStatus } from './src/db/orders.ts';
import { listAllUsers, updateUserRole } from './src/db/users.ts';

const ALLOWED_CATEGORIES = ['Lighting', 'Tableware', 'Workspace'] as const;

function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const app = express();
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Current authenticated user profile & role
app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
  res.json({ user: req.dbUser });
});

// Public Storefront Catalog
app.get('/api/products', async (req, res) => {
  try {
    const category =
      typeof req.query.category === 'string' ? req.query.category : undefined;
    const search =
      typeof req.query.search === 'string' ? req.query.search : undefined;
    const sort = typeof req.query.sort === 'string' ? req.query.sort : undefined;

    const items = await listProducts({
      category,
      search,
      sort,
      includeInactive: false,
    });
    res.json({ products: items });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to load products.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/products/:slug', async (req, res) => {
  try {
    const product = await getProductBySlug(req.params.slug);
    if (!product || !product.isActive) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    res.json({ product });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to load product.';
    res.status(500).json({ error: message });
  }
});

// Persistent Shopping Cart (Authenticated)
app.get('/api/cart', requireAuth, async (req: AuthRequest, res) => {
  try {
    const items = await getCartForUser(req.dbUser!.id);
    res.json({ items });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to load shopping bag.';
    res.status(500).json({ error: message });
  }
});

app.put('/api/cart', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { productId, quantity } = req.body ?? {};
    if (!Number.isInteger(productId) || !Number.isInteger(quantity)) {
      res.status(400).json({ error: 'Valid productId and integer quantity are required.' });
      return;
    }

    const items = await setCartItemQuantity(req.dbUser!.id, productId, quantity);
    res.json({ items });
  } catch (error) {
    if (error instanceof Error && error.message === 'PRODUCT_NOT_FOUND') {
      res.status(404).json({ error: 'Product is no longer available.' });
      return;
    }
    if (error instanceof Error && error.message === 'OUT_OF_STOCK') {
      res.status(409).json({ error: 'This item is currently out of stock.' });
      return;
    }
    const message =
      error instanceof Error ? error.message : 'Failed to update bag.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/cart/merge', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const items = await mergeGuestCart(req.dbUser!.id, rawItems);
    res.json({ items });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to synchronize bag.';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/cart', requireAuth, async (req: AuthRequest, res) => {
  try {
    await clearCartForUser(req.dbUser!.id);
    res.json({ items: [] });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to clear bag.';
    res.status(500).json({ error: message });
  }
});

// Orders & Checkout (Authenticated)
app.post('/api/orders', requireAuth, async (req: AuthRequest, res) => {
  try {
    const {
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress,
      shippingCity,
      shippingPostalCode,
      paymentMethod,
      notes,
      items,
    } = req.body ?? {};

    if (
      typeof customerName !== 'string' ||
      customerName.trim().length < 2 ||
      typeof customerEmail !== 'string' ||
      !customerEmail.includes('@') ||
      typeof customerPhone !== 'string' ||
      customerPhone.trim().length < 5 ||
      typeof shippingAddress !== 'string' ||
      shippingAddress.trim().length < 5 ||
      typeof shippingCity !== 'string' ||
      shippingCity.trim().length < 2 ||
      typeof shippingPostalCode !== 'string' ||
      shippingPostalCode.trim().length < 3
    ) {
      res.status(400).json({
        error: 'Please provide complete recipient and shipping address details.',
      });
      return;
    }

    if (paymentMethod !== 'card' && paymentMethod !== 'cod') {
      res.status(400).json({ error: 'Invalid payment method selected.' });
      return;
    }

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Your shopping bag is empty.' });
      return;
    }

    const order = await createOrderTransactional({
      userId: req.dbUser!.id,
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress,
      shippingCity,
      shippingPostalCode,
      paymentMethod,
      notes: typeof notes === 'string' ? notes : '',
      items,
    });

    res.status(201).json({ order });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'EMPTY_CART' || error.message === 'INVALID_ITEM') {
        res.status(400).json({ error: 'Order items are invalid or empty.' });
        return;
      }
      if (error.message === 'PRODUCT_UNAVAILABLE') {
        res.status(409).json({ error: 'One or more products are no longer available.' });
        return;
      }
      if (error.message.startsWith('INSUFFICIENT_STOCK:')) {
        const [, name, remaining] = error.message.split(':');
        res.status(409).json({
          error: `Insufficient stock for ${name}. Only ${remaining} available.`,
        });
        return;
      }
    }
    const message =
      error instanceof Error ? error.message : 'Unable to complete checkout.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/orders', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userOrders = await listOrdersForUser(req.dbUser!.id);
    res.json({ orders: userOrders });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to load orders.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/orders/:orderNumber', requireAuth, async (req: AuthRequest, res) => {
  try {
    const orderNumber = String(req.params.orderNumber || '');
    const order = await getOrderByNumber(
      orderNumber,
      req.dbUser!.id,
      req.dbUser!.role === 'admin',
    );
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    res.json({ order });
  } catch (error) {
    if (error instanceof Error && error.message === 'FORBIDDEN') {
      res.status(403).json({ error: 'You do not have permission to view this order.' });
      return;
    }
    const message =
      error instanceof Error ? error.message : 'Failed to retrieve order.';
    res.status(500).json({ error: message });
  }
});

// Admin Store Management APIs (Role-Based Access: Admin Only)
app.get('/api/admin/stats', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const stats = await getAdminDashboardStats();
    res.json({ stats });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to load store stats.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/admin/products', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const items = await listProducts({ includeInactive: true, sort: 'newest' });
    res.json({ products: items });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to load catalog.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/admin/products', requireAuth, requireAdmin, async (req, res) => {
  try {
    const {
      sku,
      name,
      category,
      description,
      dimensions,
      materials,
      priceCents,
      stock,
      imageUrl,
      featured,
      isActive,
    } = req.body ?? {};

    if (
      typeof sku !== 'string' ||
      sku.trim().length < 2 ||
      typeof name !== 'string' ||
      name.trim().length < 2 ||
      typeof category !== 'string' ||
      !ALLOWED_CATEGORIES.includes(category as (typeof ALLOWED_CATEGORIES)[number]) ||
      typeof description !== 'string' ||
      description.trim().length < 5 ||
      !Number.isInteger(priceCents) ||
      priceCents < 100 ||
      !Number.isInteger(stock) ||
      stock < 0
    ) {
      res.status(400).json({
        error: 'Provide valid SKU, name, category, description, positive price, and stock.',
      });
      return;
    }

    if (typeof imageUrl === 'string' && !isSafeImageUrl(imageUrl)) {
      res.status(400).json({ error: 'Invalid product image URL.' });
      return;
    }

    const created = await createProduct({
      sku,
      name,
      category,
      description,
      dimensions: typeof dimensions === 'string' ? dimensions : '',
      materials: typeof materials === 'string' ? materials : '',
      priceCents,
      stock,
      imageUrl: typeof imageUrl === 'string' ? imageUrl : '',
      featured: Boolean(featured),
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });

    res.status(201).json({ product: created });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to create product.';
    res.status(500).json({ error: message });
  }
});

app.patch('/api/admin/products/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }

    const body = req.body ?? {};
    if (
      body.category !== undefined &&
      !ALLOWED_CATEGORIES.includes(body.category)
    ) {
      res.status(400).json({ error: 'Invalid category.' });
      return;
    }
    if (
      body.priceCents !== undefined &&
      (!Number.isInteger(body.priceCents) || body.priceCents < 100)
    ) {
      res.status(400).json({ error: 'Price must be an integer >= 100 cents.' });
      return;
    }
    if (
      body.stock !== undefined &&
      (!Number.isInteger(body.stock) || body.stock < 0)
    ) {
      res.status(400).json({ error: 'Stock must be a non-negative integer.' });
      return;
    }
    if (typeof body.imageUrl === 'string' && !isSafeImageUrl(body.imageUrl)) {
      res.status(400).json({ error: 'Invalid product image URL.' });
      return;
    }

    const updated = await updateProduct(id, {
      sku: typeof body.sku === 'string' ? body.sku : undefined,
      name: typeof body.name === 'string' ? body.name : undefined,
      category: typeof body.category === 'string' ? body.category : undefined,
      description:
        typeof body.description === 'string' ? body.description : undefined,
      dimensions:
        typeof body.dimensions === 'string' ? body.dimensions : undefined,
      materials: typeof body.materials === 'string' ? body.materials : undefined,
      priceCents: body.priceCents,
      stock: body.stock,
      imageUrl: typeof body.imageUrl === 'string' ? body.imageUrl : undefined,
      featured:
        body.featured !== undefined ? Boolean(body.featured) : undefined,
      isActive:
        body.isActive !== undefined ? Boolean(body.isActive) : undefined,
    });

    if (!updated) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    res.json({ product: updated });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to update product.';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/admin/products/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }

    const result = await deleteOrArchiveProduct(id);
    if (!result) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    res.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to remove product.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/admin/orders', requireAuth, requireAdmin, async (req, res) => {
  try {
    const status =
      typeof req.query.status === 'string' ? req.query.status : 'all';
    const items = await listAllOrdersAdmin(status);
    res.json({ orders: items });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to load orders.';
    res.status(500).json({ error: message });
  }
});

app.patch('/api/admin/orders/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid order ID.' });
      return;
    }

    const { status, trackingCode } = req.body ?? {};
    if (
      typeof status !== 'string' ||
      !ALLOWED_ORDER_STATUSES.includes(status as OrderStatus)
    ) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }

    const updated = await updateOrderStatusAdmin(
      id,
      status as OrderStatus,
      typeof trackingCode === 'string' ? trackingCode : undefined,
    );

    if (!updated) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    res.json({ order: updated });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to update order.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/admin/users', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const list = await listAllUsers();
    res.json({ users: list });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to load users.';
    res.status(500).json({ error: message });
  }
});

app.patch(
  '/api/admin/users/:id/role',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid user ID.' });
        return;
      }

      const { role } = req.body ?? {};
      if (role !== 'admin' && role !== 'user') {
        res.status(400).json({ error: 'Role must be either admin or user.' });
        return;
      }

      if (id === req.dbUser!.id && role !== 'admin') {
        res.status(400).json({ error: 'You cannot revoke your own admin role.' });
        return;
      }

      const updated = await updateUserRole(id, role);
      if (!updated) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      res.json({ user: updated });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to update user role.';
      res.status(500).json({ error: message });
    }
  },
);

async function startServer() {
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Alder & Stone server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
