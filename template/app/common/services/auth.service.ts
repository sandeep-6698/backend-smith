import bcrypt from "bcrypt";
import createError from "http-errors";
import jwt from "jsonwebtoken";
import { type IUser } from "@user/user.dto";
import * as userService from "@user/user.service";

export const isValidPassword = async function (
  value: string,
  password: string
) {
  const compare = await bcrypt.compare(value, password);
  return compare;
};

export const authenticateUser = async (email: string, password: string) => {
  const user = await userService.getUserByEmail(email, {
    password: true,
    name: true,
    email: true,
    active: true,
    blocked: true,
    role: true,
    provider: true,
  });
  if (user == null) {
    throw createError(401, "User not found!");
  }
  if (!user.active) {
    throw createError(401, "User is inactive");
  }
  if (user.blocked) {
    throw createError(401, "User is blocked, Contact to admin");
  }
  if (!user.password || !(await isValidPassword(password, user.password))) {
    throw createError(401, "Invalid email or password");
  }
  const { password: _p, ...result } = user;
  return result;
};

export type TokenUse = "access" | "refresh" | "invite" | "reset";

const signToken = (user: Partial<IUser>, tokenUse: TokenUse, expiresIn: string) => {
  const { _id, name, email, role } = user;
  return jwt.sign({ _id, name, email, role, tokenUse }, process.env.JWT_SECRET ?? "", {
    expiresIn: expiresIn as jwt.SignOptions["expiresIn"],
  });
};

export const createUserTokens = (user: Partial<IUser>) => ({
  accessToken: signToken(user, "access", process.env.ACCESS_TOKEN_EXPIRY ?? "30m"),
  refreshToken: signToken(user, "refresh", process.env.REFRESH_TOKEN_EXPIRY ?? "2d"),
});

/** Single-purpose token for emailed links. It cannot be used to call the API. */
export const createActionToken = (user: Partial<IUser>, tokenUse: "invite" | "reset") =>
  signToken(user, tokenUse, process.env.REFRESH_TOKEN_EXPIRY ?? "2d");

/** Checks signature, expiry and purpose. */
export const verifyToken = (token: string, tokenUse: TokenUse) => {
  let decoded: IUser & { tokenUse?: TokenUse };
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET ?? "") as unknown as typeof decoded;
  } catch (error: any) {
    if (error.name === "TokenExpiredError") {
      throw createError(401, "Token expired", { data: { type: "TOKEN_EXPIRED" } });
    }
    throw createError(401, "Invalid token");
  }
  if (decoded.tokenUse !== tokenUse) {
    throw createError(401, "Invalid token");
  }
  return decoded;
};
