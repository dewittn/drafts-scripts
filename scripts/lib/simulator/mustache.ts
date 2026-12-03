import { type Failures, strict } from "./event-log";

type Variable = { kind: "variable"; name: string; escape: boolean };
type Section = { kind: "section"; name: string; inverted: boolean; children: Node[] };
type Node = string | Variable | Section;

const tagPattern = /\{\{(\{\s*([^}]*?)\s*\}|([#^/!&>]?)\s*([^}]*?)\s*)\}\}/g;

const htmlEscapes: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

const escapeHTML = (text: string) => text.replace(/[&<>"']/g, (char) => htmlEscapes[char]);

function addTag(open: Section[], [tripleName, sigil, name]: (string | undefined)[], fail: (message: string) => Error): void {
  const current = open[open.length - 1];
  if (tripleName != undefined) return void current.children.push({ kind: "variable", name: tripleName, escape: false });
  if (sigil == "!") return;
  if (sigil == ">") throw fail(`partials ({{>${name}}}) are not simulated`);
  if (sigil == "/") {
    if (current.name != name) throw fail(`{{/${name}}} closes {{#${current.name}}}`);
    return void open.pop();
  }
  if (sigil == "#" || sigil == "^") {
    const section: Section = { kind: "section", name: `${name}`, inverted: sigil == "^", children: [] };
    current.children.push(section);
    return void open.push(section);
  }
  current.children.push({ kind: "variable", name: `${name}`, escape: sigil != "&" });
}

function parse(template: string, fail: (message: string) => Error): Node[] {
  const root: Section = { kind: "section", name: "", inverted: false, children: [] };
  const open: Section[] = [root];
  let position = 0;

  for (const match of template.matchAll(tagPattern)) {
    open[open.length - 1].children.push(template.slice(position, match.index));
    position = match.index + match[0].length;
    addTag(open, match.slice(2), fail);
  }
  if (open.length > 1) throw fail(`{{#${open[open.length - 1].name}}} is never closed`);
  root.children.push(template.slice(position));
  return root.children;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value == "object" && value != null;

function lookup(stack: unknown[], name: string): unknown {
  if (name == ".") return stack[stack.length - 1];
  const [first, ...rest] = name.split(".");
  const holder = [...stack].reverse().find((context) => isObject(context) && first in context);
  return rest.reduce((value, key) => (isObject(value) ? value[key] : undefined), isObject(holder) ? holder[first] : undefined);
}

const isEmpty = (value: unknown) => !value || (Array.isArray(value) && value.length == 0);

function render(nodes: Node[], stack: unknown[], escape: boolean): string {
  return nodes.map((node) => renderNode(node, stack, escape)).join("");
}

function renderNode(node: Node, stack: unknown[], escape: boolean): string {
  if (typeof node == "string") return node;
  const value = lookup(stack, node.name);

  if (node.kind == "variable") {
    const text = value == undefined ? "" : `${value}`;
    return escape && node.escape ? escapeHTML(text) : text;
  }
  if (node.inverted) return isEmpty(value) ? render(node.children, stack, escape) : "";
  if (isEmpty(value)) return "";
  if (Array.isArray(value)) return value.map((item) => render(node.children, [...stack, item], escape)).join("");
  return render(node.children, isObject(value) ? [...stack, value] : stack, escape);
}

export function makeMustacheTemplate(failures: Failures) {
  const createWithTemplate = (template: string) => {
    const nodes = parse(`${template}`, (message) => failures.record(`MustacheTemplate: ${message}.`));
    const instance = {
      contentType: "html",
      lastError: undefined,
      render: (data: unknown) => render(nodes, [data], instance.contentType != "text"),
    };
    return strict("mustacheTemplate", instance, failures);
  };
  return strict("MustacheTemplate", { createWithTemplate }, failures);
}

export const markdownMarker = "<!-- GitHubMarkdown is not simulated: the Markdown below was not rendered -->";

export function makeGitHubMarkdown(failures: Failures) {
  const create = () => {
    const renderer = { hardBreaks: false, render: (markdown: string) => `${markdownMarker}\n${markdown}` };
    return strict("gitHubMarkdown", renderer, failures);
  };
  return strict("GitHubMarkdown", { create }, failures);
}
