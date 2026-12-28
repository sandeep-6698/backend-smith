import { bodyParser } from "@koa/bodyparser";
import cors from "@koa/cors";
import Router from "@koa/router";
import http from "http";
import Koa from "koa";
import compress from "koa-compress";
import helmet from "koa-helmet";
import { koaSwagger } from "koa2-swagger-ui";

import { loadConfig } from "@common/helper/config.hepler";
loadConfig();

import { swaggerSpec } from "@common/config/swagger.config";
import { errorHandler } from "@common/http";
import { initDB } from "@common/services/database.service";
import { initSocket } from "@common/services/socket.service";
import logger from "@common/services/logger.service";
import { initEmailWorker } from "@common/services/queue/email.worker";
import routes from "./app/routes";

const port = Number(process.env.PORT) || 5000;

const app = new Koa();

app.use(async (ctx, next) => {
  const start = Date.now();
  await next();
  logger.info(`${ctx.method} ${ctx.url} ${ctx.status} ${Date.now() - start}ms`);
});
app.use(errorHandler);

// Swagger UI loads its assets from a CDN, which the default content security policy blocks.
const secureHeaders = helmet();
const docsHeaders = helmet({ contentSecurityPolicy: false });
app.use(async (ctx, next) => {
  await (ctx.path.startsWith("/api-docs") ? docsHeaders : secureHeaders)(ctx, next);
});

app.use(compress());
app.use(cors());
app.use(bodyParser());

const initApp = async (): Promise<void> => {
  await initDB();

  // start background job workers
  initEmailWorker();

  app.use(
    koaSwagger({
      routePrefix: "/api-docs",
      swaggerOptions: { spec: swaggerSpec as Record<string, unknown> },
    })
  );

  const router = new Router();
  router.get("/", (ctx) => {
    ctx.body = { status: "ok" };
  });
  // set base path to /api
  router.use("/api", routes.routes(), routes.allowedMethods());
  app.use(router.routes());
  app.use(router.allowedMethods());

  const server = http.createServer(app.callback());
  initSocket(server);
  server.listen(port, () => {
    logger.info(`Server is running on port ${port}`);
  });
};

void initApp();
