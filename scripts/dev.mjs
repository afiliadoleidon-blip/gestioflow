// `npm run dev` at the project root: starts the FastAPI backend (:8001) and the Vite frontend (:3000)
// together, with prefixed logs. Ctrl+C stops both. No extra dependency needed.
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { connect } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const isWin = process.platform === "win32";
const venvPython = join(root, "backend", ".venv", isWin ? "Scripts/python.exe" : "bin/python");

const colors = { backend: "\x1b[36m", frontend: "\x1b[35m" };
const children = [];

function run(name, cmd, args, cwd) {
  // detached on Windows = own process group: uvicorn's auto-reload sends a console Ctrl+C that
  // would otherwise also kill the frontend. windowsHide keeps it from opening a console window.
  const child = spawn(cmd, args, {
    cwd,
    shell: isWin && cmd === "npm",
    detached: isWin,
    windowsHide: true,
    env: { ...process.env, PYTHONUNBUFFERED: "1" },
  });
  const tag = `${colors[name]}[${name}]\x1b[0m `;
  const pipe = (stream, out) => {
    let buf = "";
    stream.on("data", (d) => {
      buf += d.toString();
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() ?? "";
      for (const line of lines) out.write(tag + line + "\n");
    });
  };
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on("exit", (code) => {
    console.log(`${tag}parou (código ${code})`);
    shutdown(code ?? 0);
  });
  children.push(child);
}

let stopping = false;
function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const c of children) {
    if (isWin) {
      // Backend tree on Windows: venv launcher → uvicorn reloader → server worker. If a middle
      // process already died, `taskkill /T` can't reach the rest, so walk the tree by parent id
      // (Windows keeps the dead parent's id) and stop every descendant, deepest first.
      spawnSync("powershell", ["-NoProfile", "-Command", `
        $all = Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId
        $queue = @(${c.pid}); $found = @()
        while ($queue.Count) { $p = $queue[0]; $queue = @($queue | Select-Object -Skip 1)
          $kids = @($all | Where-Object { $_.ParentProcessId -eq $p -and $_.ProcessId -ne $p } | ForEach-Object ProcessId)
          $found += $kids; $queue += $kids }
        [array]::Reverse($found)
        foreach ($id in $found + ${c.pid}) { Stop-Process -Id $id -Force -ErrorAction SilentlyContinue }`],
        { stdio: "ignore" });
    } else if (c.exitCode === null) {
      c.kill("SIGINT");
    }
  }
  if (isWin) {
    // Last sweep by port: the venv launcher's job kills the uvicorn reloader with it, leaving the
    // server worker orphaned (its parent id points at a dead process the tree walk can't reach).
    // Stop whatever still holds our ports, plus python/node children of that (possibly dead) owner.
    spawnSync("powershell", ["-NoProfile", "-Command", `
      foreach ($c in @(Get-NetTCPConnection -LocalPort 8001,3000 -State Listen -ErrorAction SilentlyContinue)) {
        $o = $c.OwningProcess
        Get-CimInstance Win32_Process -Filter "ParentProcessId=$o" | Where-Object { $_.Name -in 'python.exe','node.exe' } |
          ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
        $p = Get-Process -Id $o -ErrorAction SilentlyContinue
        if ($p -and $p.ProcessName -in 'python','node') { Stop-Process -Id $o -Force -ErrorAction SilentlyContinue }
      }`],
      { stdio: "ignore" });
  }
  setTimeout(() => process.exit(code), 300);
}

/** true when something already answers on localhost:port */
function portBusy(port) {
  return new Promise((resolve) => {
    const s = connect({ port, host: "127.0.0.1" });
    s.once("connect", () => { s.destroy(); resolve(true); });
    s.once("error", () => resolve(false));
  });
}
process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

if (!existsSync(venvPython)) {
  console.error(
    "\n⚠  Backend não instalado: falta a pasta backend/.venv\n" +
      "   cd backend\n   python -m venv .venv\n" +
      "   .venv\\Scripts\\pip install -r requirements.txt --extra-index-url https://d33sy5i8bnduwe.cloudfront.net/simple/\n",
  );
  process.exit(1);
}
if (!existsSync(join(root, "frontend", "node_modules"))) {
  console.error("\n⚠  Frontend não instalado: rode  cd frontend && npx yarn install\n");
  process.exit(1);
}
for (const port of [8001, 3000]) {
  if (await portBusy(port)) {
    console.error(
      `\n⚠  A porta ${port} já está em uso: o app provavelmente já está rodando em outro terminal.\n` +
        "   Feche esse terminal (ou aperte Ctrl+C nele) e rode  npm run dev  de novo.\n",
    );
    process.exit(1);
  }
}

run(
  "backend",
  venvPython,
  // Watch only the app code folders: watching backend/ would also scan the thousands of files in
  // .venv (slow) and restart on test edits. (server.py changes need a manual restart.)
  ["-m", "uvicorn", "server:app", "--host", "127.0.0.1", "--port", "8001", "--reload",
   "--reload-dir", "lib", "--reload-dir", "routers", "--reload-dir", "models"],
  join(root, "backend"),
);
run("frontend", "npm", ["run", "dev"], join(root, "frontend"));
console.log("\n  App:  http://localhost:3000\n  API:  http://localhost:8001/api/\n  Ctrl+C para parar.\n");
