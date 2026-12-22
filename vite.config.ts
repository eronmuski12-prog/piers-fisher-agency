import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, URL } from "node:url";
import { defineConfig, type Plugin } from "vite";
import { extraJobs, getJobSlug, jobs } from "./src/data/jobs";

const ROOT_DIR = fileURLToPath(new URL(".", import.meta.url));

function page(name: string): string {
  return fileURLToPath(new URL(`./${name}.html`, import.meta.url));
}

const CLEAN_PAGES = [
  "about",
  "services",
  "jobs",
  "job",
  "apply",
  "employers",
  "candidates",
  "gallery",
  "reviews",
  "blog",
  "blog-post",
  "contact",
  "privacy",
  "admin",
] as const;

const CLEAN_PAGE_SET = new Set<string>(CLEAN_PAGES);

function cleanUrlsPlugin(): Plugin {
  const rewriteMiddleware = (
    baseDir: string,
    transformHtml?: (url: string, html: string) => Promise<string>,
  ) => {
    return (
      req: { url?: string; headers?: { accept?: string } },
      res: { statusCode: number; setHeader: (k: string, v: string) => void; end: (b: string) => void },
      next: () => void,
    ): void => {
      const rawUrl = req.url ?? "/";
      const qIndex = rawUrl.indexOf("?");
      const pathname = qIndex >= 0 ? rawUrl.slice(0, qIndex) : rawUrl;
      const search = qIndex >= 0 ? rawUrl.slice(qIndex) : "";

      if (
        pathname.startsWith("/@") ||
        pathname.startsWith("/node_modules/") ||
        pathname.startsWith("/src/") ||
        pathname.startsWith("/assets/") ||
        pathname === "/favicon.svg" ||
        pathname === "/logo-light.svg" ||
        pathname === "/logo-dark.svg"
      ) {
        next();
        return;
      }

      if (pathname === "/" || pathname === "/index.html") {
        next();
        return;
      }

      const trimmed = pathname.replace(/^\/+|\/+$/g, "");

      if (CLEAN_PAGE_SET.has(trimmed)) {
        req.url = `/${trimmed}.html${search}`;
        next();
        return;
      }

      // Dynamic dedicated job pages: /jobs/{slug} -> /job.html without redirecting
      if (/^jobs\/[^/]+$/.test(trimmed) && !path.extname(trimmed)) {
        req.url = `/job.html${search}`;
        next();
        return;
      }

      // Leave explicit asset/file requests alone (e.g. .js, .css, .png, .svg, .xml, .txt, .json, .html)
      if (path.extname(trimmed)) {
        next();
        return;
      }

      // Unknown extensionless route -> custom 404 page with HTTP 404 status
      const accept = req.headers?.accept ?? "";
      if (accept.includes("text/html") || accept.includes("*/*") || !accept) {
        const notFoundPath = path.join(baseDir, "404.html");
        if (fs.existsSync(notFoundPath)) {
          const rawHtml = fs.readFileSync(notFoundPath, "utf-8");
          if (transformHtml) {
            void transformHtml(rawUrl, rawHtml)
              .then((html) => {
                res.statusCode = 404;
                res.setHeader("Content-Type", "text/html; charset=utf-8");
                res.end(html);
              })
              .catch(() => next());
            return;
          }
          res.statusCode = 404;
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.end(rawHtml);
          return;
        }
      }
      next();
    };
  };

  return {
    name: "clean-urls-routing",
    configureServer(server) {
      server.middlewares.use(
        rewriteMiddleware(ROOT_DIR, (url, html) => server.transformIndexHtml(url, html)),
      );
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewriteMiddleware(path.join(ROOT_DIR, "dist")));
    },
    closeBundle() {
      const distDir = path.join(ROOT_DIR, "dist");
      const jobTemplatePath = path.join(distDir, "job.html");
      if (!fs.existsSync(jobTemplatePath)) {
        return;
      }
      const templateHtml = fs.readFileSync(jobTemplatePath, "utf-8");
      const allSlugs = new Set<string>();
      for (const item of [...jobs, ...extraJobs]) {
        const slug = getJobSlug(item);
        if (slug && !slug.includes("/") && !slug.includes("..")) {
          allSlugs.add(slug);
        }
      }
      const jobsOutDir = path.join(distDir, "jobs");
      for (const slug of allSlugs) {
        const slugDir = path.join(jobsOutDir, slug);
        fs.mkdirSync(slugDir, { recursive: true });
        fs.writeFileSync(path.join(slugDir, "index.html"), templateHtml, "utf-8");
        fs.writeFileSync(path.join(jobsOutDir, `${slug}.html`), templateHtml, "utf-8");
      }
    },
  };
}

export default defineConfig({
  plugins: [cleanUrlsPlugin()],
  server: {
    port: 3000,
    host: "0.0.0.0",
    hmr: process.env.DISABLE_HMR !== "true",
    watch: process.env.DISABLE_HMR === "true" ? null : {},
  },
  preview: {
    port: 4173,
    host: "0.0.0.0",
  },
  build: {
    rollupOptions: {
      input: {
        index: page("index"),
        about: page("about"),
        services: page("services"),
        jobs: page("jobs"),
        job: page("job"),
        apply: page("apply"),
        employers: page("employers"),
        candidates: page("candidates"),
        gallery: page("gallery"),
        reviews: page("reviews"),
        blog: page("blog"),
        "blog-post": page("blog-post"),
        contact: page("contact"),
        privacy: page("privacy"),
        admin: page("admin"),
        404: page("404"),
      },
    },
  },
});
