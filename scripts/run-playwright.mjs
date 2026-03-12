import { rmSync } from "fs";
import { spawn } from "child_process";
import { execSync } from "child_process";

const ports = [8110, 3210];

function killPort(port) {
  if (process.platform === "win32") {
    let output = "";
    try {
      output = execSync(`netstat -ano -p tcp | findstr :${port}`, {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      });
    } catch {
      return;
    }

    const pids = new Set(
      output
        .split(/\r?\n/)
        .map((line) => line.trim().split(/\s+/))
        .filter((parts) => parts.length >= 5)
        .filter((parts) => parts[1]?.endsWith(`:${port}`) || parts[2]?.endsWith(`:${port}`))
        .map((parts) => parts.at(-1))
        .filter(Boolean),
    );

    for (const pid of pids) {
      try {
        execSync(`taskkill /F /PID ${pid}`, { stdio: "ignore" });
      } catch {
        // Ignore already-exited processes.
      }
    }
    return;
  }

  try {
    const output = execSync(`lsof -ti tcp:${port}`, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });

    for (const pid of output.split(/\r?\n/).filter(Boolean)) {
      try {
        process.kill(Number(pid), "SIGKILL");
      } catch {
        // Ignore already-exited processes.
      }
    }
  } catch {
    // Ignore missing listeners or missing lsof.
  }
}

for (const port of ports) {
  killPort(port);
}

rmSync("tmp/playwright-api.db", { force: true });

const child =
  process.platform === "win32"
    ? spawn("cmd.exe", ["/d", "/s", "/c", "pnpm exec playwright test"], {
        stdio: "inherit",
      })
    : spawn("pnpm", ["exec", "playwright", "test"], {
        stdio: "inherit",
      });

child.on("exit", (code) => {
  process.exit(code ?? 1);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    child.kill(signal);
  });
}
