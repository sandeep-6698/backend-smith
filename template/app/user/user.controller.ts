import axios from "axios";
import createHttpError from "http-errors";
import verifyAppleToken from "verify-apple-id-token";
import { NotFoundError } from "@common/errors";
import { type HttpRequest } from "@common/http/types";
import { createPaginatedResponse, createResponse } from "@common/helper/response.hepler";
import { renderTemplate, sendEmail } from "@common/services/email/email.service";
import {
  authenticateUser,
  createUserTokens,
  decodeToken,
  isValidPassword,
  verifyToken,
} from "@common/services/auth.service";
import { ProviderType } from "./user.dto";
import * as userService from "./user.service";
import { hashPassword } from "./user.service";

export const createUser = async (req: HttpRequest) => {
  const result = await userService.createUser(req.body);
  return createResponse(result, "User created successfully");
};

export const inviteUser = async (req: HttpRequest) => {
  const result = await userService.createUser({
    ...req.body,
    role: "USER",
    active: false,
  });
  const { email } = req.body;
  const { refreshToken } = createUserTokens(result);
  await userService.editUser(result._id, { refreshToken });
  const url = `${process.env.FE_BASE_URL}/reset-password?code=${refreshToken}&type=invite`;
  const html = await renderTemplate("invite", { url, appName: "App" });
  sendEmail({
    to: email,
    subject: "Welcome to App",
    html,
  });
  return createResponse(result, "User invited successfully");
};

export const verifyInvitation = async (req: HttpRequest) => {
    const { token, password } = req.body;
    const { email, expired } = decodeToken(token);
    const user = await userService.getUserByEmail(email, {
      refreshToken: true,
      active: true,
    });

    if (!user || expired || token !== user.refreshToken) {
      throw createHttpError(400, { message: "Invitation is expired" });
    }

    if (user?.active) {
      throw createHttpError(400, {
        message: "Invitation is accepted, Please login",
      });
    }

    if (user?.blocked) {
      throw createHttpError(400, { message: "User is blocked" });
    }
    const tokens = await createUserTokens(user);
    await userService.editUser(user._id, {
      password: await hashPassword(password),
      active: true,
      refreshToken: tokens.refreshToken,
    });
    return createResponse(tokens, "User verified successfully");
};

export const resetPassword = async (req: HttpRequest) => {
    const { token, password } = req.body;
    const { email, expired } = decodeToken(token);
    console.log({ email, expired });
    const user = await userService.getUserByEmail(email, {
      refreshToken: true,
      active: true,
    });

    if (!user || expired || token !== user.refreshToken) {
      throw createHttpError(400, { message: "Invitation is expired" });
    }

    if (!user?.active) {
      throw createHttpError(400, {
        message: "User is not active",
      });
    }

    if (user?.blocked) {
      throw createHttpError(400, { message: "User is blocked" });
    }
    await userService.editUser(user._id, {
      password: await hashPassword(password),
      refreshToken: "",
    });
    return createResponse(null, "Password updated successfully");
};

export const changePassword = async (req: HttpRequest) => {
    const { currentPassword, password } = req.body;
    const user = await userService.getUserById(req.user?._id!, {
      refreshToken: true,
      active: true,
      password: true,
      provider: true,
    });

    if (!user) {
      throw createHttpError(400, { message: "Invalid user" });
    }

    if (user.provider === ProviderType.MANUAL) {
      const validPassword = await isValidPassword(
        currentPassword,
        user.password!
      );
      if (!validPassword) {
        throw createHttpError(400, {
          message: "Current password doesn't matched",
        });
      }
    }

    await userService.editUser(user._id, {
      password: await hashPassword(password),
      provider: ProviderType.MANUAL,
    });
    return createResponse(null, "Password changed successfully");
};

export const requestResetPassword = async (req: HttpRequest) => {
    const { email } = req.body;

    const user = await userService.getUserByEmail(email, {
      active: true,
      blocked: true,
      email: true,
    });

    if (!user?.active) {
      throw createHttpError(400, {
        message: "User is not active",
      });
    }

    if (user?.blocked) {
      throw createHttpError(400, { message: "User is blocked" });
    }

    const tokens = createUserTokens(user);

    await userService.editUser(user._id, {
      refreshToken: tokens.refreshToken,
    });

    const url = `${process.env.FE_BASE_URL}/reset-password?code=${tokens.refreshToken}&type=reset-password`;
    const html = await renderTemplate("reset-password", { url });

    sendEmail({
      to: email,
      subject: "Reset password",
      html,
    });
    return createResponse(null, "Reset password link sent to your email.");
};

export const updateUser = async (req: HttpRequest) => {
  const result = await userService.updateUser(req.params.id, req.body);
  return createResponse(result, "User updated successfully");
};

export const editUser = async (req: HttpRequest) => {
  const result = await userService.editUser(req.params.id, req.body);
  return createResponse(result, "User updated successfully");
};

export const deleteUser = async (req: HttpRequest) => {
  const result = await userService.deleteUser(req.params.id);
  return createResponse(result, "User deleted successfully");
};

