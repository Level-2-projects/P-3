#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const chatbotDir = join(root, "apps", "chatbot");
const isWindows = process.platform === "win32";

const venvPython = isWindows
  ? join(chatbotDir, ".venv", "Scripts", "python.exe")
  : join(chatbotDir, ".venv", "bin", "python");

function printSetup() {
  const pip = isWindows
    ? ".venv\\Scripts\\python -m pip install -r requirements.txt"
    : ".venv/bin/python -m pip install -r requirements.txt";
  console.error(
    [
      "",
      "Chatbot tests need a one-time Python setup (pytest is not installed yet).",
      "Run these once from the project root, then run npm test again:",
      "",
      "  cd apps/chatbot",
      "  python -m venv .venv",
      `  ${pip}`,
      "  cd ../..",
      "  npm run test:chatbot",
      "",
    ].join("\n"),
  );
}

const python = process.env.CHATBOT_PYTHON || venvPython;

if (!existsSync(python) && !process.env.CHATBOT_PYTHON) {
  printSetup();
  process.exit(1);
}

const probe = spawnSync(python, ["-m", "pytest", "--version"], {
  cwd: chatbotDir,
  stdio: "ignore",
});
if (probe.error || probe.status !== 0) {
  printSetup();
  process.exit(1);
}

const result = spawnSync(python, ["-m", "pytest", "tests", "-q"], {
  cwd: chatbotDir,
  stdio: "inherit",
});
process.exit(result.status ?? 1);
