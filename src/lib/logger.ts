import "server-only";
import pino from "pino";
import { env } from "@/lib/env";

const isProduction = env.NODE_ENV === "production";
const isTest = env.NODE_ENV === "test";

export const logger = pino({
  level: isTest ? "silent" : env.LOG_LEVEL,
  base: {
    app: "amsbox-crm",
    env: env.NODE_ENV,
  },
  redact: {
    paths: ["req.headers.authorization", "req.headers.cookie", "*.password", "*.secret"],
    censor: "[redacted]",
  },
  ...( !isProduction &&
    !isTest && {
      transport: {
        target: "pino-pretty",
        options: {
          colorize: true,
          translateTime: "SYS:HH:MM:ss",
          ignore: "pid,hostname",
        },
      },
    }),
});

export type Logger = typeof logger;
