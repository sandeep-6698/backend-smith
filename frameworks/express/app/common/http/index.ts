import { type ErrorRequestHandler, type Request, type RequestHandler } from "express";
import { type IUser } from "@user/user.dto";
import { authorize, runValidation, toErrorResponse, type Validation } from "./core";
import { type Controller, type HttpRequest } from "./types";

const toHttpRequest = (req: Request) => req as unknown as HttpRequest;

export const handle =
  (controller: Controller): RequestHandler =>
  (req, res, next) => {
    controller(toHttpRequest(req))
      .then((result) => res.send(result))
      .catch(next);
  };

export const validate =
  (validation: Validation): RequestHandler =>
  (req, res, next) => {
    runValidation(validation, toHttpRequest(req))
      .then(() => next())
      .catch(next);
  };

export const roleAuth =
  (roles: IUser["role"][]): RequestHandler =>
  (req, res, next) => {
    toHttpRequest(req).user = authorize(roles, req.headers.authorization);
    next();
  };

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  const response = toErrorResponse(err);
  res.status(response.error_code).send(response);
};
