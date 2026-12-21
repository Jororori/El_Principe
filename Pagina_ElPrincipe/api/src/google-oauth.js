import { createHash, createPublicKey, randomBytes, timingSafeEqual, verify } from "node:crypto";
import { validEmail } from "./auth.js";

const authorizationEndpoint = "https://accounts.google.com/o/oauth2/v2/auth";
const tokenEndpoint = "https://oauth2.googleapis.com/token";
const signingKeysEndpoint = "https://www.googleapis.com/oauth2/v3/certs";
const transactionLifetimeMs = 10 * 60 * 1000;
let signingKeysCache = { keys: [], expiresAt: 0 };

export class GoogleOAuthError extends Error {}

export function googleOAuthConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "";
  const redirectUri = process.env.GOOGLE_REDIRECT_URI?.trim() ?? "";
  if (!clientId && !clientSecret && !redirectUri) return null;
  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error("Configura GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET y GOOGLE_REDIRECT_URI juntos.");
  }

  let redirect;
  try {
    redirect = new URL(redirectUri);
  } catch {
    throw new Error("GOOGLE_REDIRECT_URI debe ser una URL absoluta válida.");
  }
  const localHttp = redirect.protocol === "http:"
    && ["localhost", "127.0.0.1", "[::1]"].includes(redirect.hostname);
  if ((redirect.protocol !== "https:" && !localHttp)
    || redirect.username || redirect.password
    || redirect.pathname !== "/api/auth/google/callback"
    || redirect.search || redirect.hash) {
    throw new Error("GOOGLE_REDIRECT_URI debe usar HTTPS y terminar en /api/auth/google/callback.");
  }
  return { clientId, clientSecret, redirectUri };
}

export function createGoogleLinkTransaction(accountId) {
  const state = randomBytes(32).toString("base64url");
  const nonce = randomBytes(32).toString("base64url");
  const codeVerifier = randomBytes(32).toString("base64url");
  return { accountId, state, nonce, codeVerifier, createdAt: Date.now() };
}

export function isGoogleLinkTransactionValid(transaction, accountId, state) {
  if (!transaction
    || transaction.accountId !== accountId
    || typeof transaction.createdAt !== "number"
    || Date.now() - transaction.createdAt > transactionLifetimeMs
    || Date.now() < transaction.createdAt
    || typeof state !== "string") {
    return false;
  }
  return secureStringEqual(transaction.state, state);
}

export function googleAuthorizationUrl(transaction, config) {
  const url = new URL(authorizationEndpoint);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    scope: "openid email",
    state: transaction.state,
    nonce: transaction.nonce,
    code_challenge: createHash("sha256").update(transaction.codeVerifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return url.toString();
}

export async function exchangeGoogleCode(code, transaction, config) {
  const response = await fetch(tokenEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    signal: AbortSignal.timeout(10_000),
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: "authorization_code",
      code_verifier: transaction.codeVerifier,
    }),
  });
  if (!response.ok) throw new GoogleOAuthError("Google rechazó el intercambio del código de autorización.");
  const tokens = await response.json();
  if (typeof tokens.id_token !== "string") throw new GoogleOAuthError("Google no devolvió un token de identidad válido.");
  return verifyGoogleIdentityToken(tokens.id_token, {
    clientId: config.clientId,
    nonce: transaction.nonce,
  });
}

export async function verifyGoogleIdentityToken(idToken, { clientId, nonce }, resolveSigningKey = getGoogleSigningKey) {
  if (typeof idToken !== "string" || idToken.length > 16_384) {
    throw new GoogleOAuthError("El token de identidad de Google no es válido.");
  }
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new GoogleOAuthError("El token de identidad de Google no es válido.");

  let header;
  let claims;
  try {
    header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  } catch {
    throw new GoogleOAuthError("El token de identidad de Google no es válido.");
  }
  if (header.alg !== "RS256" || typeof header.kid !== "string") {
    throw new GoogleOAuthError("El token de identidad de Google no es válido.");
  }

  const signingKey = await resolveSigningKey(header.kid);
  const signature = Buffer.from(parts[2], "base64url");
  if (!verify("RSA-SHA256", Buffer.from(`${parts[0]}.${parts[1]}`), signingKey, signature)) {
    throw new GoogleOAuthError("La firma del token de identidad de Google no es válida.");
  }

  const now = Math.floor(Date.now() / 1000);
  const audienceMatches = claims.aud === clientId
    || (Array.isArray(claims.aud) && claims.aud.includes(clientId));
  if (!audienceMatches
    || (Array.isArray(claims.aud) && claims.azp !== clientId)
    || (claims.azp !== undefined && claims.azp !== clientId)
    || !["accounts.google.com", "https://accounts.google.com"].includes(claims.iss)
    || typeof claims.exp !== "number" || claims.exp <= now
    || typeof claims.iat !== "number" || claims.iat > now + 60 || now - claims.iat > 600
    || typeof claims.sub !== "string" || claims.sub.length < 1 || claims.sub.length > 255
    || claims.email_verified !== true || !validEmail(claims.email)
    || typeof claims.nonce !== "string" || !secureStringEqual(claims.nonce, nonce)) {
    throw new GoogleOAuthError("La respuesta de identidad de Google no coincide con esta solicitud.");
  }
  return { googleSub: claims.sub, email: claims.email, name: typeof claims.name === "string" ? claims.name : "" };
}

function secureStringEqual(left, right) {
  if (typeof left !== "string" || typeof right !== "string") return false;
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

async function getGoogleSigningKey(keyId, refresh = false) {
  if (refresh || signingKeysCache.expiresAt <= Date.now()) {
    const response = await fetch(signingKeysEndpoint, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new GoogleOAuthError("No se pudieron consultar las claves de firma de Google.");
    const keySet = await response.json();
    if (!Array.isArray(keySet.keys)) throw new GoogleOAuthError("Google devolvió claves de firma no válidas.");
    const maxAge = Number(/max-age=(\d+)/i.exec(response.headers.get("cache-control") ?? "")?.[1] ?? 300);
    signingKeysCache = {
      keys: keySet.keys,
      expiresAt: Date.now() + Math.min(maxAge, 3600) * 1000,
    };
  }
  let jwk = signingKeysCache.keys.find((key) => key.kid === keyId && key.alg === "RS256" && key.use === "sig");
  if (!jwk && !refresh) return getGoogleSigningKey(keyId, true);
  if (!jwk) throw new GoogleOAuthError("No se encontró la clave de firma de Google.");
  return createPublicKey({ key: jwk, format: "jwk" });
}
