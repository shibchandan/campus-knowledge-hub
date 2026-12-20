import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/app.js";
import { env, parseClientOrigin } from "../src/config/env.js";
import { errorHandler } from "../src/middleware/errorHandler.js";
import { TokenBlacklist, User } from "../src/modules/auth/auth.model.js";
import { requestLogStream } from "../src/services/logger.service.js";
import { createToken } from "../src/utils/createToken.js";

const frontend = "https://app.example.org";
const original = { ...env };

beforeEach((t) => {
  Object.assign(env, {
    clientUrl: frontend, enforceHttps: false, trustProxy: 0,
    nodeEnv: "test", serveFrontend: false, smtpHost: ""
  });
  t.after(() => Object.assign(env, original));
  t.mock.method(console, "error", () => {});
  t.mock.method(requestLogStream, "write", () => {});
});

function client() {
  return request.agent(createApp()).set("User-Agent", "test-agent");
}

test("CLIENT_URL accepts one canonical origin and requires production HTTPS", () => {
  assert.equal(parseClientOrigin("https://APP.example.org:443/", "production"), frontend);
  assert.equal(parseClientOrigin("http://localhost:5173", "development"), "http://localhost:5173");
  for (const url of ["http://app.example.org", "app.example.org", frontend + "/app",
    frontend + "?test", frontend + "#test", "https://user@app.example.org"]) {
    assert.throws(() => parseClientOrigin(url, "production"), /CLIENT_URL/);
  }
});

test("credentialed CORS and state changes require the configured browser origin", async () => {
  const api = client();
  const preflight = await api.options("/api/auth/login").set("Origin", frontend)
    .set("Access-Control-Request-Method", "POST").expect(204);
  assert.equal(preflight.headers["access-control-allow-origin"], frontend);
  assert.equal(preflight.headers["access-control-allow-credentials"], "true");
  assert.equal(preflight.headers["x-content-type-options"], "nosniff");

  await api.post("/api/auth/logout").set("Origin", frontend).expect(401);
  for (const origin of ["http://app.example.org", frontend + ":8443", "null"]) {
    const result = await api.post("/api/auth/logout").set("Origin", origin).expect(403);
    assert.equal(result.headers["access-control-allow-origin"], undefined);
  }
});

test("originless writes require the server-issued CSRF cookie and matching header", async () => {
  const api = client();
  const { body } = await api.get("/api/csrf-token").expect(200);
  const cookie = "csrf_token=" + body.csrfToken;
  await api.post("/api/auth/logout").expect(403);
  await api.post("/api/auth/logout").set("Cookie", cookie).set("x-csrf-token", "wrong").expect(403);
  await api.post("/api/auth/logout").set("Cookie", cookie).set("x-csrf-token", body.csrfToken).expect(401);
  await api.post("/api/auth/logout").set("Cookie", cookie).set("x-csrf-token", body.csrfToken)
    .set("Origin", "https://other.example.org").expect(403);
});

test("HTTPS enforcement respects proxy configuration, including early responses", async () => {
  env.enforceHttps = true;
  env.nodeEnv = "production";
  const direct = client();
  await direct.get("/health").set("X-Forwarded-Proto", "https").expect(403);
  await direct.options("/api/auth/login").set("Origin", frontend).expect(403);
  await direct.get("/robots.txt").expect(403);
  env.trustProxy = 1;
  await client().get("/health").set("X-Forwarded-Proto", "https")
    .expect("Strict-Transport-Security", /max-age=/).expect(200);
});

test("SMTP status is limited to admins using a bearer header", async (t) => {
  const api = client();
  const endpoint = "/api/auth/test-smtp";
  const token = createToken({ id: "user" });
  const lookup = t.mock.method(TokenBlacklist, "exists", async () => false);
  let role = "student";
  t.mock.method(User, "findById", async () => ({ _id: "user", role }));
  await api.get(endpoint).expect(401);
  await api.get(endpoint).query({ accessToken: token }).expect(401);
  assert.equal(lookup.mock.callCount(), 0);
  await api.get(endpoint).auth(token, { type: "bearer" }).expect(403);
  role = "admin";
  const { body } = await api.get(endpoint).auth(token, { type: "bearer" }).expect(200);
  assert.deepEqual(body.diagnostics, { configured: false, connectionOk: false });
});

test("file routes accept link credentials and keep them out of logs and errors", async (t) => {
  const lookup = t.mock.method(TokenBlacklist, "exists", async () => true);
  const api = client();
  const marker = "sample-private-value";
  const response = await api.get("/api/auth/student-proof/1").query({ accessToken: marker })
    .set("Referer", frontend + "/?" + marker).expect(401);
  assert.equal(lookup.mock.calls[0].arguments[0].token, marker);
  assert.equal(response.headers["cache-control"], "no-store");
  assert.equal(response.headers["referrer-policy"], "no-referrer");
  const missing = await api.get("/api/missing").query({ value: marker }).expect(404);
  assert.equal(requestLogStream.write.mock.callCount(), 2);
  for (const log of [requestLogStream.write, console.error]) {
    for (const call of log.mock.calls) assert.ok(!call.arguments[0].includes(marker));
  }
  assert.ok(!missing.text.includes(marker));
});

test("database conflicts and JSON parse errors omit private details", () => {
  const req = { method: "POST", originalUrl: "/api/example" };
  for (const fields of [
    { code: 11000, keyValue: { email: "private" } },
    { type: "entity.parse.failed", statusCode: 400 }
  ]) {
    const error = Object.assign(new Error("private"), fields);
    const res = {
      status(code) { assert.equal(code, fields.statusCode || 409); return this; },
      json(body) { assert.ok(!JSON.stringify(body).includes("private")); }
    };
    errorHandler(error, req, res);
  }
  for (const call of console.error.mock.calls) assert.ok(!call.arguments[0].includes("private"));
});
