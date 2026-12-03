import { IncorrectRequestError, MercapiError } from "./errors.js";

/**
 * @typedef {object} ProxyFetchOptions
 * @property {Record<string, string>} [headers] Extra proxy headers passed to ProxyAgent.
 * @property {(url: string, init?: RequestInit & { dispatcher?: unknown }) => Promise<Response>} [baseFetch]
 *   Optional fetch implementation (defaults to `globalThis.fetch`).
 * @property {(proxyUrl: string, options?: Record<string, unknown>) => Promise<unknown>} [agentFactory]
 *   Optional custom dispatcher factory (useful for testing or custom agents).
 */

/**
 * Create a `fetch`-compatible function that routes requests through an HTTP/HTTPS proxy.
 * Keeps `merumeru-api` zero-dependency by dynamically importing `undici` only when used.
 *
 * @param {string} proxyUrl Proxy URL (e.g. `http://127.0.0.1:8080` or `http://user:pass@host:8080`).
 * @param {ProxyFetchOptions} [options]
 * @returns {Promise<(url: string, init?: RequestInit) => Promise<Response>>}
 */
export async function createProxyFetch(proxyUrl, options = {}) {
  if (!proxyUrl || typeof proxyUrl !== "string") {
    throw new IncorrectRequestError("proxyUrl must be a non-empty string.");
  }

  const baseFetch = options.baseFetch ?? globalThis.fetch;
  if (typeof baseFetch !== "function") {
    throw new MercapiError("No global fetch implementation available.");
  }

  let dispatcher;
  if (typeof options.agentFactory === "function") {
    dispatcher = await options.agentFactory(proxyUrl, options);
  } else {
    try {
      const undiciModuleName = "undici";
      const undici = await import(undiciModuleName);
      const ProxyAgent = undici.ProxyAgent;
      if (typeof ProxyAgent !== "function") {
        throw new MercapiError("undici.ProxyAgent is not available.");
      }
      dispatcher = new ProxyAgent(
        options.headers ? { uri: proxyUrl, headers: options.headers } : proxyUrl,
      );
    } catch (error) {
      if (error instanceof MercapiError) {
        throw error;
      }
      throw new MercapiError(
        'Proxy support requires the optional "undici" package. Install it with: npm install undici',
        { cause: error },
      );
    }
  }

  return (url, init = {}) =>
    baseFetch(url, /** @type {RequestInit & { dispatcher?: unknown }} */ ({
      ...init,
      dispatcher,
    }));
}
