module.exports = {
  testEnvironment: "jsdom",
  collectCoverageFrom: ["src/**/*.{js,jsx}"],
  moduleNameMapper: { "[.](css|jpg)$": "<rootDir>/tests/styleMock.cjs" },
  setupFilesAfterEnv: ["<rootDir>/tests/setup.js"],
  transform: {
    "^.+[.]jsx?$": ["babel-jest", {
      presets: [
        ["@babel/preset-env", { targets: { node: "current" } }],
        ["@babel/preset-react", { runtime: "automatic" }],
      ],
    }],
  },
};
