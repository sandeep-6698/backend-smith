import { Router } from "express";
import userRoutes from "@user/user.route";

// routes
const router = Router();

router.use("/users", userRoutes);

export default router;
