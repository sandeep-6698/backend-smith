import { type FastifyReply, type FastifyRequest } from "fastify";
import { type IUser } from "@user/user.dto";
import { authorize, runValidation, toErrorResponse, type Validation } from "./core";
import { type Controller, type HttpRequest } from "./types";

const toHttpRequest = (request: FastifyRequest) => {
  const req = request as unknown as HttpRequest;
  req.body ??= {};
  return req;
};

export const handle = (controller: Controller) => async (request: FastifyRequest) =>
  await controller(toHttpRequest(request));

export const validate = (validation: Validation) => async (request: FastifyRequest) => {
  await runValidation(validation, toHttpRequest(request));
};

export const roleAuth = (roles: IUser["role"][]) => async (request: FastifyRequest) => {
  toHttpRequest(request).user = authorize(roles, request.headers.authorization);
};

export const errorHandler = (err: unknown, request: FastifyRequest, reply: FastifyReply) => {
  const response = toErrorResponse(err);
  void reply.status(response.error_code).send(response);
};
