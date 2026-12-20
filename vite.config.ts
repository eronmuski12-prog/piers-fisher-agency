import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";

function page(name: string): string {
  return fileURLToPath(new URL(`./${name}.html`, import.meta.url));
}

export default defineConfig({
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
        employers: page("employers"),
        candidates: page("candidates"),
        gallery: page("gallery"),
        reviews: page("reviews"),
        blog: page("blog"),
        "blog-post": page("blog-post"),
        contact: page("contact"),
        privacy: page("privacy"),
        admin: page("admin"),
      },
    },
  },
});
