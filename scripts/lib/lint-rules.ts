import type { AST, Rule, SourceCode } from "eslint";
import type { Comment, Node } from "estree";
import { resolveDraftsRequire } from "./source-tree";

type LineComment = Comment & { loc: AST.SourceLocation };

const sectionBorder = /^\s*\*{3,}\s*$/;
const sectionHeader = /^\s*-{3,}\s+\S.*\s-{3,}\s*$/;

const isJSDoc = (comment: Comment) => comment.type == "Block" && comment.value.startsWith("*");
const isBorder = (comment: Comment) => sectionBorder.test(comment.value);
const isHeader = (comment: Comment) => sectionHeader.test(comment.value);

function standsAlone(comment: Comment, sourceCode: SourceCode) {
  const before = sourceCode.getTokenBefore(comment, { includeComments: true });
  return before?.loc == undefined || before.loc.end.line < comment.loc!.start.line;
}

function consecutiveRuns(comments: LineComment[]) {
  const runs: LineComment[][] = [];
  for (const comment of comments) {
    const run = runs.at(-1);
    const previous = run?.at(-1);
    previous && previous.loc.end.line + 1 == comment.loc.start.line ? run!.push(comment) : runs.push([comment]);
  }
  return runs;
}

function outsideSectionMarkers(run: LineComment[]) {
  const borders = run.flatMap((comment, index) => (isBorder(comment) ? [index] : []));
  const first = borders[0] ?? Infinity;
  const last = borders.at(-1) ?? -Infinity;
  return run.filter((comment, index) => !isBorder(comment) && !isHeader(comment) && !(first < index && index < last));
}

export const noComments: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    schema: [],
    messages: {
      comment:
        "No comments: names and small functions carry the meaning, and Drafts quirks go in " +
        "docs/reference/drafts-runtime.md. Only JSDoc blocks (/** ... */) and section headers, boxed in " +
        "// **** or written // --- Title ---, are allowed (drafts/no-comments).",
    },
  },
  create(context) {
    const sourceCode = context.sourceCode;
    return {
      Program() {
        const comments = sourceCode.getAllComments();
        const blocks = comments.filter((comment) => comment.type == "Block" && !isJSDoc(comment));
        const lines = comments.filter((comment) => comment.type == "Line") as LineComment[];
        const trailing = lines.filter((comment) => !standsAlone(comment, sourceCode));
        const standalone = lines.filter((comment) => standsAlone(comment, sourceCode));
        const flagged = [...blocks, ...trailing, ...consecutiveRuns(standalone).flatMap(outsideSectionMarkers)];
        for (const comment of flagged) context.report({ loc: comment.loc!, messageId: "comment" });
      },
    };
  },
};

function literalText(node: Node | undefined) {
  if (node?.type == "Literal" && typeof node.value == "string") return node.value;
  if (node?.type == "TemplateLiteral" && node.expressions.length == 0) return node.quasis[0].value.cooked ?? undefined;
  return undefined;
}

export const requirePath: Rule.RuleModule = {
  meta: {
    type: "problem",
    schema: [
      {
        type: "object",
        properties: { repo: { type: "string" } },
        required: ["repo"],
        additionalProperties: false,
      },
    ],
    messages: {
      missing:
        'require("{{path}}") points at no file. Drafts resolves every require path from Library/Scripts/ (built from src/Scripts/), ' +
        'whatever file it is in: write "shared/libraries/DraftsUI.js" or "../Actions/nr/x.js" (drafts/require-path).',
    },
  },
  create(context) {
    const { repo } = context.options[0] as { repo: string };
    return {
      CallExpression(node) {
        if (node.callee.type != "Identifier" || node.callee.name != "require") return;
        const path = literalText(node.arguments[0] as Node | undefined);
        if (path == undefined || resolveDraftsRequire(path, repo) != undefined) return;
        context.report({ node: node.arguments[0], messageId: "missing", data: { path } });
      },
    };
  },
};

const mutatingMethods = new Set(["push", "unshift", "splice", "pop", "shift", "sort", "reverse"]);

function isSettingsCall(node: Node | null | undefined) {
  if (node?.type != "CallExpression" || node.callee.type != "MemberExpression") return false;
  return node.callee.property.type == "Identifier" && node.callee.property.name == "settings";
}

function isSettingsField(node: Node) {
  return (node.type == "Identifier" || node.type == "PrivateIdentifier") && node.name == "settings";
}

function readsFieldSettings(node: Node | null | undefined): boolean {
  if (node?.type != "MemberExpression") return false;
  if (node.object.type == "ThisExpression") return isSettingsField(node.property);
  return readsFieldSettings(node.object);
}

function settingsSource(node: Node | null | undefined) {
  if (isSettingsCall(node)) return "shared";
  if (readsFieldSettings(node)) return "field";
  return undefined;
}

type ParentedNode = Node & { parent?: ParentedNode | null };

function outermostMember(node: ParentedNode): ParentedNode {
  const parent = node.parent;
  if (parent?.type != "MemberExpression" || parent.object != node) return node;
  return outermostMember(parent);
}

function changesValue(reference: ParentedNode) {
  const member = outermostMember(reference);
  const parent = member.parent;
  if (member != reference && parent?.type == "AssignmentExpression" && parent.left == member) return true;
  if (member.type != "MemberExpression" || member.property.type != "Identifier") return false;
  return parent?.type == "CallExpression" && parent.callee == member && mutatingMethods.has(member.property.name);
}

export const settingsCopy: Rule.RuleModule = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      shared:
        "{{name}} comes from ui.settings(), which returns the same object on every call, so this change stays for the " +
        "rest of the run and a second prompt repeats it. Read the section with ui.settingsCopy(), and set any Date on the " +
        "copy afterwards, since the JSON copy turns a Date into a string (drafts/settings-copy).",
      field:
        "{{name}} comes from this.settings, the settings object every class in the run reads, so this change stays for the " +
        "rest of the run and the next prompt built from it repeats it. Build what the prompt needs as a new object " +
        "({ ...menuSettings, menuItems }) or from ui.settingsCopy(); copy first and set any Date afterwards, since the JSON " +
        "copy turns a Date into a string (drafts/settings-copy).",
    },
  },
  create(context) {
    return {
      VariableDeclarator(node) {
        const messageId = settingsSource(node.init as Node | null);
        if (messageId == undefined) return;
        for (const variable of context.sourceCode.getDeclaredVariables(node)) {
          const changed = variable.references.filter((reference) => changesValue(reference.identifier as ParentedNode));
          for (const reference of changed) context.report({ node: reference.identifier, messageId, data: { name: variable.name } });
        }
      },
    };
  },
};
