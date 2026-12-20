# 888tools Agent Skill Manifest

The canonical, auto-generated agent skill manifest is published at:

- **`public/SKILL.md`** (`https://tool.david888.com/SKILL.md`)
- **`public/llms.txt`** (`https://tool.david888.com/llms.txt`)
- **`public/sitemap.xml`** (`https://tool.david888.com/sitemap.xml`)

Regenerate all discovery artifacts directly from `src/tools/index.ts` and `src/services/webmcp/tools/` via:

```bash
node scripts/generate-discovery.mjs
```

See [docs/webmcp.md](./docs/webmcp.md) and [docs/architecture.md](./docs/architecture.md) for full integration details.
