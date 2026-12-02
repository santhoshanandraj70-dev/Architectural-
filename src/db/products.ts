import { and, asc, desc, eq, ilike, or, sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import { db } from './index.ts';
import { orderItems, products } from './schema.ts';
import type { ProductRow } from './schema.ts';

export interface ProductQueryOptions {
  category?: string;
  search?: string;
  sort?: string;
  includeInactive?: boolean;
}

export interface ProductInput {
  sku: string;
  name: string;
  slug?: string;
  category: string;
  description: string;
  dimensions?: string;
  materials?: string;
  priceCents: number;
  stock: number;
  imageUrl?: string;
  featured?: boolean;
  isActive?: boolean;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function listProducts(
  options: ProductQueryOptions = {},
): Promise<ProductRow[]> {
  try {
    const conditions: SQL[] = [];

    if (!options.includeInactive) {
      conditions.push(eq(products.isActive, true));
    }

    if (options.category && options.category !== 'All') {
      conditions.push(eq(products.category, options.category));
    }

    if (options.search && options.search.trim().length > 0) {
      const pattern = `%${options.search.trim()}%`;
      const searchCond = or(
        ilike(products.name, pattern),
        ilike(products.description, pattern),
        ilike(products.sku, pattern),
        ilike(products.materials, pattern),
      );
      if (searchCond) {
        conditions.push(searchCond);
      }
    }

    const orderBy =
      options.sort === 'price_asc'
        ? [asc(products.priceCents), asc(products.id)]
        : options.sort === 'price_desc'
          ? [desc(products.priceCents), asc(products.id)]
          : options.sort === 'newest'
            ? [desc(products.createdAt), desc(products.id)]
            : [desc(products.featured), asc(products.id)];

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    return await db
      .select()
      .from(products)
      .where(whereClause)
      .orderBy(...orderBy);
  } catch (error) {
    console.error('Database error in listProducts:', error);
    throw new Error('Failed to load product catalog.', { cause: error });
  }
}

export async function getProductById(id: number): Promise<ProductRow | null> {
  try {
    const rows = await db
      .select()
      .from(products)
      .where(eq(products.id, id))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database error in getProductById:', error);
    throw new Error('Failed to load product details.', { cause: error });
  }
}

export async function getProductBySlug(slug: string): Promise<ProductRow | null> {
  try {
    const rows = await db
      .select()
      .from(products)
      .where(eq(products.slug, slug))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database error in getProductBySlug:', error);
    throw new Error('Failed to load product details.', { cause: error });
  }
}

export async function createProduct(input: ProductInput): Promise<ProductRow> {
  try {
    const baseSlug = slugify(input.slug || input.name) || `item-${Date.now()}`;
    const existingSlug = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.slug, baseSlug))
      .limit(1);
    const finalSlug =
      existingSlug.length > 0 ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const inserted = await db
      .insert(products)
      .values({
        sku: input.sku.trim().toUpperCase(),
        name: input.name.trim(),
        slug: finalSlug,
        category: input.category.trim(),
        description: input.description.trim(),
        dimensions: (input.dimensions ?? '').trim(),
        materials: (input.materials ?? '').trim(),
        priceCents: input.priceCents,
        stock: input.stock,
        imageUrl: (input.imageUrl ?? '').trim(),
        featured: Boolean(input.featured),
        isActive: input.isActive !== undefined ? Boolean(input.isActive) : true,
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Database error in createProduct:', error);
    throw new Error('Failed to create product. Ensure SKU is unique.', { cause: error });
  }
}

export async function updateProduct(
  id: number,
  input: Partial<ProductInput>,
): Promise<ProductRow | null> {
  try {
    const updates: Record<string, unknown> = {
      updatedAt: new Date(),
    };
    if (input.sku !== undefined) updates.sku = input.sku.trim().toUpperCase();
    if (input.name !== undefined) updates.name = input.name.trim();
    if (input.category !== undefined) updates.category = input.category.trim();
    if (input.description !== undefined) updates.description = input.description.trim();
    if (input.dimensions !== undefined) updates.dimensions = input.dimensions.trim();
    if (input.materials !== undefined) updates.materials = input.materials.trim();
    if (input.priceCents !== undefined) updates.priceCents = input.priceCents;
    if (input.stock !== undefined) updates.stock = input.stock;
    if (input.imageUrl !== undefined) updates.imageUrl = input.imageUrl.trim();
    if (input.featured !== undefined) updates.featured = Boolean(input.featured);
    if (input.isActive !== undefined) updates.isActive = Boolean(input.isActive);

    const updated = await db
      .update(products)
      .set(updates)
      .where(eq(products.id, id))
      .returning();

    return updated[0] ?? null;
  } catch (error) {
    console.error('Database error in updateProduct:', error);
    throw new Error('Failed to update product.', { cause: error });
  }
}

export async function deleteOrArchiveProduct(
  id: number,
): Promise<{ deleted: boolean; archived: boolean } | null> {
  try {
    const existing = await getProductById(id);
    if (!existing) return null;

    const refs = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(orderItems)
      .where(eq(orderItems.productId, id));

    const orderCount = refs[0]?.count ?? 0;
    if (orderCount > 0) {
      await db
        .update(products)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(products.id, id));
      return { deleted: false, archived: true };
    }

    await db.delete(products).where(eq(products.id, id));
    return { deleted: true, archived: false };
  } catch (error) {
    console.error('Database error in deleteOrArchiveProduct:', error);
    throw new Error('Failed to remove product.', { cause: error });
  }
}
