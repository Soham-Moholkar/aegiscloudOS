import type { MetadataRoute } from "next";

const routes = [
  "",
  "/product",
  "/solutions",
  "/platform",
  "/sdk",
  "/observability",
  "/pricing",
  "/security",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return routes.map((route) => ({
    url: `https://aegiscloud.example${route}`,
    lastModified: new Date("2026-03-11"),
    changeFrequency: "weekly",
    priority: route === "" ? 1 : 0.8,
  }));
}
