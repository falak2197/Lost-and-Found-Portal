import "@testing-library/jest-dom";

jest.mock("../src/utils/campusEnv.js", () => ({ campusEnv: { VITE_SUPABASE_URL: "https://test.invalid", VITE_SUPABASE_PUBLISHABLE_KEY: "test" } }));
jest.mock("../src/services/supabase", () => ({
  supabase: {
    auth: {
      onAuthStateChange: jest.fn(), getUser: jest.fn(), getSession: jest.fn(), signUp: jest.fn(),
      signInWithPassword: jest.fn(), signOut: jest.fn(),
      resetPasswordForEmail: jest.fn(), updateUser: jest.fn(),
    },
    storage: { from: jest.fn() }, from: jest.fn(), rpc: jest.fn(),
  },
}));

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
});
afterEach(() => jest.restoreAllMocks());
