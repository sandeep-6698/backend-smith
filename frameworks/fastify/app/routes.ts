import { type FastifyPluginAsync } from "fastify";
import userRoutes from "@user/user.route";

// routes
const routes: FastifyPluginAsync = async (app) => {
  await app.register(userRoutes, { prefix: "/users" });
};

export default routes;
