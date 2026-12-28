import { type IUser } from "@user/user.dto";

export type AuthUser = Omit<IUser, "password">;

/** Framework-independent view of a request. Controllers and validators only see this. */
export interface HttpRequest {
  body: any;
  params: Record<string, string>;
  query: Record<string, any>;
  headers: Record<string, string | string[] | undefined>;
  user?: AuthUser;
}

export type Controller = (req: HttpRequest) => Promise<unknown>;
