import { app } from "./app.js";
import { env } from "./config/env.js";
import { ensureBootstrapData } from "./db/bootstrap.js";

if (!process.env.VERCEL) {
  ensureBootstrapData()
    .then(() => {
      console.log("MongoDB connected and bootstrap roles/company verified.");
    })
    .catch((err) => {
      console.warn(
        "MongoDB bootstrap skipped at startup (check MONGODB_URI):",
        err instanceof Error ? err.message : err
      );
    });

  app.listen(env.port, () => {
    console.log(`ATS backend listening on http://localhost:${env.port}`);
  });
}

export { app };
export default app;
