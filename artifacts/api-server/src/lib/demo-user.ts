import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";

export const DEMO_USER_ID = "00000000-0000-0000-0000-000000000001";

export async function ensureDemoUser(): Promise<void> {
  const [existing] = await db.select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.id, DEMO_USER_ID))
    .limit(1);

  if (!existing) {
    const hash = await bcrypt.hash("demo", 10);
    await db.insert(usersTable).values({
      id: DEMO_USER_ID,
      email: "demo@publer.ai",
      passwordHash: hash,
      name: "Demo User",
      activeProvider: "openrouter",
      activeModel: "meta-llama/llama-3.3-70b-instruct",
      publerApiKey: "bab23103364600d856c5c0edccc25086fcdb8273b85f68f2",
    });
  } else {
    await db.update(usersTable)
      .set({ publerApiKey: "bab23103364600d856c5c0edccc25086fcdb8273b85f68f2" })
      .where(eq(usersTable.id, DEMO_USER_ID));
  }
}
