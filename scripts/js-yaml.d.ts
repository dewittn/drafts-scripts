declare module "js-yaml" {
  export function load(input: string): unknown;
  export class YAMLException extends Error {
    reason: string;
    mark?: { line: number; column: number };
  }
  const yaml: { load: typeof load; YAMLException: typeof YAMLException };
  export default yaml;
}
