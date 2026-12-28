import axios from "axios";
import createHttpError from "http-errors";
import verifyAppleToken from "verify-apple-id-token";
import { ForbiddenError, NotFoundError } from "@common/errors";
import { type HttpRequest } from "@common/http/types";
import { createPaginatedResponse, createResponse } from "@common/helper/response.hepler";
import { renderTemplate, sendEmail } from "@common/services/email/email.service";
import {
  authenticateUser,
  createActionToken,
  createUserTokens,
  isValidPassword,
  verifyToken,
} from "@common/services/auth.service";
import { ProviderType } from "./user.dto";
import * as userService from "./user.service";
import { hashPassword } from "./user.service";

export const createUser = async (req: HttpRequest) => {
  const { name, email, password } = req.body;
  const result = await userService.createUser({
    name,
    email,
    password,
    role: "USER",
    provider: ProviderType.MANUAL,
  });
  return createResponse(result, "User created successfully");
};

export const inviteUser = async (req: HttpRequest) => {
  const { email } = req.body;
  const result = await userService.createUser({
    name: "",
    email,
    role: "USER",
    provider: ProviderType.MANUAL,
    active: false,
  });
  const token = createActionToken(result, "invite");
  await userService.editUser(result._id, { refreshToken: token });
  const url = `${process.env.FE_BASE_URL}/reset-password?code=${token}&type=invite`;
  const html = await renderTemplate("invite", { url, appName: "App" });
  sendEmail({
    to: email,
    subject: "Welcome to App",
    html,
  });
  return createResponse(result, "User invited successfully");
};

const findUserByActionToken = async (token: string, tokenUse: "invite" | "reset") => {
  const { email } = verifyToken(token, tokenUse);
  const user = await userService.getUserByEmail(email, {
    refreshToken: true,
    active: true,
    blocked: true,
    email: true,
    name: true,
    role: true,
  });
  if (!user || token !== user.refreshToken) {
    throw createHttpError(400, { message: "This link is no longer valid" });
  }
  if (user.blocked) {
    throw createHttpError(400, { message: "User is blocked" });
  }
  return user;
};

export const verifyInvitation = async (req: HttpRequest) => {
  const { token, password } = req.body;
  const user = await findUserByActionToken(token, "invite");
  if (user.active) {
    throw createHttpError(400, { message: "Invitation is accepted, Please login" });
  }
  const tokens = createUserTokens(user);
  await userService.editUser(user._id, {
    password: await hashPassword(password),
    active: true,
    refreshToken: tokens.refreshToken,
  });
  return createResponse(tokens, "User verified successfully");
};

export const resetPassword = async (req: HttpRequest) => {
  const { token, password } = req.body;
  const user = await findUserByActionToken(token, "reset");
  if (!user.active) {
    throw createHttpError(400, { message: "User is not active" });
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
      if (!currentPassword) {
        throw createHttpError(400, { message: "Current password is required." });
      }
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
      name: true,
      role: true,
    });

    if (!user?.active) {
      throw createHttpError(400, {
        message: "User is not active",
      });
    }

    if (user?.blocked) {
      throw createHttpError(400, { message: "User is blocked" });
    }

    const token = createActionToken(user, "reset");

    await userService.editUser(user._id, {
      refreshToken: token,
    });

    const url = `${process.env.FE_BASE_URL}/reset-password?code=${token}&type=reset-password`;
    const html = await renderTemplate("reset-password", { url });

    sendEmail({
      to: email,
      subject: "Reset password",
      html,
    });
    return createResponse(null, "Reset password link sent to your email.");
};

const ADMIN_ONLY_FIELDS = ["email", "role", "active", "blocked", "blockReason"];

const assertSelfOrAdmin = (req: HttpRequest) => {
  if (req.user?.role !== "ADMIN" && String(req.user?._id) !== req.params.id) {
    throw new ForbiddenError("You can only access your own account");
  }
};

const assertCanChange = (req: HttpRequest) => {
  assertSelfOrAdmin(req);
  if (req.user?.role === "ADMIN") return;
  const blocked = ADMIN_ONLY_FIELDS.filter((field) => req.body[field] !== undefined);
  if (blocked.length) {
    throw new ForbiddenError(`Only an admin can change: ${blocked.join(", ")}`);
  }
};

export const updateUser = async (req: HttpRequest) => {
  assertCanChange(req);
  const result = await userService.updateUser(req.params.id, req.body);
  return createResponse(result, "User updated successfully");
};

export const editUser = async (req: HttpRequest) => {
  assertCanChange(req);
  const result = await userService.editUser(req.params.id, req.body);
  return createResponse(result, "User updated successfully");
};

export const deleteUser = async (req: HttpRequest) => {
  assertSelfOrAdmin(req);
  const result = await userService.deleteUser(req.params.id);
  return createResponse(result, "User deleted successfully");
};

export const getUserById = async (req: HttpRequest) => {
  assertSelfOrAdmin(req);
  const result = await userService.getUserById(req.params.id);
  if (!result) {
    throw new NotFoundError("User not found");
  }
  return createResponse(result);
};

