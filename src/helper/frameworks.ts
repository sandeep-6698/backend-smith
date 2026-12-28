import path from "path";
import { type Framework } from "./projectConfig";

type Dependencies = {
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
};

export const FRAMEWORK_CHOICES: { title: string; value: Framework }[] = [
  { title: "Fastify", value: "fastify" },
  { title: "Express", value: "express" },
  { title: "Koa", value: "koa" },
  { title: "Hono", value: "hono" },
];

export const FRAMEWORK_DEPS: Record<Framework, Dependencies> = {
  express: {
    dependencies: {
      compression: "^1.7.4",
      cors: "^2.8.5",
      express: "^4.18.2",
      helmet: "^7.1.0",
      morgan: "^1.10.0",
      "swagger-ui-express": "^5.0.1",
    },
    devDependencies: {
      "@types/compression": "^1.7.5",
      "@types/cors": "^2.8.19",
      "@types/express": "^4.17.17",
      "@types/morgan": "^1.9.4",
      "@types/swagger-ui-express": "^4.1.6",
    },
  },
  fastify: {
    dependencies: {
      "@fastify/compress": "^9.0.0",
      "@fastify/cors": "^11.0.0",
      "@fastify/formbody": "^9.0.0",
      "@fastify/helmet": "^13.0.0",
      "@fastify/swagger": "^9.0.0",
      "@fastify/swagger-ui": "^6.0.0",
      fastify: "^5.0.0",
    },
    devDependencies: {},
  },
  koa: {
    dependencies: {
      "@koa/bodyparser": "^6.0.0",
      "@koa/cors": "^5.0.0",
      "@koa/router": "^15.0.0",
      koa: "^3.0.0",
      "koa-compress": "^5.1.0",
      "koa-helmet": "^8.0.0",
      "koa2-swagger-ui": "^5.11.0",
    },
    devDependencies: {
      "@types/koa": "^3.0.0",
      "@types/koa-compress": "^4.0.6",
      "@types/koa__cors": "^5.0.0",
    },
  },
  hono: {
    dependencies: {
      "@hono/node-server": "^1.19.0",
      "@hono/swagger-ui": "^0.6.0",
      hono: "^4.6.0",
    },
    devDependencies: {},
  },
};

export const getFrameworkPath = (framework: Framework) =>
  path.join(__dirname, "..", "..", "frameworks", framework);
