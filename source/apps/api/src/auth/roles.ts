import { createParamDecorator, ExecutionContext, SetMetadata } from "@nestjs/common";

export type RoleName = "admin" | "editor" | "viewer";
export const rank = (r?: string | null) => (r == "admin" ? 3 : r == "editor" ? 2 : r == "viewer" ? 1 : 0);
export interface Me { id: string; username: string; name: string; email: string | null; role: RoleName; mustChange: boolean }
export const ROLE_KEY = "minRole";
/** Lowest role allowed. "public" = anyone (or viewer+ when PUBLIC_READ=false). */
export const MinRole = (r: RoleName | "public" | "none") => SetMetadata(ROLE_KEY, r);
export const NO_CSRF = "noCsrf";
export const CurrentUser = createParamDecorator((_d: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().me as Me | undefined);
export const clientIp = (req: any) => String(req.ip || req.socket?.remoteAddress || "").slice(0, 45);
