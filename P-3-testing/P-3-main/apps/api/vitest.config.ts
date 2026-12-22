import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "api",
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/api/**/*.test.ts"],
    env: {
      DATABASE_URL: "postgres://test:test@localhost:5432/bloodnet_test",
      DATA_ENC_KEY: "AQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQE=",
      ID_INDEX_KEY: "AgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgI=",
      DATA_ENC_KEY_VERSION: "1",
      SESSION_COOKIE_NAME: "bloodnet_session",
      SESSION_SECRET: "test-only-session-secret",
      SESSION_TTL_DAYS: "1",
      APP_ENV: "test",
    },
  },
});
