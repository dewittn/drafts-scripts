import { relative, resolve } from "node:path";
import { repoRoot as root } from "./drafts-paths";

export function editedFile(hookInput: string): string | undefined {
  try {
    const file: unknown = JSON.parse(hookInput)?.tool_input?.file_path;
    return typeof file == "string" ? relative(root, resolve(root, file)) : undefined;
  } catch {
    return undefined;
  }
}
