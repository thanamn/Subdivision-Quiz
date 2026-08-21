import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { writeBakeoffReport } from "./report";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function pythonCommand() {
  const commands = process.platform === "win32" ? ["py", "python"] : ["python3", "python"];

  for (const command of commands) {
    const result = spawnSync(command, ["--version"], {
      cwd: root,
      encoding: "utf8",
    });
    if (result.status === 0) {
      return command;
    }
  }

  throw new Error("Python 3 is required to run the Overture bake-off importer.");
}

const command = pythonCommand();
const result = spawnSync(command, ["scripts/overture/import_bakeoff.py"], {
  cwd: root,
  stdio: "inherit",
  env: {
    ...process.env,
    PYTHONUTF8: "1",
  },
});

if (result.status !== 0) {
  process.exitCode = result.status ?? 1;
} else {
  writeBakeoffReport(root);
}
