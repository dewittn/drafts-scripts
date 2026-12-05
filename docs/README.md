# Documentation

This directory contains comprehensive documentation for the Drafts Scripts project, organized using the [Diátaxis framework](https://diataxis.fr/).

## Documentation Structure

The Diátaxis framework organizes documentation into four categories based on their purpose and the user's needs:

There are no tutorials or how-to guides yet. The change workflow (sizing, testing in Drafts, commits, checkpoints) lives in the `drafts-change-workflow` skill under `.claude/skills/`.

### 📋 [Reference](reference/)
**Information-oriented** - Technical descriptions and API documentation

- [Drafts Runtime Behavior](reference/drafts-runtime.md) - Non-obvious runtime facts (fresh context per run, global draft write-back, API return values, prompts, names that must match, Eval Draft testing, 1Password)
- [External Services](reference/integrations.md) - How Bear, Ulysses, Things, NocoDB, Kutt, Fastmail, Gmail, language models and Google Forms behave, with workarounds and known issues
- [Build and Tooling](reference/build-tooling.md) - Rules behind the sync pipeline, watch, type check, test runner and other Bun tooling
- [BVR Settings](reference/bvr-settings.md) - What each key in the BVR settings files means
- [BVR Team File](reference/bvr-team-file.md) - The per-team runtime file, form links, and the migration commands
- [Bug Backlog](reference/bug-backlog.md) - Known bugs found in the code, waiting to be fixed
- [Testing](reference/testing.md) - Kinds of test, running them, shared fakes, and the rules a new test follows
- [TypeScript Migration](reference/typescript-migration.md) - Migration plan, with a resume guide at the top
- [Type Check Findings](reference/typecheck-findings.md) - Baseline type check errors ranked by production impact

### 💡 [Explanation](explanation/)
**Understanding-oriented** - Clarification, discussion, and context

- [Conventions Refactor Plan](explanation/conventions-refactor-plan.md) - The conventions refactor, merged into `dev`
- [Season Architecture Plan](explanation/season-architecture-plan.md) - The BVR season rebuild

## Quick Links

- [Project README](../README.md) - Main project documentation
- [Claude Code Instructions](../CLAUDE.md) - Development guidance for Claude Code
- [Scripts](../src/Scripts/) - Source code
- [Test Suite](../Library/Tests/) - Test files

## About Diátaxis

The Diátaxis framework recognizes that documentation serves different purposes:

1. **Tutorials** teach basic competence through lessons
2. **How-to guides** solve specific problems with directions
3. **Reference** provides technical descriptions and facts
4. **Explanation** deepens understanding through discussion

This structure ensures documentation meets users where they are and guides them to where they need to be.
