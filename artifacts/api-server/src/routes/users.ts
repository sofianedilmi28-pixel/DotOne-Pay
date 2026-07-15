import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

function formatUser(user: typeof usersTable.$inferSelect) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    avatar: user.avatar,
    phone: user.phone,
    country: user.country,
    kycStatus: user.kycStatus,
    strigaUserId: user.strigaUserId ?? null,
    isOnboarded: !!user.strigaUserId,
    createdAt: user.createdAt,
  };
}

router.get("/users/me", async (req, res) => {
  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, 1));
    if (!user) return res.status(404).json({ error: "User not found" });
    return res.json(formatUser(user));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/users/me", async (req, res) => {
  try {
    const { fullName, phone, country, avatar } = req.body;
    const updates: Record<string, unknown> = {};
    if (fullName !== undefined) updates.fullName = fullName;
    if (phone !== undefined) updates.phone = phone;
    if (country !== undefined) updates.country = country;
    if (avatar !== undefined) updates.avatar = avatar;

    const [updated] = await db
      .update(usersTable)
      .set(updates)
      .where(eq(usersTable.id, 1))
      .returning();
    if (!updated) return res.status(404).json({ error: "User not found" });
    return res.json(formatUser(updated));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
