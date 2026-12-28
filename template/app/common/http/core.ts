import createHttpError from "http-errors";
import { type z } from "zod";
import { type IUser } from "@user/user.dto";
import { AppError } from "../errors";
import { type ErrorResponse } from "../helper/response.hepler";
import { verifyToken } from "../services/auth.service";
import logger from "../services/logger.service";
import { type AuthUser, type HttpRequest } from "./types";

export type Validation = z.ZodType;

const toPath = (path: PropertyKey[]) =>
  path.reduce<string>(
    (result, key) =>
      typeof key === "number" ? `${result}[${key}]` : result ? `${result}.${String(key)}` : String(key),
    ""
  );

/** Validates the body and replaces it with the parsed result, so controllers only see declared fields. */
export const runValidation = async (schema: Validation, req: HttpRequest) => {
  const result = await schema.safeParseAsync(req.body ?? {});
  if (!result.success) {
    const errors = result.error.issues.map((issue) => ({
      type: "field",
      msg: issue.message,
      path: toPath(issue.path),
      location: "body",
    }));
    throw createHttpError(400, { message: "Validation error!", data: { errors } });
  }
  req.body = result.data;
};

export const authorize = (roles: IUser["role"][], authorization?: string): AuthUser => {
  const token = authorization?.replace("Bearer ", "");
  if (!token) {
    throw createHttpError(401, { message: `Invalid token` });
  }

  const user: AuthUser = verifyToken(token, "access");

  if (!roles.includes(user.role)) {
    const type = user.role.slice(0, 1) + user.role.slice(1).toLocaleLowerCase();
    throw createHttpError(403, { message: `${type} can not access this resource` });
  }
  return user;
};

export const toErrorResponse = (err: any): ErrorResponse => {
  const isAppError = err instanceof AppError;

  const status = (isAppError ? err.statusCode : err?.status ?? err?.statusCode ?? 500) as number;
  const hideDetails = !isAppError && status >= 500;

  const response: ErrorResponse = {
    success: false,
    error_code: status,
    message: (hideDetails ? undefined : err?.message) ?? "Something went wrong!",
    data: (isAppError ? err.data : err?.data) ?? {},
    ...(isAppError ? { code: err.errorCode } : {}),
  };

  logger.error(err?.stack ?? response.message);
  return response;
};