export const getUserById = async (req: HttpRequest) => {
  const result = await userService.getUserById(req.params.id);
  if (!result) {
    throw new NotFoundError("User not found");
  }
  return createResponse(result);
};

export const getAllUser = async (req: HttpRequest) => {
  const page = req.query.page ? parseInt(req.query.page as string) : 1;
  const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
  const skip = (page - 1) * limit;
  const [result, total] = await Promise.all([
    userService.getAllUser({}, { skip, limit }),
    userService.countUser(),
  ]);
  return createPaginatedResponse(result, total, page, limit);
};

export const login = async (req: HttpRequest) => {
  const user = await authenticateUser(req.body.email, req.body.password);
  const tokens = createUserTokens(user);
  await userService.editUser(user._id, {
    refreshToken: tokens.refreshToken,
  });
  return createResponse(tokens);
};

export const getUserInfo = async (req: HttpRequest) => {
  const user = await userService.getUserById(req.user?._id!);
  return createResponse(user);
};

export const logout = async (req: HttpRequest) => {
  const user = req.user!;
  await userService.editUser(user._id, { refreshToken: "" });
  return createResponse({ message: "User logout successfully!" });
};

export const refreshToken = async (req: HttpRequest) => {
    const { refreshToken } = req.body;
    const { email } = verifyToken(refreshToken);
    const user = await userService.getUserByEmail(email, {
      refreshToken: true,
      active: true,
      blocked: true,
      email: true,
      role: true,
    });
    if (!user || refreshToken !== user.refreshToken) {
      throw createHttpError({ message: "Invalid session" });
    }
    if (!user?.active) {
      throw createHttpError({ message: "User is not active" });
    }
    if (user?.blocked) {
      throw createHttpError({ message: "User is blocked" });
    }
    delete user.refreshToken;
    const tokens = createUserTokens(user);
    await userService.editUser(user._id, {
      refreshToken: tokens.refreshToken,
    });
    return createResponse(tokens);
};

export const appleLogin = async (req: HttpRequest) => {
  if (!process.env.APPLE_BUNDLE_ID) {
    throw createHttpError({ message: "Apple bundle id not configured!" });
  }

  const jwtClaims = await verifyAppleToken({
    idToken: req.body.id_token,
    clientId: process.env.APPLE_BUNDLE_ID || "",
  });

  const existUser = await userService.getUserByEmail(jwtClaims.email);
  const user =
    existUser ??
    (await userService.createUser({
      email: jwtClaims.email,
      provider: ProviderType.APPLE,
      name: "",
      active: true,
      role: "USER",
    }));
  const tokens = createUserTokens(user);
  await userService.editUser(user._id, { refreshToken: tokens.refreshToken });
  return createResponse(tokens);
};

export const fbLogin = async (req: HttpRequest) => {
  const urlSearchParams = new URLSearchParams({
    fields: "id,name,email,picture",
    access_token: req.body.access_token,
  });
  const { data } = await axios.get<{
    id: string;
    name: string;
    email: string;
    picture: {
      data: {
        url: string;
      };
    };
  }>(`https://graph.facebook.com/v15.0/me?${urlSearchParams.toString()}`);

  const existUser = await userService.getUserByEmail(data.email);
  const user =
    existUser ??
    (await userService.createUser({
      email: data.email,
      provider: ProviderType.FACEBOOK,
      facebookId: data.id,
      image: data.picture.data.url,
      name: data?.name,
      role: "USER",
    }));
  const tokens = createUserTokens(user);
  await userService.editUser(user._id, { refreshToken: tokens.refreshToken });
  return createResponse(tokens);
};

export const googleLogin = async (req: HttpRequest) => {
  const { data } = await axios.get<{
    email: string;
    name: string;
    picture: string;
  }>("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: "Bearer " + req.body.access_token },
  });

  const { email, name = " ", picture } = data;

  const existUser = await userService.getUserByEmail(data.email);
  const user =
    existUser ??
    (await userService.createUser({
      email,
      name,
      provider: ProviderType.GOOGLE,
      image: picture,
      role: "USER",
    }));

  const tokens = createUserTokens(user);
  await userService.editUser(user._id, { refreshToken: tokens.refreshToken });
  return createResponse(tokens);
};

export const linkedInLogin = async (req: HttpRequest) => {
    const { access_token } = req.body;

    const urlSearchParams = new URLSearchParams({
      oauth2_access_token: access_token,
    });

    const { data: userData } = await axios.get<{
      sub: string;
      given_name: string;
      family_name: string;
      email: string;
      picture: string;
      name: string;
    }>(`https://api.linkedin.com/v2/userinfo?${urlSearchParams.toString()}`);

    const existUser = await userService.getUserByEmail(userData.email);
    const user =
      existUser ??
      (await userService.createUser({
        email: userData.email,
        name: userData?.name,
        linkedinId: userData.sub,
        image: userData.picture,
        provider: ProviderType.LINKEDIN,
        role: "USER",
      }));
    const tokens = createUserTokens(user);
    await userService.editUser(user._id, { refreshToken: tokens.refreshToken });
    return createResponse(tokens);
};
