import bcrypt from "bcrypt";
import dayjs from "dayjs";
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

export const createUserTokens = (user: Omit<IUser, "password">) => {
  const jwtSecret = process.env.JWT_SECRET ?? "";
  const accessToken = jwt.sign({ ...user }, jwtSecret, {
    expiresIn: process.env.ACCESS_TOKEN_EXPIRY ?? "30m",
  });
  const refreshToken = jwt.sign({ ...user }, jwtSecret, {
    expiresIn: process.env.REFRESH_TOKEN_EXPIRY ?? "2d",
  });
  return { accessToken, refreshToken };
};

export const decodeToken = (token: string) => {
  // const jwtSecret = process.env.JWT_SECRET ?? "";
  const decode = jwt.decode(token) as jwt.JwtPayload;
  const expired = dayjs.unix(decode.exp!).isBefore(dayjs());
  return { ...decode, expired } as IUser & {
    iat: number;
    exp: number;
    expired: boolean;
  };
};

export const verifyToken = (token: string) => {
  const jwtSecret = process.env.JWT_SECRET ?? "";
  const decode = jwt.verify(token, jwtSecret);
  return decode as IUser;
};
