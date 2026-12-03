import assert from "node:assert/strict";
import { webcrypto as nodeWebCrypto } from "node:crypto";
import { describe, it } from "node:test";

import {
  IncorrectRequestError,
  MercapiError,
  MercapiHttpError,
  ParseAPIResponseError,
} from "../src/util/errors.js";
import { generateDpop, generateKeyPair } from "../src/util/jwt.js";

const webCrypto = /** @type {Crypto} */ (
  /** @type {unknown} */ (globalThis.crypto ?? nodeWebCrypto)
);

/**
 * Decode a base64url string into an ArrayBuffer-backed Uint8Array.
 * @param {string} input
 * @returns {Uint8Array<ArrayBuffer>}
 */
function base64UrlDecode(input) {
  const buf = Buffer.from(input, "base64url");
  const bytes = new Uint8Array(new ArrayBuffer(buf.length));
  bytes.set(buf);
  return bytes;
}

/**
 * Decode a base64url-encoded JSON JWT segment.
 * @param {string} segment
 * @returns {Record<string, unknown>}
 */
function decodeJsonSegment(segment) {
  return JSON.parse(new TextDecoder().decode(base64UrlDecode(segment)));
}

describe("JWT DPoP signer", () => {
  it("generateKeyPair() produces a valid P-256 key pair with minimal publicJwk", async () => {
    const keyPair = await generateKeyPair();

    assert.ok(keyPair.privateKey, "privateKey should be defined");
    assert.ok(keyPair.publicKey, "publicKey should be defined");
    assert.deepEqual(Object.keys(keyPair.publicJwk).sort(), ["crv", "kty", "x", "y"]);
    assert.equal(keyPair.publicJwk.crv, "P-256");
    assert.equal(keyPair.publicJwk.kty, "EC");
    assert.equal(typeof keyPair.publicJwk.x, "string");
    assert.equal(typeof keyPair.publicJwk.y, "string");
    assert.ok(keyPair.publicJwk.x.length > 0);
    assert.ok(keyPair.publicJwk.y.length > 0);
  });

  it("generateDpop() produces a 3-part JWT with expected header, payload, and extraPayload", async () => {
    const keyPair = await generateKeyPair();
    const url = "https://api.mercari.jp/items/get?id=m1234567890&country_code=JP";
    const before = Math.floor(Date.now() / 1000);
    const token = await generateDpop(url, "get", keyPair, { uuid: "test-device-uuid-1234" });
    const after = Math.floor(Date.now() / 1000);

    const parts = token.split(".");
    assert.equal(parts.length, 3, "JWT must have 3 dot-separated parts");

    const [encodedHeader, encodedPayload, encodedSignature] = parts;
    const header = decodeJsonSegment(encodedHeader);
    const payload = decodeJsonSegment(encodedPayload);
    const signatureBytes = base64UrlDecode(encodedSignature);

    assert.equal(header.typ, "dpop+jwt");
    assert.equal(header.alg, "ES256");
    assert.deepEqual(header.jwk, keyPair.publicJwk);

    assert.equal(payload.htu, url);
    assert.equal(payload.htm, "GET");
    assert.equal(payload.uuid, "test-device-uuid-1234");
    assert.equal(typeof payload.iat, "number");
    assert.ok(
      /** @type {number} */ (payload.iat) >= before && /** @type {number} */ (payload.iat) <= after,
      "iat should be within current unix timestamp window",
    );
    assert.match(
      /** @type {string} */ (payload.jti),
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    assert.equal(signatureBytes.byteLength, 64, "ES256 raw IEEE P1363 signature must be 64 bytes");
  });

  it("cryptographically verifies the generated JWT signature using imported JWK public key", async () => {
    const keyPair = await generateKeyPair();
    const url = "https://api.mercari.jp/v2/entities:search?limit=30";
    const token = await generateDpop(url, "POST", keyPair, { uuid: "verify-uuid" });

    const [encodedHeader, encodedPayload, encodedSignature] = token.split(".");
    const header = decodeJsonSegment(encodedHeader);

    const importedKey = await webCrypto.subtle.importKey(
      "jwk",
      /** @type {JsonWebKey} */ (header.jwk),
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );

    const signingInput = new TextEncoder().encode(`${encodedHeader}.${encodedPayload}`);
    const signature = base64UrlDecode(encodedSignature);

    const isValid = await webCrypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      importedKey,
      signature,
      signingInput,
    );
    assert.equal(isValid, true, "JWT signature must verify with embedded JWK public key");

    const tamperedInput = new TextEncoder().encode(`${encodedHeader}.${encodedPayload}x`);
    const isTamperedValid = await webCrypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      importedKey,
      signature,
      tamperedInput,
    );
    assert.equal(isTamperedValid, false, "Tampered signing input must fail verification");
  });
});

describe("Error classes", () => {
  it("preserves inheritance chain and names for MercapiError subclasses", () => {
    const base = new MercapiError("base failure");
    const parseErr = new ParseAPIResponseError("invalid json");
    const reqErr = new IncorrectRequestError("missing query");

    assert.ok(base instanceof Error);
    assert.ok(base instanceof MercapiError);
    assert.equal(base.name, "MercapiError");
    assert.equal(base.message, "base failure");

    assert.ok(parseErr instanceof Error);
    assert.ok(parseErr instanceof MercapiError);
    assert.ok(parseErr instanceof ParseAPIResponseError);
    assert.equal(parseErr.name, "ParseAPIResponseError");
    assert.equal(parseErr.message, "invalid json");

    assert.ok(reqErr instanceof Error);
    assert.ok(reqErr instanceof MercapiError);
    assert.ok(reqErr instanceof IncorrectRequestError);
    assert.equal(reqErr.name, "IncorrectRequestError");
    assert.equal(reqErr.message, "missing query");
  });

  it("sets status, url, and body properties on MercapiHttpError", () => {
    const httpErr = new MercapiHttpError("Request failed with status 403", {
      status: 403,
      url: "https://api.mercari.jp/items/get?id=m1",
      body: '{"error":"forbidden"}',
    });

    assert.ok(httpErr instanceof Error);
    assert.ok(httpErr instanceof MercapiError);
    assert.ok(httpErr instanceof MercapiHttpError);
    assert.equal(httpErr.name, "MercapiHttpError");
    assert.equal(httpErr.message, "Request failed with status 403");
    assert.equal(httpErr.status, 403);
    assert.equal(httpErr.url, "https://api.mercari.jp/items/get?id=m1");
    assert.equal(httpErr.body, '{"error":"forbidden"}');

    const defaultBodyErr = new MercapiHttpError("Not found", {
      status: 404,
      url: "https://api.mercari.jp/items/get?id=missing",
    });
    assert.equal(defaultBodyErr.status, 404);
    assert.equal(defaultBodyErr.body, "");
  });
});
