import { and, asc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { cartItems, products } from './schema.ts';

export interface HydratedCartItem {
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

export async function getCartForUser(userId: number): Promise<HydratedCartItem[]> {
  try {
    const rows = await db
      .select({
        productId: products.id,
        sku: products.sku,
        name: products.name,
        slug: products.slug,
        category: products.category,
        priceCents: products.priceCents,
        stock: products.stock,
        imageUrl: products.imageUrl,
        isActive: products.isActive,
        quantity: cartItems.quantity,
      })
      .from(cartItems)
      .innerJoin(products, eq(cartItems.productId, products.id))
      .where(eq(cartItems.userId, userId))
      .orderBy(asc(cartItems.id));

    return rows
      .filter((r) => r.isActive && r.stock > 0)
      .map((r) => ({
        productId: r.productId,
        sku: r.sku,
        name: r.name,
        slug: r.slug,
        category: r.category,
        priceCents: r.priceCents,
        stock: r.stock,
        imageUrl: r.imageUrl,
        quantity: Math.min(r.quantity, r.stock),
      }));
  } catch (error) {
    console.error('Database error in getCartForUser:', error);
    throw new Error('Failed to load shopping bag.', { cause: error });
  }
}

export async function setCartItemQuantity(
  userId: number,
  productId: number,
  quantity: number,
): Promise<HydratedCartItem[]> {
  try {
    if (quantity <= 0) {
      await db
        .delete(cartItems)
        .where(
          and(eq(cartItems.userId, userId), eq(cartItems.productId, productId)),
        );
      return getCartForUser(userId);
    }

    const prodRows = await db
      .select()
      .from(products)
      .where(and(eq(products.id, productId), eq(products.isActive, true)))
      .limit(1);

    if (prodRows.length === 0) {
      throw new Error('PRODUCT_NOT_FOUND');
    }

    const product = prodRows[0];
    if (product.stock <= 0) {
      throw new Error('OUT_OF_STOCK');
    }

    const safeQty = Math.min(quantity, product.stock);

    await db
      .insert(cartItems)
      .values({
        userId,
        productId,
        quantity: safeQty,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [cartItems.userId, cartItems.productId],
        set: {
          quantity: safeQty,
          updatedAt: new Date(),
        },
      });

    return getCartForUser(userId);
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === 'PRODUCT_NOT_FOUND' || error.message === 'OUT_OF_STOCK')
    ) {
      throw error;
    }
    console.error('Database error in setCartItemQuantity:', error);
    throw new Error('Failed to update shopping bag.', { cause: error });
  }
}

export async function mergeGuestCart(
  userId: number,
  items: Array<{ productId: number; quantity: number }>,
): Promise<HydratedCartItem[]> {
  try {
    for (const item of items) {
      if (!Number.isInteger(item.productId) || item.quantity <= 0) continue;

      const prodRows = await db
        .select()
        .from(products)
        .where(and(eq(products.id, item.productId), eq(products.isActive, true)))
        .limit(1);
      if (prodRows.length === 0 || prodRows[0].stock <= 0) continue;

      const existing = await db
        .select()
        .from(cartItems)
        .where(
          and(
            eq(cartItems.userId, userId),
            eq(cartItems.productId, item.productId),
          ),
        )
        .limit(1);

      const nextQty = Math.min(
        (existing[0]?.quantity ?? 0) + item.quantity,
        prodRows[0].stock,
      );

      await db
        .insert(cartItems)
        .values({
          userId,
          productId: item.productId,
          quantity: nextQty,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [cartItems.userId, cartItems.productId],
          set: {
            quantity: nextQty,
            updatedAt: new Date(),
          },
        });
    }

    return getCartForUser(userId);
  } catch (error) {
    console.error('Database error in mergeGuestCart:', error);
    throw new Error('Failed to synchronize shopping bag.', { cause: error });
  }
}

export async function clearCartForUser(userId: number): Promise<void> {
  try {
    await db.delete(cartItems).where(eq(cartItems.userId, userId));
  } catch (error) {
    console.error('Database error in clearCartForUser:', error);
    throw new Error('Failed to clear shopping bag.', { cause: error });
  }
}
