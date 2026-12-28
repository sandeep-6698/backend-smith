import compress from "@fastify/compress";
import cors from "@fastify/cors";
import formbody from "@fastify/formbody";
import helmet from "@fastify/helmet";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import Fastify from "fastify";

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

const app = Fastify();

const initApp = async (): Promise<void> => {
  await initDB();

  // start background job workers
  initEmailWorker();

  // error handler, registered first so every plugin below inherits it
  app.setErrorHandler(errorHandler);

  await app.register(helmet);
  await app.register(compress);
  await app.register(cors, { methods: ["GET", "HEAD", "PUT", "PATCH", "POST", "DELETE"] });
  await app.register(formbody);

  app.addHook("onResponse", async (request, reply) => {
    logger.info(
      `${request.method} ${request.url} ${reply.statusCode} ${reply.elapsedTime.toFixed(1)}ms`
    );
  });

  await app.register(swagger, {
    mode: "static",
    specification: { document: swaggerSpec as any },
  });
  await app.register(swaggerUi, { routePrefix: "/api-docs" });

  // set base path to /api
  await app.register(routes, { prefix: "/api" });

  app.get("/", async () => ({ status: "ok" }));

  await app.ready();
  initSocket(app.server);
  await app.listen({ port, host: "0.0.0.0" });
  logger.info(`Server is running on port ${port}`);
};

void initApp();
