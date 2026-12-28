import fs from 'fs';
import { getAbsolutePath } from "./getAbsolutePath";
import { registerModuleAlias } from "./aliasHelper";
import logger from '../lib/logger';

export const createFolderHeplder = (module: string) => {
    if (!/^[A-Za-z][\w-]*$/.test(module)) {
        throw new Error(`Invalid module name "${module}". Use letters, digits, - or _.`);
    }
    if (!fs.existsSync(getAbsolutePath(''))) {
        throw new Error("No app/ folder here. Run this command from the root of a backend-smith project.");
    }
    const folderPath = getAbsolutePath(module)

    // Check if the folder already exists
    if (!fs.existsSync(folderPath)) {
        fs.mkdirSync(folderPath);
        logger.info(`Module created: ${module}`);
        if (registerModuleAlias(process.cwd(), module)) {
            logger.info(`Registered alias @${module} -> app/${module}`);
        }
    } else {
        logger.warn(`Module already exists: ${module}`);
    }
}