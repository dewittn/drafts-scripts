#!/usr/bin/env bun
import { editReport } from "./lib/edit-report";
import { editedFile } from "./lib/edited-file";
import { typecheck } from "./lib/typecheck";
import { compareWithBaseline, readBaseline } from "./lib/typecheck-baseline";
import { planFor } from "./lib/typecheck-files";

const file = editedFile(await Bun.stdin.text());
const plan = file == undefined ? undefined : planFor(file);
if (file == undefined || plan == undefined) process.exit(0);

const { findings, toolingFindings, stoppedEarly } = await typecheck(plan);
const reported = [...compareWithBaseline(findings, readBaseline()).newFindings, ...toolingFindings];
if (reported.length == 0) process.exit(0);

process.stderr.write(`${editReport(file, reported, stoppedEarly)}\n`);
process.exit(2);
