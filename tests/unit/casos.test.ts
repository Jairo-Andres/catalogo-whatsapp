import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");
const FOLDERS: Record<string, string> = { unit: "unit", db: "db", api: "api", e2e: "e2e", fotos: "photos" };

it("cada caso de docs/calidad/CASOS.md apunta a una prueba que existe", () => {
  const cases = readFileSync(path.join(root, "docs/calidad/CASOS.md"), "utf8")
    .split("\n")
    .filter((line) => /^\| CP-\d+/.test(line))
    .map((line) => {
      const cells = line.split("|").map((c) => c.trim());
      const [, folder, name] = /^`(\w+)`: (.+)$/.exec(cells[5])!;
      return { id: cells[1], folder, name };
    });
  expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length);
  expect(cases.length).toBeGreaterThan(20);
  const missing = cases.filter(({ folder, name }) => {
    const dir = path.join(root, "tests", FOLDERS[folder]);
    return !readdirSync(dir)
      .filter((f) => /\.(test|spec)\.ts$/.test(f))
      .some((f) => readFileSync(path.join(dir, f), "utf8").includes(`"${name}"`));
  });
  expect(missing).toEqual([]);
});
