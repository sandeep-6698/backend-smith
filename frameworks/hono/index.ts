import { serve } from "@hono/node-server";
import { swaggerUI } from "@hono/swagger-ui";
import { Hono } from "hono";
import { compress } from "hono/compress";
import { cors } from "hono/cors";
import { logger as requestLogger } from "hono/logger";
import { secureHeaders } from "hono/secure-headers";
import { type Server } from "http";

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

const app = new Hono({ strict: false });

app.use(requestLogger((message) => logger.info(message)));
app.use(secureHeaders());
app.use(compress());
app.use(cors());

const initApp = async (): Promise<void> => {
  await initDB();

  // start background job workers
  initEmailWorker();

  // set base path to /api
  app.route("/api", routes);

  app.get("/api-docs", swaggerUI({ url: "/api-docs.json" }));
  app.get("/api-docs.json", (c) => c.json(swaggerSpec as object));

  app.get("/", (c) => c.json({ status: "ok" }));

  // error handler
  app.onError(errorHandler);

  const server = serve({ fetch: app.fetch, port }, () => {
    logger.info(`Server is running on port ${port}`);
  }) as Server;
  initSocket(server);
};

void initApp();
