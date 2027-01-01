type Level = "info" | "warn" | "error";
const SECRET_KEY = /(authorization|api[-_]?key|token|secret|password|cookie|database_url)/i;

/** Replaces credentials wherever they turn up: by field name, and by shape inside strings. */
export function redact(value: unknown, depth = 0): unknown {
  if (typeof value === "string") {
    return value
      .replace(/Bearer\s+[\w.\-~+/=]+/gi, "Bearer [redacted]")
      .replace(/(postgres(?:ql)?:\/\/)[^@\s]+@/gi, "$1[redacted]@")
      .slice(0, 2000);
  }
  if (value && typeof value === "object" && depth < 4) {
    if (Array.isArray(value)) return value.slice(0, 50).map((v) => redact(v, depth + 1));
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, SECRET_KEY.test(k) ? "[redacted]" : redact(v, depth + 1)]),
    );
  }
  return value;
}

function write(level: Level, msg: string, fields: Record<string, unknown> = {}) {
  if (process.env.LOG_LEVEL === "silent") return;
  const line = JSON.stringify({ level, time: new Date().toISOString(), msg, ...(redact(fields) as object) });
  if (level === "error") console.error(line);
  else console.log(line);
}

export const log = {
  info: (msg: string, fields?: Record<string, unknown>) => write("info", msg, fields),
  warn: (msg: string, fields?: Record<string, unknown>) => write("warn", msg, fields),
  error: (msg: string, fields?: Record<string, unknown>) => write("error", msg, fields),
};
