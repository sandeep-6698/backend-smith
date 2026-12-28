import { toPascalCase } from "../helper/toPascalCase";

/** Framework-neutral controller: takes an HttpRequest and returns the response body. */
export const httpControllerTemplate = (module: string) => {
  const pName = toPascalCase(module);
  return `
import * as ${pName}Service from "./${module}.service";
import { NotFoundError } from "@common/errors";
import { createPaginatedResponse, createResponse } from "@common/helper/response.hepler";
import { type HttpRequest } from "@common/http/types";

export const create${pName} = async (req: HttpRequest) => {
  const result = await ${pName}Service.create${pName}(req.body);
  return createResponse(result, "${pName} created successfully");
};

export const update${pName} = async (req: HttpRequest) => {
  const result = await ${pName}Service.update${pName}(req.params.id, req.body);
  return createResponse(result, "${pName} updated successfully");
};

export const edit${pName} = async (req: HttpRequest) => {
  const result = await ${pName}Service.edit${pName}(req.params.id, req.body);
  return createResponse(result, "${pName} updated successfully");
};

export const delete${pName} = async (req: HttpRequest) => {
  const result = await ${pName}Service.delete${pName}(req.params.id);
  return createResponse(result, "${pName} deleted successfully");
};

export const get${pName}ById = async (req: HttpRequest) => {
  const result = await ${pName}Service.get${pName}ById(req.params.id);
  if (!result) {
    throw new NotFoundError("${pName} not found");
  }
  return createResponse(result);
};

export const getAll${pName} = async (req: HttpRequest) => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
  const skip = (page - 1) * limit;
  const [result, total] = await Promise.all([
    ${pName}Service.getAll${pName}({ skip, limit }),
    ${pName}Service.count${pName}(),
  ]);
  return createPaginatedResponse(result, total, page, limit);
};
`;
};
