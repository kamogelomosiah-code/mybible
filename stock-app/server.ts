// Runs the stock app on its own: `npm run dev` here (with Vite) or `npm start` after `npm run build`.
// On Render the Bible site's server.mjs serves it instead, at /stock (see ../README.md).
import express from "express";
import path from "path";
import { createStockApi } from "./api";

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const production = process.env.NODE_ENV === "production";

async function startServer() {
  const app = createStockApi({ demo: !production, trustProxy: Boolean(process.env.RENDER) });
  if (!production) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
