# AGENTS.md: using the backend-smith CLI

`bs` scaffolds a TypeScript REST API and generates CRUD modules inside it.

## Create a project

`bs create <name>` asks questions unless you pass flags. Agents and CI have no terminal to
answer them, so pass `--yes` and override any default you need:

```bash
bs create my-api --yes
bs create my-api --yes --framework hono --orm prisma --database postgres --storage none
```

| Flag | Values | Default |
|---|---|---|
| `--framework` | `fastify`, `express`, `koa`, `hono` | `fastify` |
| `--orm` | `mongoose`, `typeorm`, `prisma` | `mongoose` |
| `--database` | `postgres`, `mysql`, `sqlite`, `mssql` (mongoose always uses MongoDB) | `postgres` |
| `--email` | `smtp`, `sendgrid`, `mailchimp` | `smtp` |
| `--storage` | `s3`, `cloudinary`, `none` | `s3` |
| `--socket` / `--no-socket` | include Socket.IO | not included |

Without `--yes` and without a terminal, the command fails, lists the missing flags and creates nothing.
It exits non-zero on failure. It installs dependencies with pnpm (npm as a fallback), so it needs network access.

## Add modules

Run from the generated project's root:

```bash
bs create:module product "*name:String" "price:Number" "category:ref(Category)"
```

Other generators: `create:schema`, `create:dto`, `create:service`, `create:controller`,
`create:route`, `create:validation`, `setup:alias`. See `bs --help` and `bs <command> --help`.

- Quote every field: `*`, `|`, `[]`, `{}` and `()` are shell syntax.
- Generators never overwrite files. They warn and continue.
- A new module's routes are **not** mounted automatically.

When a newer release exists, `bs` prints an "Update available" notice to stderr after a command (checked at most
once a day). It is skipped when `CI` or `NO_UPDATE_NOTIFIER` is set.

Each generated project has its own `AGENTS.md` with the exact follow-up steps for its framework and ORM.
Read it before editing the project.
