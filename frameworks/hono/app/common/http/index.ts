import { type Context, type ErrorHandler, type MiddlewareHandler } from "hono";
import createHttpError from "http-errors";
import { type IUser } from "@user/user.dto";
import { authorize, runValidation, toErrorResponse, type Validation } from "./core";
import { type Controller, type HttpRequest } from "./types";

declare module "hono" {
  interface ContextVariableMap {
    httpRequest: HttpRequest;
  }
}

const readBody = async (c: Context): Promise<unknown> => {
  const contentType = c.req.header("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const text = await c.req.text();
    try {
      return text ? JSON.parse(text) : {};
    } catch {
      throw createHttpError(400, "Invalid JSON body");
    }
  }
  if (contentType.includes("form")) return await c.req.parseBody();
  return {};
};

// One object per request, so `user` set by roleAuth is visible to validators and controllers.
const toHttpRequest = async (c: Context): Promise<HttpRequest> => {
  const existing = c.get("httpRequest");
  if (existing) return existing;

  const req: HttpRequest = {
    body: await readBody(c),
    params: c.req.param() as Record<string, string>,
    query: c.req.query(),
    headers: c.req.header(),
  };
  c.set("httpRequest", req);
  return req;
};

export const handle = (controller: Controller) => async (c: Context) =>
  c.json((await controller(await toHttpRequest(c))) as object);

export const validate =
  (validation: Validation): MiddlewareHandler =>
  async (c, next) => {
    await runValidation(validation, await toHttpRequest(c));
    await next();
  };

export const roleAuth =
  (roles: IUser["role"][]): MiddlewareHandler =>
  async (c, next) => {
    const user = authorize(roles, c.req.header("authorization"));
    (await toHttpRequest(c)).user = user;
    await next();
  };

export const errorHandler: ErrorHandler = (err, c) => {
  const response = toErrorResponse(err);
  return c.json(response, response.error_code as any);
};
