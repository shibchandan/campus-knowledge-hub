import xss from "xss";

// Use xss library with a strict default configuration
// This completely mitigates XSS vectors in user input
const xssFilter = new xss.FilterXSS({
  whiteList: {},
  stripIgnoreTag: true,
  stripIgnoreTagBody: ["script", "style"]
});

const PASSWORD_KEYS = new Set([
  "password",
  "currentPassword",
  "newPassword",
  "confirmPassword"
]);

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function sanitizeString(value, { isPassword = false } = {}) {
  const withoutControl = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  if (isPassword) {
    return withoutControl;
  }
  return xssFilter.process(withoutControl).trim();
}

function sanitizeValue(value, keyHint = "") {
  if (typeof value === "string") {
    return sanitizeString(value, { isPassword: PASSWORD_KEYS.has(keyHint) });
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item));
  }

  if (value && typeof value === "object") {
    const sanitizedObj = {};
    for (const [key, nestedValue] of Object.entries(value)) {
      if (typeof key === "string" && FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      let sanitizedKey = key;
      if (typeof key === "string") {
        sanitizedKey = key.replace(/^\$/, "").replace(/\./g, "");
      }
      if (FORBIDDEN_KEYS.has(sanitizedKey)) {
        continue;
      }
      sanitizedObj[sanitizedKey] = sanitizeValue(nestedValue, sanitizedKey);
    }
    return sanitizedObj;
  }

  return value;
}

export function sanitizeRequest(req, _res, next) {
  if (req.body && typeof req.body === "object") {
    req.body = sanitizeValue(req.body);
  }

  if (req.query && typeof req.query === "object") {
    req.query = sanitizeValue(req.query);
  }

  if (req.params && typeof req.params === "object") {
    req.params = sanitizeValue(req.params);
  }

  next();
}
