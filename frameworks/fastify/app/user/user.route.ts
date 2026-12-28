import { type FastifyPluginAsync } from "fastify";
import { handle, roleAuth, validate } from "@common/http";
import * as userController from "./user.controller";
import * as userValidator from "./user.validation";

const userRoutes: FastifyPluginAsync = async (app) => {
  app.get("/", handle(userController.getAllUser));
  app.get("/me", { preHandler: [roleAuth(["USER"])] }, handle(userController.getUserInfo));
  app.get("/:id", handle(userController.getUserById));
  app.delete("/:id", handle(userController.deleteUser));
  app.post("/", { preHandler: [validate(userValidator.createUser)] }, handle(userController.createUser));
  app.put("/:id", { preHandler: [validate(userValidator.updateUser)] }, handle(userController.updateUser));
  app.patch("/:id", { preHandler: [validate(userValidator.editUser)] }, handle(userController.editUser));
  app.post("/register", { preHandler: [validate(userValidator.createUser)] }, handle(userController.createUser));
  app.post("/invite", { preHandler: [validate(userValidator.verifyEmail)] }, handle(userController.inviteUser));
  app.post("/verify-invitation", { preHandler: [validate(userValidator.verifyInvitation)] }, handle(userController.verifyInvitation));
  app.post("/reset-password", { preHandler: [validate(userValidator.verifyInvitation)] }, handle(userController.resetPassword));
  app.post("/forgot-password", { preHandler: [validate(userValidator.forgotPassword)] }, handle(userController.requestResetPassword));
  app.post("/change-password", { preHandler: [roleAuth(["USER"]), validate(userValidator.changePassword)] }, handle(userController.changePassword));
  app.post("/login", { preHandler: [validate(userValidator.login)] }, handle(userController.login));
  app.post("/refresh-token", { preHandler: [validate(userValidator.refreshToken)] }, handle(userController.refreshToken));
  app.post("/logout", { preHandler: [roleAuth(["USER"])] }, handle(userController.logout));
  app.post("/social/google", { preHandler: [validate(userValidator.socialLogin("access_token"))] }, handle(userController.googleLogin));
  app.post("/social/facebook", { preHandler: [validate(userValidator.socialLogin("access_token"))] }, handle(userController.fbLogin));
  app.post("/social/linkedin", { preHandler: [validate(userValidator.socialLogin("access_token"))] }, handle(userController.linkedInLogin));
  app.post("/social/apple", { preHandler: [validate(userValidator.socialLogin("id_token"))] }, handle(userController.appleLogin));
};

export default userRoutes;
