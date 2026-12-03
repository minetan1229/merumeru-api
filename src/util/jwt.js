/**
 * @typedef {object} PublicEcJwk
 * @property {string} crv
 * @property {string} kty
 * @property {string} x
 * @property {string} y
 */

/**
 * @typedef {object} DpopKeyPair
 * @property {CryptoKey} privateKey
 * @property {CryptoKey} publicKey
 * @property {PublicEcJwk} publicJwk
 */

const textEncoder = new TextEncoder();

/** @type {Crypto | undefined} */
let cachedCrypto;

/**
 * Resolve the Web Crypto API (`globalThis.crypto`, falling back to `node:crypto` on Node 18).
 * @returns {Promise<Crypto>}
 */
async function getWebCrypto() {
  if (globalThis.crypto?.subtle) {
    return globalThis.crypto;
  }
  if (!cachedCrypto) {
    const { webcrypto } = await import("node:crypto");
    cachedCrypto = /** @type {Crypto} */ (/** @type {unknown} */ (webcrypto));
  }
  return cachedCrypto;
}

/**
 * Encode bytes as unpadded base64url (RFC 4648 Section 5).
 * @param {Uint8Array} bytes
 * @returns {string}
 */
function base64UrlEncode(bytes) {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString("base64url");
  }
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return globalThis
    .btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/**
 * Encode a JSON-serializable object as UTF-8 base64url.
 * @param {Record<string, unknown>} value
 * @returns {string}
 */
function encodeJsonPart(value) {
  return base64UrlEncode(textEncoder.encode(JSON.stringify(value)));
}

/**
 * Generate an extractable ECDSA P-256 key pair and its minimal public JWK.
 * @returns {Promise<DpopKeyPair>}
 */
export async function generateKeyPair() {
  const webCrypto = await getWebCrypto();
  const { privateKey, publicKey } = await webCrypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );

  const exported = await webCrypto.subtle.exportKey("jwk", publicKey);
  /** @type {PublicEcJwk} */
  const publicJwk = {
    crv: /** @type {string} */ (exported.crv),
    kty: /** @type {string} */ (exported.kty),
    x: /** @type {string} */ (exported.x),
    y: /** @type {string} */ (exported.y),
  };

  return { privateKey, publicKey, publicJwk };
}

/**
 * Generate an ES256 DPoP JWT signed with the provided ECDSA P-256 key pair.
 * @param {string} url Full request URL (htu claim).
 * @param {string} method HTTP method (htm claim, uppercased).
 * @param {DpopKeyPair} keyPair Key pair returned by {@link generateKeyPair}.
 * @param {Record<string, unknown>} [extraPayload] Additional JWT payload claims.
 * @returns {Promise<string>} Compact JWS string (`header.payload.signature`).
 */
export async function generateDpop(url, method, keyPair, extraPayload = {}) {
  const webCrypto = await getWebCrypto();
  const header = {
    typ: "dpop+jwt",
    alg: "ES256",
    jwk: keyPair.publicJwk,
  };

  const payload = {
    iat: Math.floor(Date.now() / 1000),
    jti: webCrypto.randomUUID(),
    htu: url,
    htm: method.toUpperCase(),
    ...extraPayload,
  };

  const signingInput = `${encodeJsonPart(header)}.${encodeJsonPart(payload)}`;
  const signatureBuffer = await webCrypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    keyPair.privateKey,
    textEncoder.encode(signingInput),
  );

  const encodedSignature = base64UrlEncode(new Uint8Array(signatureBuffer));
  return `${signingInput}.${encodedSignature}`;
}
