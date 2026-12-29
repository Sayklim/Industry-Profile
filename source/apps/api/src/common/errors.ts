import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from "@nestjs/common";
import type { Response } from "express";

/** API error with a short machine code (the web app turns codes into Amharic or English text). */
export class ApiError extends HttpException {
  constructor(status: number, public code: string, public extra: Record<string, unknown> = {}) { super({ error: code, ...extra }, status); }
}

@Catch()
export class ErrorFilter implements ExceptionFilter {
  private log = new Logger("Error");
  catch(e: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    if (e instanceof ApiError) return res.status(e.getStatus()).json({ error: e.code, ...e.extra });
    if (e instanceof HttpException) {
      const s = e.getStatus(), b: any = e.getResponse();
      const code = s == 404 ? "not_found" : s == 429 ? "too_many" : s == 413 ? "too_big" : s == 400 ? "invalid" : s == 403 ? "forbidden" : s == 401 ? "login" : "error";
      const details = s == 400 && b && Array.isArray(b.message) ? b.message.slice(0, 20) : undefined;
      return res.status(s).json({ error: code, ...(details ? { details } : {}) });
    }
    this.log.error(e instanceof Error ? e.stack || e.message : String(e));
    return res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ error: "server" });
  }
}
