const publicPaths = new Set(["/login", "/api/health"]);

export function isPublicPath(pathname: string): boolean {
  if (publicPaths.has(pathname)) {
    return true;
  }
  if (pathname === "/api/integrations/enquiry") {
    return true;
  }
  if (pathname === "/api/integrations/meta/webhook") {
    return true;
  }
  return pathname.startsWith("/api/auth/");
}
