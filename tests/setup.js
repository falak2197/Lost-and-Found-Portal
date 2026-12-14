import "@testing-library/jest-dom";
import { webcrypto } from "node:crypto";
import { TextEncoder } from "node:util";

Object.defineProperty(window, "crypto", { value: webcrypto, configurable: true });
global.TextEncoder = TextEncoder;

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
});
afterEach(() => jest.restoreAllMocks());
