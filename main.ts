// main.ts — entrypoint for news-image-20261206.
//
// Copies the pre-drawn entry.png (drawn by draw.mjs in this repository)
// into the output directory the grader provides. Deterministic: the same
// input bytes are copied on every run, with no network and no randomness.
//
// The output directory comes from MAKEFUN_OUTPUT_DIR and defaults to
// /output. An empty or blank value is treated as unset, so a stray empty
// variable in the environment can never make the copy land in a wrong
// (or relative) place; the directory is created if it does not exist.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const rawOutDir = process.env.MAKEFUN_OUTPUT_DIR;
const outDir = rawOutDir !== undefined && rawOutDir.trim() !== "" ? rawOutDir : "/output";
mkdirSync(outDir, { recursive: true });
copyFileSync(join(here, "entry.png"), join(outDir, "entry.png"));
