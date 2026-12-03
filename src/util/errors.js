/**
 * Base error class for all merumeru-api errors.
 */
export class MercapiError extends Error {
  /**
   * @param {string} message
   * @param {ErrorOptions} [options]
   */
  constructor(message, options) {
    super(message, options);
    this.name = "MercapiError";
  }
}

/**
 * Error thrown when an API response cannot be parsed as expected.
 */
export class ParseAPIResponseError extends MercapiError {
  /**
   * @param {string} message
   * @param {ErrorOptions} [options]
   */
  constructor(message, options) {
    super(message, options);
    this.name = "ParseAPIResponseError";
  }
}

/**
 * Error thrown when request parameters are invalid.
 */
export class IncorrectRequestError extends MercapiError {
  /**
   * @param {string} message
   * @param {ErrorOptions} [options]
   */
  constructor(message, options) {
    super(message, options);
    this.name = "IncorrectRequestError";
  }
}

/**
 * Error thrown when an HTTP request to Mercari fails with a non-OK status.
 */
export class MercapiHttpError extends MercapiError {
  /**
   * @param {string} message
   * @param {{ status: number, url: string, body?: string, cause?: unknown }} details
   */
  constructor(message, { status, url, body = "", cause } = { status: 0, url: "" }) {
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = "MercapiHttpError";
    /** @type {number} */
    this.status = status;
    /** @type {string} */
    this.url = url;
    /** @type {string} */
    this.body = body;
  }
}
