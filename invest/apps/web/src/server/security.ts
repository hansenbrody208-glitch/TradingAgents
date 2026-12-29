interface PolicyOptions {
  readonly nonce: string;
  readonly isSecure: boolean;
  readonly isDevelopment: boolean;
}

/** Only scripts and styles this server sent can run, and the page can talk to nobody else. */
export function contentSecurityPolicy({ nonce, isSecure, isDevelopment }: PolicyOptions): string {
  const directives = {
    "default-src": "'self'",
    "script-src": `'self' 'nonce-${nonce}' 'strict-dynamic'${isDevelopment ? " 'unsafe-eval'" : ""}`,
    "style-src": isDevelopment ? "'self' 'unsafe-inline'" : `'self' 'nonce-${nonce}'`,
    // Popovers are positioned with style attributes. Those cannot load anything or run code.
    "style-src-attr": "'unsafe-inline'",
    "img-src": "'self' data:",
    "connect-src": isDevelopment ? "'self' ws:" : "'self'",
    "object-src": "'none'",
    "base-uri": "'none'",
    "form-action": "'self'",
    "frame-ancestors": "'none'",
  };
  const policy = Object.entries(directives).map(([name, value]) => `${name} ${value}`);
  // Safari would apply it to http://localhost too, and break local use.
  if (isSecure) policy.push("upgrade-insecure-requests");
  return policy.join("; ");
}

/** Where to go after signing in. Anything that could lead to another site becomes the home page. */
export function safePath(path: string | null | undefined): string {
  if (!path?.startsWith("/")) return "/";
  const base = "http://app.invalid";
  const url = URL.parse(path, base);
  return url?.origin === base ? `${url.pathname}${url.search}` : "/";
}
