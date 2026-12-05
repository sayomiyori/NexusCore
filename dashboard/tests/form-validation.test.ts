import assert from "node:assert/strict";
import { test } from "node:test";
import {
  validateBotRegistrationInput,
  validateEmail,
  validateMfaCode,
  validateModelIdentifier,
  validatePassword,
  validatePasswordMatch,
  validateTenantName,
  validateUsername,
} from "../lib/form-validation.ts";

test("email validation accepts normal addresses and rejects malformed or oversized input", () => {
  assert.equal(validateEmail("operator@nexuscore.example"), null);
  assert.equal(validateEmail("  user+tag@sub.domain.org  "), null);
  assert.ok(validateEmail(""));
  assert.ok(validateEmail("not-an-email"));
  assert.ok(validateEmail("bad\n@example.com"));
  assert.ok(validateEmail(`${"a".repeat(245)}@example.com`));
});

test("username and tenant name validation enforce code point bounds and reject control chars", () => {
  assert.equal(validateUsername("gothic_ops"), null);
  assert.equal(validateUsername("a".repeat(128)), null);
  assert.ok(validateUsername("   "));
  assert.ok(validateUsername("a".repeat(129)));
  assert.ok(validateUsername("bad\u0000name"));

  assert.equal(validateTenantName("Uptown Gothic Ops"), null);
  assert.equal(validateTenantName("🔥".repeat(128)), null);
  assert.ok(validateTenantName(""));
  assert.ok(validateTenantName("🔥".repeat(129)));
  assert.ok(validateTenantName("tenant\u0007bell"));
});

test("password, match, and MFA code validation enforce boundaries", () => {
  assert.equal(validatePassword("secret", false), null);
  assert.ok(validatePassword("short", true));
  assert.equal(validatePassword("long-enough-pass", true), null);
  assert.ok(validatePassword("x".repeat(1025), false));
  assert.equal(validatePasswordMatch("abc12345", "abc12345"), null);
  assert.ok(validatePasswordMatch("abc12345", "different"));

  assert.equal(validateMfaCode("123456"), null);
  assert.equal(validateMfaCode("ABCD-EFGH"), null);
  assert.ok(validateMfaCode("123"));
  assert.ok(validateMfaCode("bad code!"));
});

test("bot registration and model identifier validation match server contracts", () => {
  assert.equal(
    validateBotRegistrationInput("Support Bot", "123456:AA_bb-99"),
    null,
  );
  assert.ok(validateBotRegistrationInput(" ", "123456:AA_bb-99"));
  assert.ok(validateBotRegistrationInput("Support Bot", "invalid-token"));
  assert.ok(
    validateBotRegistrationInput("Support Bot", `1:${"a".repeat(260)}`),
  );

  assert.equal(validateModelIdentifier("openai/gpt-oss-20b"), null);
  assert.equal(validateModelIdentifier("llama-3.3-70b-versatile"), null);
  assert.ok(validateModelIdentifier(""));
  assert.ok(validateModelIdentifier("bad model with spaces"));
  assert.ok(validateModelIdentifier("-starts-with-dash"));
});
