import { validationResult } from "express-validator";
import createHttpError from "http-errors";
import jwt from "jsonwebtoken";
import { type IUser } from "@user/user.dto";
import { AppError } from "../errors";
import { type ErrorResponse } from "../helper/response.hepler";
import logger from "../services/logger.service";
import { type AuthUser, type HttpRequest } from "./types";

type Runnable = { run: (req: any) => Promise<unknown> };
export type Validation = Runnable | Runnable[];

export const runValidation = async (validation: Validation, req: HttpRequest) => {
  for (const chain of Array.isArray(validation) ? validation : [validation]) {
    await chain.run(req);
  }
  const errors = validationResult(req as any);
  if (!errors.isEmpty()) {
    throw createHttpError(400, {
      message: "Validation error!",
      data: { errors: errors.array() },
    });
  }
};

export const authorize = (roles: IUser["role"][], authorization?: string): AuthUser => {
  const token = authorization?.replace("Bearer ", "");
  if (!token) {
    throw createHttpError(401, { message: `Invalid token` });
  }

  let user: AuthUser;
  try {
    user = jwt.verify(token, process.env.JWT_SECRET!) as unknown as AuthUser;
  } catch (error: any) {
    if (error.message === "jwt expired") {
      throw createHttpError(401, {
        message: `Token expired`,
        data: { type: "TOKEN_EXPIRED" },
      });
    }
    throw createHttpError(400, { message: error.message });
  }

  if (!roles.includes(user.role)) {
    const type = user.role.slice(0, 1) + user.role.slice(1).toLocaleLowerCase();
    throw createHttpError(401, { message: `${type} can not access this resource` });
  }
  return user;
};

export const toErrorResponse = (err: any): ErrorResponse => {
  const isAppError = err instanceof AppError;

  const response: ErrorResponse = {
    success: false,
    error_code: (isAppError ? err.statusCode : err?.status ?? err?.statusCode ?? 500) as number,
    message: (err?.message ?? "Something went wrong!") as string,
    data: (isAppError ? err.data : err?.data) ?? {},
    ...(isAppError ? { code: err.errorCode } : {}),
  };

  logger.error(err?.stack ?? response.message);
  return response;
};
