declare module "js-yaml" {
  export function load(input: string): unknown;
  export function dump(value: unknown, options?: { lineWidth?: number; noRefs?: boolean }): string;
  export class YAMLException extends Error {
    reason: string;
    mark?: { line: number; column: number };
  }
  const yaml: { load: typeof load; dump: typeof dump; YAMLException: typeof YAMLException };
  export default yaml;
}
