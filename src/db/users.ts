import { desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { users } from './schema.ts';
import type { UserRow } from './schema.ts';

const INITIAL_ADMIN_EMAIL = (
  process.env.ADMIN_EMAIL || 'santhoshanandraj70@gmail.com'
).toLowerCase();

export async function getOrCreateUser(
  uid: string,
  email: string,
  name = '',
): Promise<UserRow> {
  try {
    const normalizedEmail = email.trim().toLowerCase();
    const isInitialAdmin = normalizedEmail === INITIAL_ADMIN_EMAIL;

    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (existing.length > 0) {
      const current = existing[0];
      const nextRole = isInitialAdmin ? 'admin' : current.role;
      const nextName = name.trim() || current.name;
      if (
        current.email !== normalizedEmail ||
        current.role !== nextRole ||
        current.name !== nextName
      ) {
        const updated = await db
          .update(users)
          .set({
            email: normalizedEmail,
            name: nextName,
            role: nextRole,
          })
          .where(eq(users.uid, uid))
          .returning();
        return updated[0];
      }
      return current;
    }

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        name: name.trim(),
        role: isInitialAdmin ? 'admin' : 'user',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail,
          name: name.trim(),
        },
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Database error in getOrCreateUser:', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
  }
}

export async function listAllUsers(): Promise<UserRow[]> {
  try {
    return await db.select().from(users).orderBy(desc(users.createdAt));
  } catch (error) {
    console.error('Database error in listAllUsers:', error);
    throw new Error('Failed to retrieve user directory.', { cause: error });
  }
}

export async function updateUserRole(
  userId: number,
  role: 'admin' | 'user',
): Promise<UserRow | null> {
  try {
    const updated = await db
      .update(users)
      .set({ role })
      .where(eq(users.id, userId))
      .returning();
    return updated[0] ?? null;
  } catch (error) {
    console.error('Database error in updateUserRole:', error);
    throw new Error('Failed to update user role.', { cause: error });
  }
}
