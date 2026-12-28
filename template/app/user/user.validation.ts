import { z } from "zod";
import { ProviderType } from "./user.dto";
import * as userService from "./user.service";

const required = (label: string) =>
  z.string({ error: `${label} is required` }).min(1, { error: `${label} is required`, abort: true });

const email = z.email({
  error: (issue) => (issue.input ? "Email must be valid" : "Email is required"),
  abort: true,
});

const newEmail = email.refine(async (value) => !(await userService.getUserByEmail(value)), {
  error: "Email is already exist.",
});

const passwords = { password: required("Password"), confirmPassword: z.string().optional() };

const passwordsMatch = (body: { password: string; confirmPassword?: string }) =>
  body.password === body.confirmPassword;
const mismatch = { error: "Password confirmation does not match password", path: ["confirmPassword"] };

export const login = z.strictObject({ email, password: required("Password") });

export const verifyInvitation = z
  .strictObject({ token: required("Token"), ...passwords })
  .refine(passwordsMatch, mismatch);

export const changePassword = z
  .strictObject({ currentPassword: z.string().optional(), ...passwords })
  .refine(passwordsMatch, mismatch);

export const verifyEmail = z.strictObject({ email: newEmail });

export const forgotPassword = z.strictObject({
  email: email.superRefine(async (value, ctx) => {
    const user = await userService.getUserByEmail(value);
    if (!user) {
      ctx.addIssue({ code: "custom", message: "User not found!" });
    } else if (user.provider !== ProviderType.MANUAL) {
      ctx.addIssue({ code: "custom", message: `Please login with ${user.provider}` });
    }
  }),
});

export const createUser = z
  .strictObject({ name: required("Name"), email: newEmail, ...passwords })
  .refine(passwordsMatch, mismatch);

// Passwords are deliberately not accepted here: use /change-password.
const profileFields = {
  email: email.optional(),
  image: z.string().optional(),
  role: z.enum(["USER", "ADMIN"]).optional(),
  active: z.boolean().optional(),
  blocked: z.boolean().optional(),
  blockReason: z.string().optional(),
};

export const updateUser = z.strictObject({ name: required("name"), ...profileFields });

export const editUser = z.strictObject({ name: z.string().optional(), ...profileFields });

export const refreshToken = z.object({ refreshToken: required("refreshToken") });

export const socialLogin = (name: string) => z.object({ [name]: required(name) });
