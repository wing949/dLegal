"use strict";

class DomainError extends Error {
  constructor(code, message, details) {
    super(message);
    this.name = "DomainError";
    this.code = code;
    this.details = details;
  }
}

function fail(code, message, details) {
  throw new DomainError(code, message, details);
}

module.exports = { DomainError, fail };
