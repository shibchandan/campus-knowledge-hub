import { env } from "../config/env.js";

function getCsrfTokenFromCookies(req) {
  const rawCookies = req.headers.cookie;
  if (!rawCookies) return "";

  const cookieEntries = rawCookies.split(";").map((item) => item.trim());
  const match = cookieEntries.find((entry) => entry.startsWith("csrf_token="));

  // The token endpoint sets a raw hex string, so no URL decoding is needed.
  return match ? match.substring("csrf_token=".length) : "";
}

export function csrfMiddleware(req, res, next) {
  // Allow safe methods
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    return next();
  }

  if (req.headers.origin === env.clientUrl) {
    return next();
  }

  // Only originless clients may use the double-submit fallback.
  if (req.headers.origin !== undefined) {
    const error = new Error("Untrusted request origin");
    error.statusCode = 403;
    return next(error);
  }

  const tokenFromCookie = getCsrfTokenFromCookies(req);
  const tokenFromHeader = req.headers["x-csrf-token"];

  if (!/^[a-f0-9]{64}$/.test(tokenFromCookie) || tokenFromCookie !== tokenFromHeader) {
    const error = new Error("Invalid or missing CSRF token");
    error.statusCode = 403;
    return next(error);
  }

  next();
}
