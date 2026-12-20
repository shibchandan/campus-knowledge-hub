// Only these API routes accept a token from a browser link or media element.
const fileRoute = /^(?:resources\/[a-f\d]{24}\/(?:file|download)|auth\/student-proof\/[a-f\d]{24})$/i;

export function buildFileUrl(rawUrl, apiBase, token, pageUrl) {
  if (!rawUrl) return "";

  let api, target;
  try {
    api = new URL(apiBase, pageUrl);
    target = new URL(rawUrl, api);
  } catch {
    return "";
  }
  if (!["https:", "http:"].includes(target.protocol) || target.username || target.password) {
    return "";
  }

  // Leave public links and signed storage URLs byte-for-byte intact.
  if (!token || target.origin !== api.origin) return rawUrl;
  const prefix = api.pathname.replace(/\/$/, "") + "/";
  if (!target.pathname.startsWith(prefix) || !fileRoute.test(target.pathname.slice(prefix.length))) {
    return rawUrl;
  }

  target.searchParams.set("accessToken", token);
  return target.href;
}
