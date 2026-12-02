import { and, desc, eq, gte, inArray, ne, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { cartItems, orderItems, orders, products } from './schema.ts';
import type { OrderItemRow, OrderRow } from './schema.ts';

export const FREE_SHIPPING_THRESHOLD_CENTS = 25000;
export const FLAT_SHIPPING_CENTS = 1800;

export const ALLOWED_ORDER_STATUSES = [
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
] as const;

export type OrderStatus = (typeof ALLOWED_ORDER_STATUSES)[number];

export interface OrderWithItems extends OrderRow {
  items: OrderItemRow[];
}

export interface CreateOrderInput {
  userId: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingPostalCode: string;
  paymentMethod: 'card' | 'cod';
  notes?: string;
  items: Array<{ productId: number; quantity: number }>;
}

function generateOrderNumber(): string {
  const year = new Date().getFullYear();
  const suffix = Math.floor(10000 + Math.random() * 90000);
  return `AS-${year}-${suffix}`;
}

export async function createOrderTransactional(
  input: CreateOrderInput,
): Promise<OrderWithItems> {
  try {
    return await db.transaction(async (tx) => {
      if (!input.items || input.items.length === 0) {
        throw new Error('EMPTY_CART');
      }

      const consolidated = new Map<number, number>();
      for (const item of input.items) {
        if (!Number.isInteger(item.productId) || !Number.isInteger(item.quantity) || item.quantity <= 0) {
          throw new Error('INVALID_ITEM');
        }
        consolidated.set(
          item.productId,
          (consolidated.get(item.productId) ?? 0) + item.quantity,
        );
      }

      const resolvedItems: Array<{
        productId: number;
        productName: string;
        productSku: string;
        productImage: string;
        unitPriceCents: number;
        quantity: number;
      }> = [];

      let subtotalCents = 0;

      for (const [productId, quantity] of consolidated.entries()) {
        const decremented = await tx
          .update(products)
          .set({
            stock: sql`${products.stock} - ${quantity}`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(products.id, productId),
              eq(products.isActive, true),
              gte(products.stock, quantity),
            ),
          )
          .returning();

        if (decremented.length === 0) {
          const check = await tx
            .select({ name: products.name, stock: products.stock, isActive: products.isActive })
            .from(products)
            .where(eq(products.id, productId))
            .limit(1);

          if (check.length === 0 || !check[0].isActive) {
            throw new Error('PRODUCT_UNAVAILABLE');
          }
          throw new Error(`INSUFFICIENT_STOCK:${check[0].name}:${check[0].stock}`);
        }

        const product = decremented[0];
        subtotalCents += product.priceCents * quantity;
        resolvedItems.push({
          productId: product.id,
          productName: product.name,
          productSku: product.sku,
          productImage: product.imageUrl,
          unitPriceCents: product.priceCents,
          quantity,
        });
      }

      const shippingCents =
        subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : FLAT_SHIPPING_CENTS;
      const totalCents = subtotalCents + shippingCents;
      const orderNumber = generateOrderNumber();

      const [createdOrder] = await tx
        .insert(orders)
        .values({
          orderNumber,
          userId: input.userId,
          customerName: input.customerName.trim(),
          customerEmail: input.customerEmail.trim().toLowerCase(),
          customerPhone: input.customerPhone.trim(),
          shippingAddress: input.shippingAddress.trim(),
          shippingCity: input.shippingCity.trim(),
          shippingPostalCode: input.shippingPostalCode.trim(),
          paymentMethod: input.paymentMethod,
          status: 'confirmed',
          trackingCode: '',
          subtotalCents,
          shippingCents,
          totalCents,
          notes: (input.notes ?? '').trim(),
        })
        .returning();

      const insertedItems = await tx
        .insert(orderItems)
        .values(
          resolvedItems.map((item) => ({
            orderId: createdOrder.id,
            ...item,
          })),
        )
        .returning();

      await tx.delete(cartItems).where(eq(cartItems.userId, input.userId));

      return {
        ...createdOrder,
        items: insertedItems,
      };
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === 'EMPTY_CART' ||
        error.message === 'INVALID_ITEM' ||
        error.message === 'PRODUCT_UNAVAILABLE' ||
        error.message.startsWith('INSUFFICIENT_STOCK:'))
    ) {
      throw error;
    }
    console.error('Database error in createOrderTransactional:', error);
    throw new Error('Failed to place order. Please try again.', { cause: error });
  }
}

async function attachItemsToOrders(orderRows: OrderRow[]): Promise<OrderWithItems[]> {
  if (orderRows.length === 0) return [];
  const orderIds = orderRows.map((o) => o.id);
  const allItems = await db
    .select()
    .from(orderItems)
    .where(inArray(orderItems.orderId, orderIds));

  const grouped = new Map<number, OrderItemRow[]>();
  for (const item of allItems) {
    const list = grouped.get(item.orderId) ?? [];
    list.push(item);
    grouped.set(item.orderId, list);
  }

  return orderRows.map((o) => ({
    ...o,
    items: grouped.get(o.id) ?? [],
  }));
}

export async function listOrdersForUser(userId: number): Promise<OrderWithItems[]> {
  try {
    const rows = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, userId))
      .orderBy(desc(orders.createdAt));

    return await attachItemsToOrders(rows);
  } catch (error) {
    console.error('Database error in listOrdersForUser:', error);
    throw new Error('Failed to load your order history.', { cause: error });
  }
}

