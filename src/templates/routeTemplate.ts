import { toKebabCase } from "../helper/toKebabCase"
import { toPascalCase } from "../helper/toPascalCase";
import { parseFieldsHelper } from "../helper/parseFieldsHelper";
import { type Framework } from "../helper/projectConfig";
import { swaggerSchemaTemplate, swaggerOperationTemplate } from "./swaggerTemplate";

const pluralize = (word: string) => word.endsWith('s') ? word : `${word}s`;

type Action = "getAll" | "getById" | "delete" | "create" | "update" | "edit";
type RouteShape = {
    imports: string;
    open: string;
    close: string;
    route: (method: string, path: string, handler: string, validator?: string) => string;
};

const chainedRoute = (method: string, path: string, handler: string, validator?: string) =>
    `router.${method}("${path}", ${validator ? `validate(${validator}), ` : ''}handle(${handler}));`;

const ROUTE_SHAPES: Record<Framework, RouteShape> = {
    express: {
        imports: 'import { Router } from "express";',
        open: 'const router = Router();',
        close: 'export default router;',
        route: chainedRoute,
    },
    koa: {
        imports: 'import Router from "@koa/router";',
        open: 'const router = new Router();',
        close: 'export default router;',
        route: chainedRoute,
    },
    hono: {
        imports: 'import { Hono } from "hono";',
        open: 'const router = new Hono();',
        close: 'export default router;',
        route: chainedRoute,
    },
    fastify: {
        imports: 'import { type FastifyPluginAsync } from "fastify";',
        open: 'const routes: FastifyPluginAsync = async (app) => {',
        close: '};\n\nexport default routes;',
        route: (method, path, handler, validator) =>
            `app.${method}("${path}", ${validator ? `{ preHandler: [validate(${validator})] }, ` : ''}handle(${handler}));`,
    },
};

/** Without a framework, emits the legacy Express layout used by older projects. */
export const routeTemplate = (module: string, fields: string[] = [], framework?: Framework) => {
    const pName = toPascalCase(module);
    const basePath = `/${pluralize(toKebabCase(module))}`;
    const parsedFields = fields.length ? parseFieldsHelper(fields) : null;
    const hasSchema = parsedFields !== null;
    const shape = framework ? ROUTE_SHAPES[framework] : null;

    const route = (method: string, path: string, action: Action, hasValidator = false) => {
        const name = action === 'getById' ? `get${pName}ById` : `${action}${pName}`;
        const handler = `${pName}Controller.${name}`;
        const validator = hasValidator ? `${pName}Validator.${name}` : undefined;
        if (shape) return shape.route(method, path, handler, validator);
        return `router.${method}("${path}", ${validator ? `${validator}, catchError, ` : ''}${handler});`;
    };

    const header = shape
        ? `${shape.imports}
        import { handle, validate } from "@common/http";`
        : `import { Router } from "express";
        import { catchError } from "@common/middleware/cath-error.middleware";`;

    return `
        ${header}
        import * as ${pName}Controller from "./${module}.controller";
        import * as ${pName}Validator from "./${module}.validation";

        ${shape ? shape.open : 'const router = Router();'}

        ${hasSchema ? swaggerSchemaTemplate(pName, parsedFields!) : ''}

        ${swaggerOperationTemplate(pName, basePath, hasSchema, { method: 'get', path: '', summary: `Get all ${pName}`, hasBody: false, response: 'paginated' })}
        ${route('get', '/', 'getAll')}

        ${swaggerOperationTemplate(pName, basePath, hasSchema, { method: 'get', path: '/{id}', summary: `Get ${pName} by id`, hasBody: false, response: 'single' })}
        ${route('get', '/:id', 'getById')}

        ${swaggerOperationTemplate(pName, basePath, hasSchema, { method: 'delete', path: '/{id}', summary: `Delete ${pName} by id`, hasBody: false, response: 'none' })}
        ${route('delete', '/:id', 'delete')}

        ${swaggerOperationTemplate(pName, basePath, hasSchema, { method: 'post', path: '', summary: `Create ${pName}`, hasBody: true, response: 'single' })}
        ${route('post', '/', 'create', true)}

        ${swaggerOperationTemplate(pName, basePath, hasSchema, { method: 'put', path: '/{id}', summary: `Replace ${pName} by id`, hasBody: true, response: 'single' })}
        ${route('put', '/:id', 'update', true)}

        ${swaggerOperationTemplate(pName, basePath, hasSchema, { method: 'patch', path: '/{id}', summary: `Update ${pName} by id`, hasBody: true, response: 'single' })}
        ${route('patch', '/:id', 'edit', true)}

        ${shape ? shape.close : 'export default router;'}
    `
}
