import { createFileHepler } from "../helper/createFileHelper";
import { readProjectConfig } from "../helper/projectConfig";
import { validationTemplate } from "../templates/validationTemplate";
import { zodValidationTemplate } from "../templates/zodValidationTemplate";

export const createValidation = (module: string, fields: string[]) => {
       const template = readProjectConfig()?.validator === "zod"
           ? zodValidationTemplate(module, fields)
           : validationTemplate(module, fields)
       createFileHepler(module, 'validation', template)
}