export async function getOrderByNumber(
  orderNumber: string,
  requesterUserId: number,
  isAdmin: boolean,
): Promise<OrderWithItems | null> {
  try {
    const rows = await db
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, orderNumber.trim().toUpperCase()))
      .limit(1);

    if (rows.length === 0) return null;
    const order = rows[0];
    if (!isAdmin && order.userId !== requesterUserId) {
      throw new Error('FORBIDDEN');
    }
    const [hydrated] = await attachItemsToOrders([order]);
    return hydrated;
  } catch (error) {
    if (error instanceof Error && error.message === 'FORBIDDEN') {
      throw error;
    }
    console.error('Database error in getOrderByNumber:', error);
    throw new Error('Failed to look up order.', { cause: error });
  }
}

export async function listAllOrdersAdmin(
  statusFilter?: string,
): Promise<OrderWithItems[]> {
  try {
    const whereClause =
      statusFilter && statusFilter !== 'all'
        ? eq(orders.status, statusFilter)
        : undefined;

    const rows = await db
      .select()
      .from(orders)
      .where(whereClause)
      .orderBy(desc(orders.createdAt));

    return await attachItemsToOrders(rows);
  } catch (error) {
    console.error('Database error in listAllOrdersAdmin:', error);
    throw new Error('Failed to load store orders.', { cause: error });
  }
}

export async function updateOrderStatusAdmin(
  orderId: number,
  status: OrderStatus,
  trackingCode?: string,
): Promise<OrderWithItems | null> {
  try {
    const updates: Record<string, unknown> = {
      status,
      updatedAt: new Date(),
    };
    if (trackingCode !== undefined) {
      updates.trackingCode = trackingCode.trim();
    }

    const updated = await db
      .update(orders)
      .set(updates)
      .where(eq(orders.id, orderId))
      .returning();

    if (updated.length === 0) return null;
    const [hydrated] = await attachItemsToOrders([updated[0]]);
    return hydrated;
  } catch (error) {
    console.error('Database error in updateOrderStatusAdmin:', error);
    throw new Error('Failed to update order status.', { cause: error });
  }
}

export interface AdminStats {
  totalRevenueCents: number;
  totalOrders: number;
  pendingFulfillment: number;
  activeProducts: number;
  lowStockCount: number;
}

export async function getAdminDashboardStats(): Promise<AdminStats> {
  try {
    const [revResult] = await db
      .select({
        revenue: sql<number>`coalesce(sum(${orders.totalCents}), 0)::int`,
        count: sql<number>`count(*)::int`,
      })
      .from(orders)
      .where(ne(orders.status, 'cancelled'));

    const [pendingResult] = await db
      .select({
        count: sql<number>`count(*)::int`,
      })
      .from(orders)
      .where(inArray(orders.status, ['confirmed', 'processing']));

    const [prodResult] = await db
      .select({
        active: sql<number>`count(*) filter (where ${products.isActive} = true)::int`,
        lowStock: sql<number>`count(*) filter (where ${products.isActive} = true and ${products.stock} <= 5)::int`,
      })
      .from(products);

    return {
      totalRevenueCents: revResult?.revenue ?? 0,
      totalOrders: revResult?.count ?? 0,
      pendingFulfillment: pendingResult?.count ?? 0,
      activeProducts: prodResult?.active ?? 0,
      lowStockCount: prodResult?.lowStock ?? 0,
    };
  } catch (error) {
    console.error('Database error in getAdminDashboardStats:', error);
    throw new Error('Failed to load dashboard metrics.', { cause: error });
  }
}
