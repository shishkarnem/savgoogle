import express from "express";
import cors from "cors";
import fs from "fs";
import path from "path";
import { getDb } from "./backend/src/db/database";
import { executeProTalkQuery } from "./backend/src/db/protalk/client";
import { initCronJobs } from "./backend/src/cron/cronManager";
import adminRoutes from "./backend/src/admin/adminRoutes";
import fileRoutes from "./backend/src/admin/fileRoutes";
import appRoutes from "./backend/src/api/app";
import marketplaceRoutes from "./backend/src/api/marketplace/marketplaceRoutes";
import aiRoutes from "./backend/src/api/ai";
import voiceAiRouter from "./backend/src/api/voiceAiRoutes";
import proTalkDataRoutes, { proTalkFunctionsRouter } from "./backend/src/api/protalk";
import blogRoutes from "./backend/src/api/blog/blogRoutes";
import footerRoutes from "./backend/src/api/footer/footerRoutes";
import { ensureChannelWebhookInBackground } from "./backend/src/api/blog/channelBlogSyncService";
import telegramWebhookRoutes from "./backend/src/api/telegram/webhookRoutes";
import {
  isSearchBot,
  renderSemanticHtmlForBot,
  generateSitemapXml,
  generateDynamicRobotsTxt,
  generateLlmsTxt,
  generateRssXml,
  resolveSpaRouteStatus,
  SUPPORTED_DOMAINS,
  INDEXNOW_KEY
} from "./backend/src/services/seoPrerenderService";
import { getStaticAssetFallback } from "./backend/src/services/seo/staticAssetFallback";

function resolveRequestHost(req: express.Request): string {
  const qHost = typeof req.query?.host === "string" ? req.query.host.trim().toLowerCase() : "";
  if (qHost && SUPPORTED_DOMAINS.includes(qHost)) {
    return qHost;
  }
  return (
    req.get("x-forwarded-host") ||
    req.get("x-original-host") ||
    req.get("host") ||
    "sav-ai.ru"
  );
}

