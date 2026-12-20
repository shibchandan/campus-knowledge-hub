import test from "node:test";
import assert from "node:assert/strict";
import { buildFileUrl } from "../src/lib/fileUrl.js";

const api = "https://api.example.org/api";
const id = "0123456789abcdef01234567";
const page = "https://app.example.org/notes";

test("only API file links get a single token, preserving parameters and fragments", () => {
  for (const path of [`resources/${id}/file`, `resources/${id}/download`, `auth/student-proof/${id}`]) {
    const result = buildFileUrl(`/api/${path}?page=1&accessToken=old#preview`, api, "current", page);
    assert.equal(result, `${api}/${path}?page=1&accessToken=current#preview`);
  }
  const path = `/api/resources/${id}/file`;
  assert.equal(buildFileUrl(path, "/api/", "current", page),
    `https://app.example.org${path}?accessToken=current`);
});

test("storage, external, anonymous and unrelated API links stay unchanged", () => {
  for (const url of [
    "https://storage.example.org/doc.pdf?signature=A%2BB%20C",
    `https://other.example.org/api/resources/${id}/file`,
    `http://api.example.org/api/resources/${id}/file`,
    `https://api.example.org:8443/api/resources/${id}/file`,
    `${api}/auth/me`
  ]) {
    assert.equal(buildFileUrl(url, api, "current", page), url);
  }
  const file = `${api}/resources/${id}/file`;
  assert.equal(buildFileUrl(file, api, "", page), file);
  assert.equal(buildFileUrl("file:///doc.pdf", api, "current", page), "");
});
