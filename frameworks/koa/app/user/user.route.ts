import Router from "@koa/router";
import { handle, roleAuth, validate } from "@common/http";
import * as userController from "./user.controller";
import * as userValidator from "./user.validation";

const router = new Router();

router.get("/", handle(userController.getAllUser));
router.get("/me", roleAuth(["USER"]), handle(userController.getUserInfo));
router.get("/:id", handle(userController.getUserById));
router.delete("/:id", handle(userController.deleteUser));
router.post("/", validate(userValidator.createUser), handle(userController.createUser));
router.put("/:id", validate(userValidator.updateUser), handle(userController.updateUser));
router.patch("/:id", validate(userValidator.editUser), handle(userController.editUser));
router.post("/register", validate(userValidator.createUser), handle(userController.createUser));
router.post("/invite", validate(userValidator.verifyEmail), handle(userController.inviteUser));
router.post("/verify-invitation", validate(userValidator.verifyInvitation), handle(userController.verifyInvitation));
router.post("/reset-password", validate(userValidator.verifyInvitation), handle(userController.resetPassword));
router.post("/forgot-password", validate(userValidator.forgotPassword), handle(userController.requestResetPassword));
router.post("/change-password", roleAuth(["USER"]), validate(userValidator.changePassword), handle(userController.changePassword));
router.post("/login", validate(userValidator.login), handle(userController.login));
router.post("/refresh-token", validate(userValidator.refreshToken), handle(userController.refreshToken));
router.post("/logout", roleAuth(["USER"]), handle(userController.logout));
router.post("/social/google", validate(userValidator.socialLogin("access_token")), handle(userController.googleLogin));
router.post("/social/facebook", validate(userValidator.socialLogin("access_token")), handle(userController.fbLogin));
router.post("/social/linkedin", validate(userValidator.socialLogin("access_token")), handle(userController.linkedInLogin));
router.post("/social/apple", validate(userValidator.socialLogin("id_token")), handle(userController.appleLogin));

export default router;
