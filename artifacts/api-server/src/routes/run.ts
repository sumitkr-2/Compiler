import { Router } from "express";
import { exec } from "child_process";
import { writeFile, unlink, mkdir } from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import os from "os";

const router = Router();

const TIMEOUT_MS = 10000;

function execWithTimeout(cmd: string, timeout: number): Promise<{ stdout: string; stderr: string; code: number }> {
  return new Promise((resolve) => {
    const proc = exec(cmd, { timeout }, (err, stdout, stderr) => {
      resolve({
        stdout: stdout || "",
        stderr: stderr || "",
        code: err ? (err.code as number) || 1 : 0,
      });
    });
    proc.on("error", () => {});
  });
}

router.post("/run", async (req, res) => {
  const { code, language } = req.body as { code: string; language: string };

  if (!code || !language) {
    res.status(400).json({ error: "code and language are required" });
    return;
  }

  const tmpDir = os.tmpdir();
  const ts = Date.now();
  let result: { stdout: string; stderr: string; code: number } = { stdout: "", stderr: "", code: 0 };

  try {
    if (language === "python") {
      const pyFile = path.join(tmpDir, `vcs_${ts}.py`);
      await writeFile(pyFile, code, "utf-8");
      result = await execWithTimeout(`python3 "${pyFile}"`, TIMEOUT_MS);
      unlink(pyFile).catch(() => {});
    } else if (language === "c") {
      const cFile = path.join(tmpDir, `vcs_${ts}.c`);
      const binFile = path.join(tmpDir, `vcs_${ts}`);
      await writeFile(cFile, code, "utf-8");
      const compile = await execWithTimeout(`gcc "${cFile}" -o "${binFile}" 2>&1`, TIMEOUT_MS);
      if (compile.code !== 0) {
        result = { stdout: "", stderr: compile.stdout + compile.stderr, code: compile.code };
      } else {
        result = await execWithTimeout(`"${binFile}"`, TIMEOUT_MS);
      }
      unlink(cFile).catch(() => {});
      unlink(binFile).catch(() => {});
    } else if (language === "cpp") {
      const cppFile = path.join(tmpDir, `vcs_${ts}.cpp`);
      const binFile = path.join(tmpDir, `vcs_${ts}`);
      await writeFile(cppFile, code, "utf-8");
      const compile = await execWithTimeout(`g++ "${cppFile}" -o "${binFile}" 2>&1`, TIMEOUT_MS);
      if (compile.code !== 0) {
        result = { stdout: "", stderr: compile.stdout + compile.stderr, code: compile.code };
      } else {
        result = await execWithTimeout(`"${binFile}"`, TIMEOUT_MS);
      }
      unlink(cppFile).catch(() => {});
      unlink(binFile).catch(() => {});
    } else {
      res.status(400).json({ error: "Unsupported language" });
      return;
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: msg });
    return;
  }

  res.json({
    stdout: result.stdout,
    stderr: result.stderr,
    exitCode: result.code,
  });
});

export default router;
