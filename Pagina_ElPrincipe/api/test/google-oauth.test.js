import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import {
  createGoogleLinkTransaction,
  googleAuthorizationUrl,
  isGoogleLinkTransactionValid,
  verifyGoogleIdentityToken,
} from "../src/google-oauth.js";

test("Google link transaction uses one account and its state", () => {
  const transaction = createGoogleLinkTransaction("account-123");
  assert.equal(isGoogleLinkTransactionValid(transaction, "account-123", transaction.state), true);
  assert.equal(isGoogleLinkTransactionValid(transaction, "account-other", transaction.state), false);
  assert.equal(isGoogleLinkTransactionValid(transaction, "account-123", "wrong-state"), false);

  const url = new URL(googleAuthorizationUrl(transaction, {
    clientId: "client-id",
    redirectUri: "https://shop.example/api/auth/google/callback",
  }));
  assert.equal(url.origin, "https://accounts.google.com");
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.equal(url.searchParams.get("state"), transaction.state);
});

test("Google identity token requires a valid signature and the expected nonce", async () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const claims = {
    iss: "https://accounts.google.com",
    aud: "client-id",
    sub: "google-account-123",
    email: "customer@example.com",
    email_verified: true,
    nonce: "expected-nonce",
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 300,
  };
  const unsignedToken = [
    Buffer.from(JSON.stringify({ alg: "RS256", kid: "test-key" })).toString("base64url"),
    Buffer.from(JSON.stringify(claims)).toString("base64url"),
  ].join(".");
  const idToken = `${unsignedToken}.${sign("RSA-SHA256", Buffer.from(unsignedToken), privateKey).toString("base64url")}`;
  const resolveKey = async (keyId) => {
    assert.equal(keyId, "test-key");
    return publicKey;
  };

  const identity = await verifyGoogleIdentityToken(idToken, {
    clientId: "client-id",
    nonce: "expected-nonce",
  }, resolveKey);
  assert.equal(identity.googleSub, "google-account-123");
  assert.equal(identity.email, "customer@example.com");

  await assert.rejects(
    verifyGoogleIdentityToken(idToken, { clientId: "client-id", nonce: "wrong-nonce" }, resolveKey),
    /respuesta de identidad/,
  );
  await assert.rejects(
    verifyGoogleIdentityToken(`${unsignedToken}.invalid`, { clientId: "client-id", nonce: "expected-nonce" }, resolveKey),
    /firma/,
  );
});
