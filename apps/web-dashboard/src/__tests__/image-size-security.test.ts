import { describe, expect, test } from "bun:test";
import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";

const require = createRequire(import.meta.url);

const execFileAsync = promisify(execFile);
const CHILD_TIMEOUT_MS = 2_000;

const FORMATS = ["ICNS", "HEIF", "JXL", "PNG"] as const;
const MODULE_SYSTEMS = ["cjs", "esm"] as const;

type Format = (typeof FORMATS)[number];
type ModuleSystem = (typeof MODULE_SYSTEMS)[number];

const INPUT_BUILDERS: Record<Format, string> = {
  PNG: `
const input = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/L9sAAAAASUVORK5CYII=", "base64");
`,
  ICNS: `
const input = Buffer.alloc(16);
input.write("icns", 0, "ascii");
input.writeUInt32BE(16, 4);
input.write("icp4", 8, "ascii");
input.writeUInt32BE(0, 12);
`,
  HEIF: `
const input = Buffer.alloc(64);
input.writeUInt32BE(16, 0);
input.write("ftyp", 4, "ascii");
input.write("mif1", 8, "ascii");
input.writeUInt32BE(48, 16);
input.write("meta", 20, "ascii");
input.writeUInt32BE(36, 28);
input.write("iprp", 32, "ascii");
input.writeUInt32BE(28, 36);
input.write("ipco", 40, "ascii");
input.writeUInt32BE(0, 44);
input.write("ispe", 48, "ascii");
input.writeUInt32BE(16, 56);
input.writeUInt32BE(9, 60);
`,
  JXL: `
const input = Buffer.alloc(44);
input.writeUInt32BE(12, 0);
input.write("JXL ", 4, "ascii");
input.writeUInt32BE(16, 12);
input.write("ftyp", 16, "ascii");
input.write("jxl ", 20, "ascii");
input.writeUInt32BE(0, 28);
input.write("jxlp", 32, "ascii");
`,
};

const EXPECTED_RESULTS: Record<Format, unknown> = {
  ICNS: { ok: false, error: "TypeError: Invalid ICNS" },
  HEIF: { ok: false, error: "TypeError: Invalid HEIF, no sizes found" },
  JXL: { ok: false, error: "TypeError: Invalid JXL" },
  PNG: { ok: true, value: { width: 1, height: 1 } },
};

function resolvedImageSizeModules(format: Format): { imageSize: string; parser: string } {
  return {
    imageSize: require.resolve("image-size"),
    parser: require.resolve(`image-size/types/${format.toLowerCase()}`),
  };
}

function buildChildScript(format: Format, moduleSystem: ModuleSystem): string {
  const modules = resolvedImageSizeModules(format);
  const imports =
    moduleSystem === "cjs"
      ? `
const { imageSize } = require(${JSON.stringify(modules.imageSize)});
const { ${format}: directParser } = require(${JSON.stringify(modules.parser)});
`
      : `
import { imageSize } from ${JSON.stringify(pathToFileURL(modules.imageSize).href)};
import { ${format} as directParser } from ${JSON.stringify(pathToFileURL(modules.parser).href)};
`;

  return `${imports}
${INPUT_BUILDERS[format]}
const run = (calculate) => {
  try {
    const { width, height } = calculate();
    return { ok: true, value: { width, height } };
  } catch (error) {
    return { ok: false, error: String(error) };
  }
};

console.log(JSON.stringify({
  publicEntry: run(() => imageSize(input)),
  directEntry: run(() => directParser.calculate(input)),
}));
`;
}

const TEST_CASES = FORMATS.flatMap((format) =>
  MODULE_SYSTEMS.map((moduleSystem) => ({ format, moduleSystem })),
);

describe("image-size security regression", () => {
  test.each(TEST_CASES)(
    "$format $moduleSystem public and direct parsers terminate",
    async ({ format, moduleSystem }) => {
      const nodeArgs =
        moduleSystem === "esm"
          ? ["--input-type=module", "-e", buildChildScript(format, moduleSystem)]
          : ["-e", buildChildScript(format, moduleSystem)];
      const { stdout, stderr } = await execFileAsync(process.execPath, nodeArgs, {
        cwd: resolve(__dirname, "../.."),
        timeout: CHILD_TIMEOUT_MS,
        killSignal: "SIGKILL",
      });

      const result = JSON.parse(stdout) as {
        publicEntry: unknown;
        directEntry: unknown;
      };

      expect(stderr).toBe("");
      expect(result.publicEntry).toEqual(EXPECTED_RESULTS[format]);
      expect(result.directEntry).toEqual(EXPECTED_RESULTS[format]);
    },
  );

  test("PNG terminates through vinext metadata generation", async () => {
    const format = "PNG" as const;
    const directory = await mkdtemp(join(tmpdir(), "gecko-vinext-image-"));
    try {
      const script = `
import { writeFileSync } from "node:fs";
const { createMetadataRouteEntryData } = await import(
  new URL("./server/metadata-route-build-data.js", import.meta.resolve("vinext"))
);
${INPUT_BUILDERS[format]}
writeFileSync(process.argv[1], input);
try {
  const entry = createMetadataRouteEntryData({
    filePath: process.argv[1], type: "icon", isDynamic: false,
    routePrefix: "", servedUrl: "/icon.png", contentType: "image/png",
  });
  console.log(JSON.stringify({ ok: true, sizes: entry.headData.sizes }));
} catch (error) {
  console.log(JSON.stringify({ ok: false, error: String(error) }));
}
`;
      const { stdout, stderr } = await execFileAsync(
        process.execPath,
        ["--input-type=module", "-e", script, join(directory, "icon.png")],
        {
          cwd: resolve(__dirname, "../.."),
          timeout: CHILD_TIMEOUT_MS,
          killSignal: "SIGKILL",
        },
      );
      expect(stderr).toBe("");
      expect(JSON.parse(stdout)).toEqual({ ok: true, sizes: "1x1" });
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});
