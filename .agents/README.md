# Workspace skills

Skills committed with this repository so that every agent working on Abicus Desktop starts with the
same, version-matched guidance. They are picked up automatically from `.agents/skills/<name>/SKILL.md`
— no configuration needed.

| Skill | Why it is here |
| --- | --- |
| `tauri-v2` | Window/capability/IPC patterns for Tauri v2 — the exact stack in `src-tauri/` |
| `vite-v8` | Our bundler is Vite 8 (Rolldown/Oxc): config, environments and plugin hooks |
| `commit-helper` | Keeps commit messages in Conventional Commits form (see `AGENTS.md`) |
| `code-reviewer` | Shared review checklist for shell, Rust and CSS changes |

## Provenance

Installed from [`nodnarbnitram/claude-code-extensions`](https://github.com/nodnarbnitram/claude-code-extensions)
(MIT), `.claude/skills/` directory, on 2026-12-14. Files are copied unmodified.

## Updating

The Skills CLI cannot always clone in sandboxed environments, so the supported path is a plain clone:

```bash
git clone --depth 1 https://github.com/nodnarbnitram/claude-code-extensions.git /tmp/cce
cp -r /tmp/cce/.claude/skills/tauri-v2        .agents/skills/
cp -r /tmp/cce/.claude/skills/vite-v8        .agents/skills/
cp -r /tmp/cce/.claude/skills/commit-helper  .agents/skills/
cp -r /tmp/cce/.claude/skills/code-reviewer  .agents/skills/
```

Review the diff before committing: these files are instructions an agent may follow, so treat an
unexpected change like a code change.

## Adding a skill

1. Search with `npx skills find <topic>` (or browse <https://skills.sh>).
2. Prefer sources with 1K+ installs and a known upstream repository.
3. Copy the skill directory into `.agents/skills/`, keep the `SKILL.md` frontmatter intact.
4. Add a row to the table above describing *why* this repository needs it.
