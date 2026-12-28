import { createFileHepler } from "../helper/createFileHelper";
import { readProjectConfig } from "../helper/projectConfig";
import { routeTemplate } from "../templates/routeTemplate";

export const createRoute = (module: string, fields: string[] = []) => {
       const template = routeTemplate(module, fields, readProjectConfig()?.framework);
       createFileHepler(module, 'route', template)
}
