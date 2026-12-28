import fs from "fs";
import path from "path";

export type Orm = "mongoose" | "typeorm" | "prisma";
export type DatabaseEngine = "mongodb" | "postgres" | "mysql" | "sqlite" | "mssql";

export type Framework = "express" | "fastify" | "koa" | "hono";

export type ProjectConfig = {
  /** Missing in projects created before framework selection; those use the legacy Express layout. */
  framework?: Framework;
  /** Missing in projects created before Zod; those keep express-validator. */
  validator?: "zod";
  orm: Orm;
  database: DatabaseEngine;
};

const CONFIG_FILE = ".backend-smith.json";

export const writeProjectConfig = (destination: string, config: ProjectConfig) => {
  fs.writeFileSync(
    path.join(destination, CONFIG_FILE),
    JSON.stringify(config, null, 2) + "\n"
  );
};

export const readProjectConfig = (): ProjectConfig | null => {
  const configPath = path.join(process.cwd(), CONFIG_FILE);
  if (!fs.existsSync(configPath)) return null;
  return JSON.parse(fs.readFileSync(configPath, "utf-8"));
};
