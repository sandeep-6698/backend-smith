import { parseFieldsHelper, type Field } from "../helper/parseFieldsHelper";
import { toPascalCase } from "../helper/toPascalCase";

// accepts "2026-01-31" or a full ISO 8601 timestamp and hands the database a Date
const DATE = `z.union([z.iso.date(), z.iso.datetime({ offset: true, local: true })]).transform((value) => new Date(value))`;

const scalar = (type: string, required: boolean): string => {
  if (type === "Number") return "z.number()";
  if (type === "Boolean") return "z.boolean()";
  if (type === "Date") return DATE;
  return required ? "z.string().min(1)" : "z.string()";
};

const enumSchema = (values: string[]) => `z.enum([${values.map((value) => `"${value}"`).join(", ")}])`;

const baseSchema = (field: Field, required: boolean, partial: boolean): string => {
  if (field.ref) return "z.string().min(1)";
  if (Array.isArray(field.type)) {
    const item = field.type[0];
    if (typeof item !== "string") return `z.array(${objectSchema(item, partial)})`;
    return `z.array(${field.enum ? enumSchema(field.enum) : scalar(item, true)})`;
  }
  if (typeof field.type === "object") return objectSchema(field.type, partial);
  return field.enum ? enumSchema(field.enum) : scalar(field.type, required);
};

/** `partial` makes every field optional, for PATCH. Unknown keys are dropped by z.object. */
const objectSchema = (fields: Record<string, Field>, partial: boolean): string => {
  const properties = Object.entries(fields).map(([key, field]) => {
    const required = field.required && !partial;
    const schema = baseSchema(field, required, partial);
    return `${field.ref ? `${key}Id` : key}: ${schema}${required ? "" : ".optional()"},`;
  });
  return `z.object({\n${properties.join("\n")}\n})`;
};

export const zodValidationTemplate = (module: string, fields: string[]) => {
  const parsedFields = parseFieldsHelper(fields);
  const name = toPascalCase(module);

  return `
import { z } from "zod";

export const create${name} = ${objectSchema(parsedFields, false)};

export const update${name} = create${name};

export const edit${name} = ${objectSchema(parsedFields, true)};

export type Create${name}Input = z.infer<typeof create${name}>;
export type Edit${name}Input = z.infer<typeof edit${name}>;
`;
};
