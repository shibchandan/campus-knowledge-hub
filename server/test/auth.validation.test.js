import test from "node:test";
import assert from "node:assert/strict";
import {
  validateAdminCreateUserPayload,
  validateChangePasswordPayload,
  validateRegisterPayload,
  validateStudentVerificationSubmissionPayload
} from "../src/modules/auth/auth.validation.js";

const validPassword = "Example123!";

test("register validation enforces password strength", () => {
  const register = (password) => validateRegisterPayload({
    fullName: "Student User", email: "student@example.com", password
  });
  assert.throws(() => register("secret123"), /uppercase/);
  assert.throws(() => register("Secret123"), /special character/);
});

test("register validation allows student with required college verification fields", () => {
  const payload = validateRegisterPayload({
    fullName: "Student User",
    email: "student@example.com",
    password: validPassword,
    role: "student",
    collegeName: "Motilal Nehru National Institute of Technology, Prayagraj",
    collegeStudentId: "BT22CSE001"
  });

  assert.equal(payload.role, "student");
  assert.equal(payload.collegeName, "Motilal Nehru National Institute of Technology, Prayagraj");
  assert.equal(payload.collegeStudentId, "BT22CSE001");
});

test("register validation allows representative self-registration with college", () => {
  const payload = validateRegisterPayload({
    fullName: "Representative User",
    email: "rep@example.com",
    password: validPassword,
    role: "representative",
    collegeName: "Test College"
  });

  assert.equal(payload.role, "representative");
  assert.equal(payload.collegeName, "Test College");
});

test("representative applicants may supply college details after registration", () => {
  const payload = validateRegisterPayload({
    fullName: "Representative User",
    email: "rep@example.com",
    password: validPassword,
    role: "representative"
  });
  assert.equal(payload.collegeName, "");
  assert.equal(payload.role, "representative");
});

test("register validation allows student without college details", () => {
  const payload = validateRegisterPayload({
    fullName: "Student User",
    email: "student@example.com",
    password: validPassword,
    role: "student"
  });

  assert.equal(payload.role, "student");
  assert.equal(payload.collegeName, "");
});

test("register validation blocks self-service admin registration", () => {
  assert.throws(
    () =>
      validateRegisterPayload({
        fullName: "Admin User",
        email: "admin@example.com",
        password: validPassword,
        role: "admin"
      }),
    /Only student and representative self-registration is allowed/
  );
});

test("admin create user validation accepts admin role", () => {
  const payload = validateAdminCreateUserPayload({
    fullName: "Root Admin",
    email: "root@example.com",
    password: validPassword,
    role: "admin",
    status: "active"
  });

  assert.equal(payload.role, "admin");
});

test("change password validation rejects same password", () => {
  assert.throws(
    () =>
      validateChangePasswordPayload({
        currentPassword: validPassword,
        newPassword: validPassword
      }),
    /New password must be different/
  );
});

test("student verification submission validation accepts college details", () => {
  const payload = validateStudentVerificationSubmissionPayload({
    collegeName: "Motilal Nehru National Institute of Technology, Prayagraj",
    collegeStudentId: "BT22CSE001",
    officialCollegeEmail: "student@mnnit.ac.in"
  });

  assert.equal(payload.collegeName, "Motilal Nehru National Institute of Technology, Prayagraj");
  assert.equal(payload.collegeStudentId, "BT22CSE001");
  assert.equal(payload.officialCollegeEmail, "student@mnnit.ac.in");
});

test("student verification submission validation rejects invalid college id", () => {
  assert.throws(
    () =>
      validateStudentVerificationSubmissionPayload({
        collegeName: "Motilal Nehru National Institute of Technology, Prayagraj",
        collegeStudentId: "bad id!"
      }),
    /College ID can contain only/
  );
});
