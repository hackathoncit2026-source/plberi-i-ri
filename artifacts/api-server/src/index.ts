import app from "./app";
import { logger } from "./lib/logger";
import { ensureDemoUser } from "./lib/demo-user";

const rawPort = process.env["PORT"] ?? "3001";
const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, () => {
  logger.info({ port }, "Server listening");
  ensureDemoUser().catch((e) => logger.error({ err: e }, "Failed to ensure demo user"));
});
