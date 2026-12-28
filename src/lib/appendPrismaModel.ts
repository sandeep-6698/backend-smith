import fs from "fs";
import path from "path";
import { parseFieldsHelper } from "../helper/parseFieldsHelper";
import { runCommandHelper } from "../helper/runCommandHelper";
import { toPascalCase } from "../helper/toPascalCase";
import { prismaModelTemplate, relationName } from "../templates/prismaModelTemplate";
import logger from "./logger";

const addInverseRelation = (
  schema: string,
  refModelName: string,
  currentModelName: string,
  relation?: string
): string => {
  const base = `${currentModelName.charAt(0).toLowerCase()}${currentModelName.slice(1)}s`;
  const inverseFieldName = relation ? `${base}_${relation.split("_")[1]}` : base;
  const modelRegex = new RegExp(`(model\\s+${refModelName}\\s*{[^}]*)(})`);

  return schema.replace(modelRegex, (_match, body, closingBrace) => {
    if (new RegExp(`\\s${inverseFieldName}\\s`).test(body)) return `${body}${closingBrace}`;
    const attribute = relation ? ` @relation("${relation}")` : "";
    return `${body}  ${inverseFieldName} ${currentModelName}[]${attribute}\n${closingBrace}`;
  });
};

export const appendPrismaModel = async (module: string, fields: string[]) => {
  const schemaPath = path.join(process.cwd(), "prisma", "schema.prisma");
  if (!fs.existsSync(schemaPath)) {
    logger.warn("prisma/schema.prisma not found, skipping model generation.");
    return;
  }

  const name = toPascalCase(module);
  let schema = fs.readFileSync(schemaPath, "utf-8");
  if (new RegExp(`model\\s+${name}\\s*{`).test(schema)) {
    logger.warn(`Model ${name} already exists in schema.prisma, skipping.`);
    return;
  }

  const parsed = parseFieldsHelper(fields);
  for (const [key, field] of Object.entries(parsed)) {
    if (!field.ref) continue;
    const refName = toPascalCase(field.ref);
    if (new RegExp(`model\\s+${refName}\\s*{`).test(schema)) {
      const relation = relationName(name, key, refName, Object.values(parsed));
      schema = addInverseRelation(schema, refName, name, relation);
    } else {
      logger.warn(
        `Referenced model "${refName}" not found in prisma/schema.prisma — add it, including a "${module}s ${name}[]" relation field, before running \`prisma generate\`.`
      );
    }
  }

  fs.writeFileSync(schemaPath, `${schema.trimEnd()}\n${prismaModelTemplate(module, fields)}`);
  logger.info(`Added model ${name} to schema.prisma`);

  try {
    await runCommandHelper(`npx prisma generate`);
  } catch (error) {
    logger.warn("Failed to run `prisma generate`, run it manually to refresh @prisma/client types.");
  }
};
