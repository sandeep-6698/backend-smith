import { type ProjectConfig, type Framework } from "../helper/projectConfig";

const REGISTER_ROUTE: Record<Framework, string> = {
  express: `router.use("/products", productRoutes);`,
  fastify: `await app.register(productRoutes, { prefix: "/products" }); // inside the \`routes\` plugin`,
  koa: `router.use("/products", productRoutes.routes(), productRoutes.allowedMethods());`,
  hono: `router.route("/products", productRoutes);`,
};

const PROTECT_ROUTE: Record<Framework, string> = {
  express: `router.post("/", roleAuth(["ADMIN"]), validate(V.createProduct), handle(C.createProduct));`,
  fastify: `app.post("/", { preHandler: [roleAuth(["ADMIN"]), validate(V.createProduct)] }, handle(C.createProduct));`,
  koa: `router.post("/", roleAuth(["ADMIN"]), validate(V.createProduct), handle(C.createProduct));`,
  hono: `router.post("/", roleAuth(["ADMIN"]), validate(V.createProduct), handle(C.createProduct));`,
};

/** AGENTS.md written into every new project so coding agents know its layout and how to extend it. */
export const agentsTemplate = ({ framework = "fastify", orm, database }: ProjectConfig) => {
  const ormStep =
    orm === "typeorm"
      ? "\n3. Add the new entity to every `entities: [...]` list in `app/common/services/data-source.ts`. This is not automatic."
      : orm === "prisma"
      ? "\n3. Run `npx prisma db push` to apply the new model to the database."
      : "";

  return `# AGENTS.md

TypeScript REST API scaffolded by backend-smith (\`bs\`).

- Framework: ${framework}
- ORM: ${orm} (${database})
- Project settings: \`.backend-smith.json\` (read by every \`bs\` command, do not delete)

## Commands

Run all commands from the project root.

- Start (dev, needs \`.env.local\`): \`pnpm start\`
- Type-check: \`npx tsc --noEmit\`
- Build: \`pnpm run build\`
- Local services (database, Redis): \`docker-compose up -d\`

API base path: \`/api\`. Swagger UI: \`/api-docs\`.

## Layout

- \`index.ts\`: server entry point and global middleware
- \`app/routes.ts\`: mounts each module's routes
- \`app/common/http/\`: \`handle\`, \`validate\`, \`roleAuth\` adapters for ${framework}
- \`app/common/errors/\`: \`NotFoundError\`, \`BadRequestError\`, and other typed errors
- \`app/<module>/\`: \`<module>.{dto,${orm === "typeorm" ? "entity," : orm === "mongoose" ? "schema," : ""}validation,service,controller,route}.ts\`

Import across modules with \`@<module>/...\` aliases, for example \`@common/errors\`.

## Add a module

Use the CLI instead of writing the files by hand. Always quote each field.

\`\`\`bash
bs create:module product "*name:String" "price:Number" "status:DRAFT|LIVE" "category:ref(Category)"
\`\`\`

Field syntax: \`name:Type\` (\`String\`, \`Number\`, \`Boolean\`, \`Date\`), \`*\` prefix = required,
\`A|B\` = enum, \`[String]\` = array, \`{a:String b:Number}\` = nested object, \`ref(Model)\` = foreign key.
Create referenced modules first. Existing files are never overwritten.

Then finish these steps by hand:

1. Import the router in \`app/routes.ts\`: \`import productRoutes from "@product/product.route";\`
2. Mount it: \`${REGISTER_ROUTE[framework]}\`${ormStep}

## Conventions

- Controllers are framework independent: \`async (req: HttpRequest) => responseBody\`. Return the body; do not write to a response object.
- Wrap success bodies with \`createResponse\` or \`createPaginatedResponse\`. Throw errors from \`@common/errors\`.
- Routes connect them: \`validate(...)\` runs express-validator chains, \`handle(...)\` runs a controller.
- Generated routes have no authentication. To protect one, import \`roleAuth\` from \`@common/http\`:
  \`${PROTECT_ROUTE[framework]}\`
- Generated PATCH validation expects every string, number and boolean field. Add \`.optional()\` in \`<module>.validation.ts\` for partial updates.
`;
};
