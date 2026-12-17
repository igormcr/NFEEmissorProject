import { writeFile } from "node:fs/promises";
import { createSignedTestDps } from "./dps/fixture.js";

const outputPath = process.argv[2];
if (!outputPath) throw new Error("Pass an output path for the signed fixture XML");

const { xml } = createSignedTestDps("3");
await writeFile(outputPath, xml, { encoding: "utf8", flag: "wx" });
