import { type Middleware } from "koa";
import { type IUser } from "@user/user.dto";
import { authorize, runValidation, toErrorResponse, type Validation } from "./core";
import { type Controller, type HttpRequest } from "./types";

// One object per request, so `user` set by roleAuth is visible to validators and controllers.
const toHttpRequest = (ctx: any): HttpRequest =>
  (ctx.state.httpRequest ??= {
    body: ctx.request.body ?? {},
    params: ctx.params,
    query: { ...ctx.query },
    headers: ctx.headers,
  });

export const handle =
  (controller: Controller): Middleware =>
  async (ctx) => {
    ctx.body = await controller(toHttpRequest(ctx));
  };

export const validate =
  (validation: Validation): Middleware =>
  async (ctx, next) => {
    await runValidation(validation, toHttpRequest(ctx));
    await next();
  };

export const roleAuth =
  (roles: IUser["role"][]): Middleware =>
  async (ctx, next) => {
    toHttpRequest(ctx).user = authorize(roles, ctx.headers.authorization);
    await next();
  };

export const errorHandler: Middleware = async (ctx, next) => {
  try {
    await next();
  } catch (err) {
    const response = toErrorResponse(err);
    ctx.status = response.error_code;
    ctx.body = response;
  }
};