function loadOptionalDotEnv() {
  try {
    const envPath = path.join(process.cwd(), ".env");
    if (!fs.existsSync(envPath)) return;
    const raw = fs.readFileSync(envPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
  } catch (err) {
    console.warn("[Env Loader Note]", err);
  }
}

async function startServer() {
  loadOptionalDotEnv();

  const app = express();
  app.set("trust proxy", true);
  const PORT = Number(process.env.PORT) || 3000;

  const distPath = path.join(process.cwd(), "dist");
  const distIndexPath = path.join(distPath, "index.html");
  const isBundledRuntime = typeof __filename === "string" && __filename.endsWith(".cjs");
  const forceViteDev = process.env.FORCE_VITE_DEV === "true";
  const isProductionMode =
    !forceViteDev &&
    (process.env.NODE_ENV === "production" ||
      process.env.SERVE_DIST === "true" ||
      (isBundledRuntime && fs.existsSync(distIndexPath)));

  app.use(cors());
  app.use(express.json({ limit: "100mb" }));
  app.use(express.urlencoded({ extended: true, limit: "100mb" }));
  app.use(express.text({ limit: "100mb" }));
  app.use(express.raw({ limit: "100mb" }));

  // Initialize BD ProTalk & Cron Registry cleanly
  void (async () => {
    try {
      await getDb();
      console.log("[BD ProTalk] PostgreSQL database initialized successfully.");
      await initCronJobs();
      if (isProductionMode) {
        ensureChannelWebhookInBackground().catch(() => {});
      }
    } catch (err) {
      console.error("[Backend Init Error]", err);
    }
  })();

  // Mount Backend API Routes (shared across Dev, Preview, and Production)
  app.use(fileRoutes);
  app.use(voiceAiRouter);
  app.use("/api/voice", voiceAiRouter);
  app.use("/api/admin", adminRoutes);
  app.use("/api/marketplace", marketplaceRoutes);
  app.use("/api/v1/marketplace", marketplaceRoutes);
  app.use("/api/ai", aiRoutes);
  app.use("/api/v1/ai", aiRoutes);
  app.use("/api/v1/data", proTalkDataRoutes);
  app.use("/api/v1/functions", proTalkFunctionsRouter);
  app.use("/api/v1/blog", blogRoutes);
  app.use("/api/blog", blogRoutes);
  app.use("/api/v1/admin/blog", blogRoutes);
  app.use("/api/admin/blog", blogRoutes);
  app.use("/api/v1/telegram", telegramWebhookRoutes);
  app.use("/api/telegram", telegramWebhookRoutes);
  app.use("/api/v1", footerRoutes);
  app.use("/api", footerRoutes);
  app.use("/api/v1", appRoutes);
  app.use("/api", appRoutes);

  app.get("/api/health", async (_req, res) => {
    let dbConnected = false;
    try {
      const rows = await executeProTalkQuery<{ alive: number }>(
        "SELECT 1 AS alive",
        [],
        { timeoutMs: 8000, retries: 0, silentOnAbort: true }
      );
      dbConnected = Array.isArray(rows) && rows.length > 0;
    } catch {
      dbConnected = false;
    }

    res.json({
      status: dbConnected ? "ok" : "degraded",
      mode: isProductionMode ? "production" : "development",
      database: "bd-protalk",
      dbConnected,
      timestamp: new Date().toISOString()
    });
  });

  // Explicit JSON 404 for unmatched API routes (never fall back to index.html)
  app.use("/api", (req, res) => {
    res.status(404).json({
      success: false,
      error: `API endpoint not found: ${req.method} ${req.originalUrl}`
    });
  });

  // Dynamic Robots.txt endpoint tailored to current domain
  app.get("/robots.txt", (req, res) => {
    const rawHost = resolveRequestHost(req);
    const robots = generateDynamicRobotsTxt(rawHost);
    res.header("Content-Type", "text/plain; charset=utf-8");
    res.send(robots);
  });

  // Dynamic Sitemap.xml endpoint tailored to current domain
  app.get("/sitemap.xml", async (req, res) => {
    try {
      const host = resolveRequestHost(req);
      const xml = await generateSitemapXml(host);
      res.header("Content-Type", "application/xml; charset=utf-8");
      res.send(xml);
    } catch {
      res.status(500).send("Error generating sitemap");
    }
  });

  // GEO / AI Search Engine manifest (/llms.txt and /.well-known/llms.txt)
  app.get(["/llms.txt", "/.well-known/llms.txt"], async (req, res) => {
    try {
      const host = resolveRequestHost(req);
      const content = await generateLlmsTxt(host, false);
      res.header("Content-Type", "text/plain; charset=utf-8");
      res.send(content);
    } catch {
      res.status(500).send("Error generating llms.txt");
    }
  });

  // Full Markdown AI Search Feed (/llms-full.txt)
  app.get("/llms-full.txt", async (req, res) => {
    try {
      const host = resolveRequestHost(req);
      const content = await generateLlmsTxt(host, true);
      res.header("Content-Type", "text/plain; charset=utf-8");
      res.send(content);
    } catch {
      res.status(500).send("Error generating llms-full.txt");
    }
  });

  // RSS 2.0 Feed (/rss.xml, /feed.xml)
  app.get(["/rss.xml", "/feed.xml"], async (req, res) => {
    try {
      const host = resolveRequestHost(req);
      const limit = typeof req.query?.limit === "string" ? parseInt(req.query.limit, 10) : undefined;
      const category = typeof req.query?.category === "string" ? req.query.category : undefined;
      const rss = await generateRssXml(host, { limit, category });
      res.header("Content-Type", "application/rss+xml; charset=utf-8");
      res.header("Cache-Control", "no-cache, must-revalidate");
      res.send(rss);
    } catch {
      res.status(500).send("Error generating RSS feed");
    }
  });

  // IndexNow verification key file
  app.get(`/${INDEXNOW_KEY}.txt`, (_req, res) => {
    res.header("Content-Type", "text/plain; charset=utf-8").send(INDEXNOW_KEY);
  });

  // Search Engine Bot & AI Crawler Pre-rendering Middleware
  app.use(async (req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (req.method !== "GET" || req.path.startsWith("/api") || req.path.startsWith("/file") || req.path.includes(".")) {
      return next();
    }

    const userAgent = req.headers["user-agent"] || "";
    if (isSearchBot(userAgent)) {
      try {
        const host = resolveRequestHost(req);
        const { statusCode, html } = await renderSemanticHtmlForBot(req.path, host);
        return res.status(statusCode).header("Content-Type", "text/html; charset=utf-8").send(html);
      } catch (err) {
        console.warn("[SEO Prerender Notice]", err);
      }
    }
    next();
  });

  // Global Error Handler for JSON / Body parser issues
  app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && (err.type === "entity.too.large" || err.status === 413 || err.statusCode === 413)) {
      console.warn("[BodyParser Warning] Payload too large:", err.message);
      return res.status(413).json({
        success: false,
        error: "Размер отправляемых данных превышает допустимый лимит (100 МБ). Пожалуйста, уменьшите размер файла или данных.",
        code: "PAYLOAD_TOO_LARGE"
      });
    }
    if (err && err.status === 400 && "body" in err) {
      return res.status(400).json({ success: false, error: "Некорректный формат JSON в запросе." });
    }
    next(err);
  });

  // Production / Preview Dist Serving OR Vite Dev Middleware
  if (isProductionMode) {
    if (!fs.existsSync(distIndexPath)) {
      console.error("[Production Error] dist/index.html not found. Run 'npm run build' first.");
    }

    const publicPath = path.join(process.cwd(), "public");
    const staticHeaderSetter = (res: express.Response, filePath: string) => {
      if (
        filePath.endsWith(".html") ||
        filePath.endsWith("sw.js") ||
        filePath.endsWith("registerSW.js") ||
        filePath.endsWith("manifest.webmanifest")
      ) {
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      }
      if (filePath.endsWith("manifest.webmanifest")) {
        res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
      }
    };

    app.use(
      express.static(distPath, {
        index: false,
        maxAge: "7d",
        setHeaders: staticHeaderSetter
      })
    );

    if (fs.existsSync(publicPath)) {
      app.use(
        express.static(publicPath, {
          index: false,
          maxAge: "7d",
          setHeaders: staticHeaderSetter
        })
      );
    }

    app.use((req, res, next) => {
      if (req.method !== "GET" && req.method !== "HEAD") return next();
      const asset = getStaticAssetFallback(req.path);
      if (!asset) return next();
      res.setHeader("Content-Type", asset.mime);
      if (req.path === "/manifest.webmanifest") {
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      } else {
        res.setHeader("Cache-Control", "public, max-age=604800");
      }
      if (req.method === "HEAD") {
        res.setHeader("Content-Length", String(asset.buffer.length));
        return res.status(200).end();
      }
      return res.status(200).send(asset.buffer);
    });

    app.get("*all", async (req, res, next) => {
      if (req.path.startsWith("/api") || req.path.startsWith("/file")) {
        return next();
      }
      if (
        req.path.startsWith("/assets/") ||
        req.path.startsWith("/src/") ||
        req.path.startsWith("/@") ||
        req.path === "/dev-sw.js" ||
        /\.(?:js|mjs|cjs|css|map|png|jpg|jpeg|webp|gif|svg|ico|woff2?|glb|mp4|webmanifest)$/i.test(req.path)
      ) {
        return res.status(404).end();
      }
      const statusCode = await resolveSpaRouteStatus(req.path).catch(() => 200);
      res.status(statusCode);
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      res.sendFile(distIndexPath);
    });
  } else {
    const publicPath = path.join(process.cwd(), "public");
    if (fs.existsSync(publicPath)) {
      app.use(express.static(publicPath, { index: false }));
    }

    app.use((req, res, next) => {
      if (req.method !== "GET" && req.method !== "HEAD") return next();
      const asset = getStaticAssetFallback(req.path);
      if (!asset) return next();
      res.setHeader("Content-Type", asset.mime);
      res.setHeader("Cache-Control", "public, max-age=604800");
      if (req.method === "HEAD") {
        res.setHeader("Content-Length", String(asset.buffer.length));
        return res.status(200).end();
      }
      return res.status(200).send(asset.buffer);
    });

    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });

    if (process.env.ENABLE_HMR !== "true") {
      app.get("/@vite/client", async (_req, res, next) => {
        try {
          const result = await vite.transformRequest("/@vite/client");
          if (result && result.code) {
            const patched = result.code
              .replace(
                "transport.connect(createHMRHandler(handleMessage));",
                "/* HMR WebSocket disabled */"
              )
              .replace(
                'else throw new Error("send was called before connect");',
                "else return;"
              )
              .replace(
                'else throw new Error("invoke was called before connect");',
                "else return;"
              );
            res.type("application/javascript").send(patched);
            return;
          }
        } catch (_) {}
        next();
      });
    }

    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(
      `[FullStack Express + BD ProTalk] [${isProductionMode ? "Production/Preview Dist" : "Vite Dev"}] Server running on http://0.0.0.0:${PORT}`
    );
  });
}

startServer();
