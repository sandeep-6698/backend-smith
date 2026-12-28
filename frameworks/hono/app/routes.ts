import { Hono } from "hono";
import userRoutes from "@user/user.route";

// routes
const router = new Hono();

router.route("/users", userRoutes);

export default router;
