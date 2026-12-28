import fs from "fs";
import { chdir } from "node:process";
import path from "path";
import simpleGit from "simple-git";
import { getTemplatePath } from "../helper/getTemplatePath";
import { runCommandHelper } from "../helper/runCommandHelper";
import { configureProject, resolveSetup, type SetupOptions } from "./configureProject";
import logger from "./logger";

export const createBase = async (name: string, options: SetupOptions = {}) => {
  try {
    const destination = path.join(process.cwd(), name);
    if (fs.existsSync(destination)) {
      logger.error(`Folder already exists: ${name}`);
      process.exitCode = 1;
      return;
    }
    // Ask everything before touching the disk, so a cancelled or invalid setup leaves nothing behind.
    const answers = await resolveSetup(options);
    fs.mkdirSync(destination);
    logger.info(`Created: ${name}`);
    fs.cpSync(getTemplatePath(), destination, { recursive: true });
    // npm leaves .gitignore files out of published packages, so the template stores it without the dot
    fs.renameSync(path.join(destination, "gitignore"), path.join(destination, ".gitignore"));
    logger.info("Application created");
    chdir(destination);

    const git = simpleGit(destination);
    await git.init();

    configureProject(destination, answers);

    try {
      logger.info("Installing packages using pnpm...");
      await runCommandHelper(`pnpm install`);
    } catch (error) {
      logger.info("Installing packages using pnpm failed");
      logger.info("Triying with npm...");
      await runCommandHelper(`npm install`);
    }

    if (fs.existsSync(path.join(destination, "prisma/schema.prisma"))) {
      try {
        await runCommandHelper(`npx prisma generate`);
      } catch (error) {
        logger.warn("Failed to run `prisma generate`, run it manually before starting the app.");
      }
    }

    try {
      await runCommandHelper(`npx prettier ${destination} -w`);
    } catch (error) {
      // best-effort formatting pass, safe to ignore failures
    }

    logger.info("Ready to use");
  } catch (error) {
    logger.error(error instanceof Error ? error.message : String(error));
    logger.error("Failed to set up the project");
    process.exitCode = 1;
  }
};