export const getAllUser = async (req: HttpRequest) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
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
    const { email } = verifyToken(refreshToken, "refresh");
    const user = await userService.getUserByEmail(email, {
      refreshToken: true,
      active: true,
      blocked: true,
      email: true,
      name: true,
      role: true,
    });
    if (!user || refreshToken !== user.refreshToken) {
      throw createHttpError(401, { message: "Invalid session" });
    }
    if (!user?.active) {
      throw createHttpError(401, { message: "User is not active" });
    }
    if (user?.blocked) {
      throw createHttpError(401, { message: "User is blocked" });
    }
      const tokens = createUserTokens(user);
    await userService.editUser(user._id, {
      refreshToken: tokens.refreshToken,
    });
    return createResponse(tokens);
};

type NewSocialUser = Parameters<typeof userService.createUser>[0];

const requireEnv = (name: string) => {
  const value = process.env[name];
  if (!value) {
    throw createHttpError(400, { message: `${name} is not configured` });
  }
  return value;
};

/** Signs in the account owning this email, creating it on first use. */
const socialSignIn = async (email: string | undefined, newUser: Omit<NewSocialUser, "email">) => {
  if (!email) {
    throw createHttpError(400, { message: "The provider did not return an email address" });
  }
  const existing = await userService.getUserByEmail(email);
  if (existing?.blocked) {
    throw createHttpError(401, { message: "User is blocked, Contact to admin" });
  }
  if (existing && !existing.active) {
    throw createHttpError(401, { message: "User is inactive" });
  }
  const user = existing ?? (await userService.createUser({ ...newUser, email } as NewSocialUser));
  const tokens = createUserTokens(user);
  await userService.editUser(user._id, { refreshToken: tokens.refreshToken });
  return createResponse(tokens);
};

export const appleLogin = async (req: HttpRequest) => {
  const jwtClaims = await verifyAppleToken({
    idToken: req.body.id_token,
    clientId: requireEnv("APPLE_BUNDLE_ID"),
  });

  return await socialSignIn(jwtClaims.email, {
    provider: ProviderType.APPLE,
    name: "",
    active: true,
    role: "USER",
  });
};

export const fbLogin = async (req: HttpRequest) => {
  const appId = requireEnv("FACEBOOK_APP_ID");
  const query = new URLSearchParams({ access_token: req.body.access_token });
  // the token must have been issued to this app, not to someone else's
  const { data: app } = await axios.get<{ id: string }>(
    `https://graph.facebook.com/app?${query.toString()}`
  );
  if (app.id !== appId) {
    throw createHttpError(401, { message: "Invalid token" });
  }

  query.set("fields", "id,name,email,picture");
  const { data } = await axios.get<{
    id: string;
    name: string;
    email?: string;
    picture: { data: { url: string } };
  }>(`https://graph.facebook.com/v15.0/me?${query.toString()}`);

  return await socialSignIn(data.email, {
    provider: ProviderType.FACEBOOK,
    facebookId: data.id,
    image: data.picture.data.url,
    name: data.name,
    role: "USER",
  });
};

export const googleLogin = async (req: HttpRequest) => {
  const clientId = requireEnv("GOOGLE_CLIENT_ID");
  const query = new URLSearchParams({ access_token: req.body.access_token });
  const { data: tokenInfo } = await axios.get<{ aud: string }>(
    `https://oauth2.googleapis.com/tokeninfo?${query.toString()}`
  );
  if (tokenInfo.aud !== clientId) {
    throw createHttpError(401, { message: "Invalid token" });
  }

  const { data } = await axios.get<{
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture: string;
  }>("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: "Bearer " + req.body.access_token },
  });

  return await socialSignIn(data.email_verified ? data.email : undefined, {
    provider: ProviderType.GOOGLE,
    name: data.name ?? "",
    image: data.picture,
    role: "USER",
  });
};

export const linkedInLogin = async (req: HttpRequest) => {
  const { access_token } = req.body;
  const { data: tokenInfo } = await axios.post<{ active: boolean; client_id: string }>(
    "https://www.linkedin.com/oauth/v2/introspectToken",
    new URLSearchParams({
      token: access_token,
      client_id: requireEnv("LINKEDIN_CLIENT_ID"),
      client_secret: requireEnv("LINKEDIN_CLIENT_SECRET"),
    })
  );
  if (!tokenInfo.active || tokenInfo.client_id !== process.env.LINKEDIN_CLIENT_ID) {
    throw createHttpError(401, { message: "Invalid token" });
  }

  const { data } = await axios.get<{
    sub: string;
    email?: string;
    picture: string;
    name: string;
  }>("https://api.linkedin.com/v2/userinfo", {
    headers: { Authorization: "Bearer " + access_token },
  });

  return await socialSignIn(data.email, {
    provider: ProviderType.LINKEDIN,
    name: data.name,
    linkedinId: data.sub,
    image: data.picture,
    role: "USER",
  });
};
