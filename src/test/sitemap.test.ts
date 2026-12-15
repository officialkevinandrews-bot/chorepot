import { QueryClient } from "@tanstack/react-query";
import { createRouter, createRootRoute, createRoute } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { isSitemapRouteIncluded, sitemapStaticPaths, sitemapXML } from "@/lib/sitemap";

describe("Public sitemap", () => {
  it("includes public pages without private dashboards or auth flows", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(sitemapStaticPaths(router)).toEqual(["/", "/delete-account", "/privacy", "/terms"]);
    expect(isSitemapRouteIncluded(router.routesById["/auth"])).toBe(false);
    expect(isSitemapRouteIncluded(router.routesById["/reset-password"])).toBe(false);
    expect(isSitemapRouteIncluded(router.routesById["/_authenticated/dashboard"])).toBe(false);
  });

  it("prevents a child route from overriding an excluded private subtree", () => {
    const root = createRootRoute({ staticData: { sitemap: false } });
    const privateLayout = createRoute({
      getParentRoute: () => root,
      path: "private",
      staticData: { sitemap: "exclude-subtree" },
    });
    const child = createRoute({
      getParentRoute: () => privateLayout,
      path: "child",
      staticData: { sitemap: true },
    });
    const router = createRouter({
      routeTree: root.addChildren([privateLayout.addChildren([child])]),
    });
    expect(isSitemapRouteIncluded(router.routesById[child.id])).toBe(false);
    expect(sitemapStaticPaths(router)).toEqual([]);
  });

  it("uses the public domain and omits invented modification dates", () => {
    const xml = sitemapXML("https://chorepot.co.uk", [{ path: "/" }, { path: "/" }]);
    expect(xml.match(/<loc>/g)).toHaveLength(1);
    expect(xml).toContain("<loc>https://chorepot.co.uk/</loc>");
    expect(xml).not.toContain("<lastmod>");
  });

  it("rejects paths that could point outside the public site", () => {
    expect(() => sitemapXML("https://chorepot.co.uk", [{ path: "//other.example/" }])).toThrow(
      "Invalid sitemap path",
    );
  });
});
