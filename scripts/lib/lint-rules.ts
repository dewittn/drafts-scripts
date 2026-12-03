import type { AST, Rule, SourceCode } from "eslint";
import type { Comment, Node } from "estree";
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";

type LineComment = Comment & { loc: AST.SourceLocation };

const sectionBorder = /^\s*\*{3,}\s*$/;

const isJSDoc = (comment: Comment) => comment.type == "Block" && comment.value.startsWith("*");
const isBorder = (comment: Comment) => sectionBorder.test(comment.value);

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
  return run.filter((comment, index) => !isBorder(comment) && !(first < index && index < last));
}

export const noComments: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    schema: [],
    messages: {
      comment:
        "No comments: names and small functions carry the meaning, and Drafts quirks go in " +
        "docs/reference/drafts-runtime.md. Only JSDoc blocks (/** ... */) and boxed // **** section " +
        "markers are allowed (drafts/no-comments).",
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

const isFile = (path: string) => existsSync(path) && statSync(path).isFile();

export const requirePath: Rule.RuleModule = {
  meta: {
    type: "problem",
    schema: [
      {
        type: "object",
        properties: { root: { type: "string" } },
        required: ["root"],
        additionalProperties: false,
      },
    ],
    messages: {
      missing:
        'require("{{path}}") points at no file. Drafts resolves every require path from Library/Scripts/, ' +
        'whatever file it is in: write "shared/libraries/DraftsUI.js" or "../Actions/nr/x.js" (drafts/require-path).',
    },
  },
  create(context) {
    const { root } = context.options[0] as { root: string };
    return {
      CallExpression(node) {
        if (node.callee.type != "Identifier" || node.callee.name != "require") return;
        const path = literalText(node.arguments[0] as Node | undefined);
        if (path == undefined || isFile(join(root, path))) return;
        context.report({ node: node.arguments[0], messageId: "missing", data: { path } });
      },
    };
  },
};
