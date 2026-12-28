import { createFileHepler } from "../helper/createFileHelper";
import { readProjectConfig } from "../helper/projectConfig";
import { controllerTemplate } from "../templates/controllerTemplate";
import { httpControllerTemplate } from "../templates/httpControllerTemplate";

export const createController = (module: string) => {
    const template = readProjectConfig()?.framework
        ? httpControllerTemplate(module)
        : controllerTemplate(module);
    createFileHepler(module, 'controller', template)
}
