import "@testing-library/jest-dom";
import { webcrypto } from "node:crypto";
import { TextEncoder } from "node:util";

// Jest runs outside Vite, so use the API client's default development URL.
jest.mock("../src/services/apiUrl", () => ({ apiUrl: undefined }));

Object.defineProperty(window, "crypto", { value: webcrypto, configurable: true });
global.TextEncoder = TextEncoder;

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
});
afterEach(() => jest.restoreAllMocks());
