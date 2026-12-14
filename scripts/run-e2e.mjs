import { spawn, spawnSync } from "node:child_process";

const port = process.env.PORT ?? "3000";
const baseUrl = `http://127.0.0.1:${port}`;

const server = spawn(
  process.execPath,
  ["./node_modules/next/dist/bin/next", "start", "-p", port, "-H", "127.0.0.1"],
  {
    stdio: "ignore",
    env: { ...process.env },
  },
);

async function waitForHealth() {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return;
    } catch {
      // keep polling until deadline
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Next server failed to become healthy at ${baseUrl}`);
}

let exitCode = 1;
try {
  await waitForHealth();
  const res = spawnSync(
    process.execPath,
    [
      "./node_modules/@playwright/test/cli.js",
      "test",
      ...process.argv.slice(2),
    ],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        PLAYWRIGHT_SKIP_WEBSERVER: "1",
        PLAYWRIGHT_BASE_URL: baseUrl,
      },
    },
  );
  exitCode = res.status ?? 1;
} finally {
  server.kill("SIGTERM");
}

process.exit(exitCode);
