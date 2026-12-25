import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, URL } from "node:url";
import { defineConfig, type Plugin } from "vite";
import { extraJobs, getJobSlug, jobs } from "./src/data/jobs";
import { getImageUrl } from "./src/data/images";
import { blogPosts } from "./src/data/posts";

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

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
  "affiliates",
  "affiliates-login",
  "affiliates-dashboard",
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

      // Dynamic dedicated blog post pages: /blog/{slug} -> /blog-post.html without redirecting
      if (/^blog\/[^/]+$/.test(trimmed) && !path.extname(trimmed)) {
        req.url = `/blog-post.html${search}`;
        next();
        return;
      }

      // Nested affiliate portal clean routes
      if (trimmed === "affiliates/login") {
        req.url = `/affiliates-login.html${search}`;
        next();
        return;
      }
      if (trimmed === "affiliates/dashboard") {
        req.url = `/affiliates-dashboard.html${search}`;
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

      // Emit clean nested static paths for /affiliates/login and /affiliates/dashboard
      const affLoginPath = path.join(distDir, "affiliates-login.html");
      if (fs.existsSync(affLoginPath)) {
        const outDir = path.join(distDir, "affiliates", "login");
        fs.mkdirSync(outDir, { recursive: true });
        fs.writeFileSync(path.join(outDir, "index.html"), fs.readFileSync(affLoginPath, "utf-8"), "utf-8");
      }
      const affDashPath = path.join(distDir, "affiliates-dashboard.html");
      if (fs.existsSync(affDashPath)) {
        const outDir = path.join(distDir, "affiliates", "dashboard");
        fs.mkdirSync(outDir, { recursive: true });
        fs.writeFileSync(path.join(outDir, "index.html"), fs.readFileSync(affDashPath, "utf-8"), "utf-8");
      }

      // Emit clean static HTML pages for /blog/{slug} with Article JSON-LD and Open Graph tags
      const blogTemplatePath = path.join(distDir, "blog-post.html");
      if (fs.existsSync(blogTemplatePath)) {
        const blogTemplate = fs.readFileSync(blogTemplatePath, "utf-8");
        const blogOutDir = path.join(distDir, "blog");
        for (const post of blogPosts) {
          if (!post.slug || post.slug.includes("/") || post.slug.includes("..")) continue;
          if (post.status === "draft") continue;
          const postUrl = `https://piersfisheragency.com/blog/${encodeURIComponent(post.slug)}`;
          const fullTitle = `${post.title} | Piers Fisher Agency`;
          const heroImageUrl = getImageUrl(post.imageKey, 1600, 80);
          const datePublished = post.dateIso ?? (Number.isNaN(Date.parse(post.date)) ? post.date : new Date(post.date).toISOString().slice(0, 10));
          const jsonLd = JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: post.title,
            description: post.excerpt,
            datePublished,
            author: {
              "@type": "Organization",
              name: post.author,
            },
            publisher: {
              "@type": "Organization",
              name: "Piers Fisher Agency",
              url: "https://piersfisheragency.com",
            },
            image: [heroImageUrl],
            mainEntityOfPage: {
              "@type": "WebPage",
              "@id": postUrl,
            },
          }).replace(/</g, "\\u003c");

          const postHtml = blogTemplate
            .replace(/<title>[^<]*<\/title>/, `<title>${escapeHtmlAttr(fullTitle)}</title>`)
            .replace(
              /<meta name="description" content="[^"]*"\s*\/>/,
              `<meta name="description" content="${escapeHtmlAttr(post.excerpt)}" />`,
            )
            .replace(
              /<meta property="og:title" content="[^"]*"\s*\/>/,
              `<meta property="og:title" content="${escapeHtmlAttr(post.title)}" />`,
            )
            .replace(
              /<meta property="og:description" content="[^"]*"\s*\/>/,
              `<meta property="og:description" content="${escapeHtmlAttr(post.excerpt)}" />`,
            )
            .replace(
              /<meta property="og:url" content="[^"]*"\s*\/>/,
              `<meta property="og:url" content="${escapeHtmlAttr(postUrl)}" />`,
            )
            .replace(
              /<meta property="og:image" content="[^"]*"\s*\/>/,
              `<meta property="og:image" content="${escapeHtmlAttr(heroImageUrl)}" />`,
            )
            .replace(
              /<link rel="canonical" href="[^"]*"\s*\/>/,
              `<link rel="canonical" href="${escapeHtmlAttr(postUrl)}" />`,
            )
            .replace(
              "</head>",
              `    <script type="application/ld+json" data-article-jsonld>${jsonLd}</script>\n  </head>`,
            );

          const slugDir = path.join(blogOutDir, post.slug);
          fs.mkdirSync(slugDir, { recursive: true });
          fs.writeFileSync(path.join(slugDir, "index.html"), postHtml, "utf-8");
          fs.writeFileSync(path.join(blogOutDir, `${post.slug}.html`), postHtml, "utf-8");
        }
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
        affiliates: page("affiliates"),
        "affiliates-login": page("affiliates-login"),
        "affiliates-dashboard": page("affiliates-dashboard"),
        404: page("404"),
      },
    },
  },
});
