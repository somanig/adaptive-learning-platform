// server.ts
import "dotenv/config";
import fs3 from "node:fs";
import path2 from "node:path";
import express4 from "express";
import { createServer as createViteServer } from "vite";

// server/app.ts
import express3 from "express";

// server/lib/env.ts
import fs from "node:fs";
import path from "node:path";
var DEFAULT_GEMINI_MODEL = "gemini-helium";
var DEFAULT_BOOTSTRAP_ADMIN_EMAIL = "gksomani@gmail.com";
var DEPRECATED_MODELS = /* @__PURE__ */ new Set([
  "gemini-1.5-flash",
  "gemini-1.5-pro",
  "gemini-pro",
  "gemini-2.0-flash",
  "gemini-2.0-pro",
  "gemini-2.0-flash-thinking"
]);
function readClientFirebaseDefaults() {
  try {
    const configPath = path.resolve(process.cwd(), "firebase-applet-config.json");
    if (!fs.existsSync(configPath)) return {};
    const raw = JSON.parse(fs.readFileSync(configPath, "utf8"));
    return {
      projectId: typeof raw.projectId === "string" && raw.projectId.trim() ? raw.projectId.trim() : void 0,
      firestoreDatabaseId: typeof raw.firestoreDatabaseId === "string" && raw.firestoreDatabaseId.trim() ? raw.firestoreDatabaseId.trim() : void 0
    };
  } catch {
    return {};
  }
}
function validateGeminiModel(modelRaw) {
  const candidate = (modelRaw ?? "").trim() || DEFAULT_GEMINI_MODEL;
  if (DEPRECATED_MODELS.has(candidate)) {
    throw new Error(`Unsupported deprecated Gemini model configured: ${candidate}`);
  }
  if (!/^[a-z0-9._-]+$/i.test(candidate)) {
    throw new Error("GEMINI_MODEL contains invalid characters.");
  }
  return candidate;
}
function parseStrictBooleanEnv(name, raw) {
  const normalized = (raw ?? "").trim().toLowerCase();
  if (normalized === "" || normalized === "false") return false;
  if (normalized === "true") return true;
  throw new Error(`${name} must be "true" or "false".`);
}
function loadServerEnv(source = process.env) {
  const defaults = readClientFirebaseDefaults();
  const parsedPort = Number.parseInt(source.PORT ?? "3000", 10);
  const port = Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? parsedPort : 3e3;
  const nodeEnv = (source.NODE_ENV ?? "development").trim();
  const geminiApiKey = (source.GEMINI_API_KEY ?? "").trim() || null;
  const geminiModel = validateGeminiModel(source.GEMINI_MODEL);
  const geminiUseMock = parseStrictBooleanEnv("GEMINI_USE_MOCK", source.GEMINI_USE_MOCK);
  const firebaseUseAdc = parseStrictBooleanEnv("FIREBASE_USE_ADC", source.FIREBASE_USE_ADC);
  const appUrlRaw = (source.APP_URL ?? "").trim();
  let appUrl = null;
  if (appUrlRaw && appUrlRaw !== "MY_APP_URL") {
    try {
      const u = new URL(appUrlRaw);
      if (u.protocol === "https:" || u.protocol === "http:") {
        appUrl = u.origin;
      }
    } catch {
      appUrl = null;
    }
  }
  return {
    port,
    host: (source.HOST ?? "0.0.0.0").trim() || "0.0.0.0",
    nodeEnv,
    isProduction: nodeEnv === "production",
    appUrl,
    geminiApiKey: geminiApiKey && geminiApiKey !== "MY_GEMINI_API_KEY" ? geminiApiKey : null,
    geminiModel,
    geminiUseMock,
    firebaseProjectId: (source.FIREBASE_PROJECT_ID ?? "").trim() || defaults.projectId || null,
    firebaseDatabaseId: (source.FIREBASE_DATABASE_ID ?? "").trim() || defaults.firestoreDatabaseId || null,
    clientFirebaseProjectId: defaults.projectId ?? null,
    clientFirebaseDatabaseId: defaults.firestoreDatabaseId ?? null,
    firebaseServiceAccountJson: (source.FIREBASE_SERVICE_ACCOUNT_JSON ?? "").trim() || null,
    googleApplicationCredentials: (source.GOOGLE_APPLICATION_CREDENTIALS ?? "").trim() || null,
    firebaseUseAdc,
    bootstrapAdminEmail: (source.BOOTSTRAP_ADMIN_EMAIL ?? "").trim().toLowerCase() || DEFAULT_BOOTSTRAP_ADMIN_EMAIL
  };
}
function getAllowedOrigins(env) {
  const allowed = /* @__PURE__ */ new Set();
  if (env.appUrl) allowed.add(env.appUrl);
  if (!env.isProduction) {
    allowed.add(`http://localhost:${env.port}`);
    allowed.add(`http://127.0.0.1:${env.port}`);
  }
  return allowed;
}

// server/lib/logger.ts
import crypto from "node:crypto";
var REDACTED_KEY_PATTERN = /authorization|cookie|set-cookie|token|idtoken|apikey|api_key|secret|password|credential|private_key|service_account|gemini_api_key/i;
var EMAIL_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
var BEARER_PATTERN = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;
function sanitizeString(value) {
  const truncated = value.length > 400 ? `${value.slice(0, 400)}...[truncated]` : value;
  return truncated.replace(BEARER_PATTERN, "Bearer [redacted]").replace(EMAIL_PATTERN, "[redacted-email]");
}
function sanitizeValue(value, depth = 0) {
  if (depth > 4) return "[max-depth]";
  if (value === null || value === void 0) return value;
  if (typeof value === "string") return sanitizeString(value);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (value instanceof Error) {
    return {
      name: value.name,
      message: sanitizeString(value.message)
    };
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = REDACTED_KEY_PATTERN.test(k) ? "[redacted]" : sanitizeValue(v, depth + 1);
    }
    return out;
  }
  return String(value);
}
function generateRequestId() {
  return `req_${crypto.randomUUID()}`;
}
function logEvent(level, message, meta = {}) {
  const entry = {
    ts: (/* @__PURE__ */ new Date()).toISOString(),
    level,
    service: "mwa-server",
    msg: sanitizeString(message),
    ...sanitizeValue(meta) ?? {}
  };
  const line = JSON.stringify(entry);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
}

// server/middleware/errorHandler.ts
var ApiError = class extends Error {
  constructor(statusCode, code, exposeMessage, internalMessage) {
    super(internalMessage ?? exposeMessage);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.code = code;
    this.exposeMessage = exposeMessage;
  }
};
function attachRequestId(req, res, next) {
  const incoming = req.headers["x-request-id"];
  const sanitizedIncoming = typeof incoming === "string" && /^[a-zA-Z0-9_-]{8,80}$/.test(incoming.trim()) ? incoming.trim() : null;
  const requestId = sanitizedIncoming ?? generateRequestId();
  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  next();
}
function requestLogger(req, res, next) {
  if (!req.path.startsWith("/api")) {
    next();
    return;
  }
  const started = Date.now();
  res.on("finish", () => {
    logEvent("info", "API request completed", {
      requestId: req.requestId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs: Date.now() - started
    });
  });
  next();
}
function notFoundApiHandler(req, res) {
  const requestId = req.requestId ?? generateRequestId();
  res.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: `API route not found: ${req.method} ${req.path}`,
      requestId
    }
  });
}
function centralErrorHandler(err, req, res, next) {
  if (res.headersSent) {
    next(err);
    return;
  }
  const requestId = req.requestId ?? generateRequestId();
  if (err instanceof ApiError) {
    if (err.statusCode >= 500) {
      logEvent("error", "Server API error", {
        requestId,
        code: err.code,
        statusCode: err.statusCode,
        path: req.path,
        error: err
      });
    }
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.exposeMessage,
        requestId
      }
    });
    return;
  }
  if (err instanceof SyntaxError && typeof err.status === "number" && err.status === 400) {
    res.status(400).json({
      error: {
        code: "INVALID_JSON",
        message: "Request body must be valid JSON.",
        requestId
      }
    });
    return;
  }
  if (err?.type === "entity.too.large") {
    res.status(413).json({
      error: {
        code: "PAYLOAD_TOO_LARGE",
        message: "Request body exceeds the maximum allowed size.",
        requestId
      }
    });
    return;
  }
  logEvent("error", "Unhandled server error", {
    requestId,
    path: req.path,
    method: req.method,
    error: err
  });
  res.status(500).json({
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "An unexpected server error occurred.",
      requestId
    }
  });
}

// server/routes/api.ts
import express2 from "express";

// server/lib/firebaseAdmin.ts
import fs2 from "node:fs";
import {
  applicationDefault,
  cert,
  getApps,
  initializeApp
} from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
var defaultDeps = {
  getApps,
  initializeApp: (options) => initializeApp(options),
  getFirestore: (app, databaseId) => databaseId ? getFirestore(app, databaseId) : getFirestore(app),
  cert: (sa) => cert(sa),
  applicationDefault: () => applicationDefault(),
  fileExists: (filePath) => fs2.existsSync(filePath),
  readFile: (filePath) => fs2.readFileSync(filePath, "utf8")
};
var cachedApp = null;
var cachedDb = null;
var cachedStatus = null;
function buildInitError(env, errorCode, message, category) {
  logEvent("error", "Firebase Admin initialisation rejected", {
    errorCode,
    category
  });
  return {
    configured: false,
    mode: "init_error",
    projectId: env.firebaseProjectId,
    databaseId: env.firebaseDatabaseId,
    errorCode,
    message
  };
}
function parseJsonRedacted(rawJson) {
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false };
    }
    return { ok: true, value: parsed };
  } catch {
    return { ok: false };
  }
}
function parseServiceAccountJson(rawJson) {
  const parsed = parseJsonRedacted(rawJson);
  if (!parsed.ok) {
    return { ok: false, errorCode: "INVALID_SERVICE_ACCOUNT_JSON" };
  }
  const obj = parsed.value;
  const projectId = typeof obj.project_id === "string" ? obj.project_id.trim() : "";
  const clientEmail = typeof obj.client_email === "string" ? obj.client_email.trim() : "";
  const privateKeyRaw = typeof obj.private_key === "string" ? obj.private_key : "";
  if (!projectId || !clientEmail || !privateKeyRaw.includes("BEGIN")) {
    return { ok: false, errorCode: "SERVICE_ACCOUNT_MISSING_FIELDS" };
  }
  return {
    ok: true,
    data: {
      project_id: projectId,
      client_email: clientEmail,
      private_key: privateKeyRaw.replace(/\\n/g, "\n")
    }
  };
}
function checkConfiguredIdentifiers(env) {
  if (!env.firebaseProjectId) {
    return buildInitError(
      env,
      "MISSING_PROJECT_ID",
      "Firebase project ID is not configured.",
      "config_validation"
    );
  }
  if (env.clientFirebaseProjectId && env.firebaseProjectId !== env.clientFirebaseProjectId) {
    return buildInitError(
      env,
      "PROJECT_ID_MISMATCH",
      "Configured server Firebase project ID does not match firebase-applet-config.json.",
      "config_consistency"
    );
  }
  if (env.clientFirebaseDatabaseId && env.firebaseDatabaseId && env.firebaseDatabaseId !== env.clientFirebaseDatabaseId) {
    return buildInitError(
      env,
      "DATABASE_ID_MISMATCH",
      "Configured server Firestore database ID does not match firebase-applet-config.json.",
      "config_consistency"
    );
  }
  return null;
}
function readAdcCredentialProjectId(filePath, deps) {
  try {
    const raw = deps.readFile(filePath);
    const parsed = parseJsonRedacted(raw);
    if (!parsed.ok) return null;
    const obj = parsed.value;
    if (typeof obj.project_id === "string" && obj.project_id.trim()) {
      return obj.project_id.trim();
    }
    if (typeof obj.quota_project_id === "string" && obj.quota_project_id.trim()) {
      return obj.quota_project_id.trim();
    }
    return null;
  } catch {
    return null;
  }
}
function initializeFirebaseAdmin(env, customDeps = {}) {
  const deps = { ...defaultDeps, ...customDeps };
  const hasServiceAccountJson = Boolean(env.firebaseServiceAccountJson);
  const hasCredsFile = Boolean(env.googleApplicationCredentials);
  const hasAdcFlag = env.firebaseUseAdc;
  if (hasServiceAccountJson && (hasCredsFile || hasAdcFlag)) {
    return {
      app: null,
      db: null,
      status: buildInitError(
        env,
        "CONFLICTING_CREDENTIAL_CONFIG",
        "Conflicting Firebase Admin credential settings detected. Configure only FIREBASE_SERVICE_ACCOUNT_JSON or ADC (GOOGLE_APPLICATION_CREDENTIALS / FIREBASE_USE_ADC), not both.",
        "credential_conflict"
      )
    };
  }
  const existingApps = deps.getApps();
  if (existingApps.length > 0) {
    const existingApp = existingApps[0];
    const idError = checkConfiguredIdentifiers(env);
    if (idError) {
      return { app: null, db: null, status: idError };
    }
    const existingProjectId = typeof existingApp.options?.projectId === "string" && existingApp.options.projectId.trim() ? existingApp.options.projectId.trim() : null;
    if (existingProjectId && existingProjectId !== env.firebaseProjectId) {
      return {
        app: null,
        db: null,
        status: buildInitError(
          env,
          "EXISTING_APP_PROJECT_MISMATCH",
          "Existing Firebase Admin app targets a different project ID than configured.",
          "existing_app_consistency"
        )
      };
    }
    const db = env.firebaseDatabaseId ? deps.getFirestore(existingApp, env.firebaseDatabaseId) : deps.getFirestore(existingApp);
    const status = {
      configured: true,
      mode: "existing_app",
      projectId: existingProjectId ?? env.firebaseProjectId,
      databaseId: env.firebaseDatabaseId,
      message: "Firebase Admin reusing existing initialised app instance."
    };
    return { app: existingApp, db, status };
  }
  if (hasServiceAccountJson) {
    const idError = checkConfiguredIdentifiers(env);
    if (idError) {
      return { app: null, db: null, status: idError };
    }
    const parsed = parseServiceAccountJson(env.firebaseServiceAccountJson);
    if (!parsed.ok) {
      return {
        app: null,
        db: null,
        status: buildInitError(
          env,
          parsed.errorCode,
          parsed.errorCode === "INVALID_SERVICE_ACCOUNT_JSON" ? "FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON." : "FIREBASE_SERVICE_ACCOUNT_JSON is missing required service account fields.",
          "service_account_validation"
        )
      };
    }
    const sa = parsed.data;
    if (sa.project_id !== env.firebaseProjectId) {
      return {
        app: null,
        db: null,
        status: buildInitError(
          env,
          "PROJECT_ID_MISMATCH",
          "Service account project_id does not match the configured Firebase project ID.",
          "service_account_consistency"
        )
      };
    }
    if (env.clientFirebaseProjectId && sa.project_id !== env.clientFirebaseProjectId) {
      return {
        app: null,
        db: null,
        status: buildInitError(
          env,
          "PROJECT_ID_MISMATCH",
          "Service account project_id does not match firebase-applet-config.json.",
          "service_account_consistency"
        )
      };
    }
    try {
      const serviceAccount = {
        projectId: sa.project_id,
        clientEmail: sa.client_email,
        privateKey: sa.private_key
      };
      const app = deps.initializeApp({
        credential: deps.cert(serviceAccount),
        projectId: sa.project_id
      });
      const db = env.firebaseDatabaseId ? deps.getFirestore(app, env.firebaseDatabaseId) : deps.getFirestore(app);
      const status = {
        configured: true,
        mode: "service_account_json",
        projectId: sa.project_id,
        databaseId: env.firebaseDatabaseId,
        message: "Firebase Admin initialised via FIREBASE_SERVICE_ACCOUNT_JSON."
      };
      logEvent("info", "Firebase Admin initialised", {
        mode: status.mode,
        projectId: status.projectId,
        databaseId: status.databaseId
      });
      return { app, db, status };
    } catch {
      return {
        app: null,
        db: null,
        status: buildInitError(
          env,
          "ADMIN_INIT_FAILED",
          "Firebase Admin failed to initialise with the supplied service account configuration.",
          "firebase_admin_init"
        )
      };
    }
  }
  if (hasCredsFile || hasAdcFlag) {
    const idError = checkConfiguredIdentifiers(env);
    if (idError) {
      return { app: null, db: null, status: idError };
    }
    if (hasCredsFile) {
      const credsPath = env.googleApplicationCredentials;
      if (!deps.fileExists(credsPath)) {
        return {
          app: null,
          db: null,
          status: buildInitError(
            env,
            "CREDENTIAL_FILE_NOT_FOUND",
            "Configured GOOGLE_APPLICATION_CREDENTIALS file could not be found.",
            "adc_validation"
          )
        };
      }
      const adcProjectId = readAdcCredentialProjectId(credsPath, deps);
      if (adcProjectId && (adcProjectId !== env.firebaseProjectId || env.clientFirebaseProjectId && adcProjectId !== env.clientFirebaseProjectId)) {
        return {
          app: null,
          db: null,
          status: buildInitError(
            env,
            "ADC_PROJECT_ID_MISMATCH",
            "ADC credential project ID does not match the configured Firebase project ID.",
            "adc_consistency"
          )
        };
      }
    }
    try {
      const app = deps.initializeApp({
        credential: deps.applicationDefault(),
        projectId: env.firebaseProjectId ?? void 0
      });
      const db = env.firebaseDatabaseId ? deps.getFirestore(app, env.firebaseDatabaseId) : deps.getFirestore(app);
      const status = {
        configured: true,
        mode: "application_default",
        projectId: env.firebaseProjectId,
        databaseId: env.firebaseDatabaseId,
        message: "Firebase Admin initialised via Google Cloud Application Default Credentials."
      };
      logEvent("info", "Firebase Admin initialised", {
        mode: status.mode,
        projectId: status.projectId,
        databaseId: status.databaseId
      });
      return { app, db, status };
    } catch {
      return {
        app: null,
        db: null,
        status: buildInitError(
          env,
          "ADC_INIT_FAILED",
          "Firebase Admin Application Default Credentials failed to initialise.",
          "firebase_admin_adc_init"
        )
      };
    }
  }
  return {
    app: null,
    db: null,
    status: {
      configured: false,
      mode: "not_configured",
      projectId: env.firebaseProjectId,
      databaseId: env.firebaseDatabaseId,
      message: "Set FIREBASE_SERVICE_ACCOUNT_JSON or ADC (GOOGLE_APPLICATION_CREDENTIALS / FIREBASE_USE_ADC=true) to enable server-side token verification and Admin Firestore access."
    }
  };
}
function initFirebaseAdminCached(env) {
  if (cachedStatus) return cachedStatus;
  const result = initializeFirebaseAdmin(env);
  cachedApp = result.app;
  cachedDb = result.db;
  cachedStatus = result.status;
  return cachedStatus;
}
function getFirebaseAdminStatus(env = loadServerEnv()) {
  return initFirebaseAdminCached(env);
}
function getAdminFirestore(env = loadServerEnv()) {
  const status = initFirebaseAdminCached(env);
  return status.configured ? cachedDb : null;
}
var FirebaseAdminNotConfiguredError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "FirebaseAdminNotConfiguredError";
  }
};
async function verifyFirebaseIdToken(idToken, env = loadServerEnv()) {
  const status = initFirebaseAdminCached(env);
  if (!status.configured || !cachedApp) {
    throw new FirebaseAdminNotConfiguredError(status.message);
  }
  return getAuth(cachedApp).verifyIdToken(idToken, true);
}
async function resolveServerRole(decoded, env = loadServerEnv()) {
  const email = typeof decoded.email === "string" ? decoded.email.trim().toLowerCase() : null;
  const emailVerified = decoded.email_verified === true;
  if (emailVerified && email && email === env.bootstrapAdminEmail) {
    return "admin";
  }
  const db = getAdminFirestore(env);
  if (!db) {
    return "student";
  }
  if (emailVerified) {
    const adminMarkerSnap = await db.doc(`admins/${decoded.uid}`).get();
    if (adminMarkerSnap.exists) {
      return "admin";
    }
  }
  const roleSnap = await db.doc(`userRoles/${decoded.uid}`).get();
  if (roleSnap.exists) {
    const rawRole = roleSnap.data()?.role;
    if (rawRole === "admin" && emailVerified) return "admin";
    if (rawRole === "reviewer" && emailVerified) return "reviewer";
    if (rawRole === "parent") return "parent";
    if (rawRole === "student") return "student";
  }
  return "student";
}

// server/lib/geminiClient.ts
import { GoogleGenAI } from "@google/genai";
var PAID_MODELS = /* @__PURE__ */ new Set([
  "gemini-4-carbon",
  "gemini-4-neon",
  "gemini-4-argon",
  "gemini-3-pro-image",
  "gemini-nano-banana-3",
  "gemini-3.1-flash-lite-image",
  "gemini-omni-1.2-flash",
  "genie-4",
  "lyria-4",
  "lyria-3.5",
  "lyria-3-clip-preview"
]);
var INSTALLED_GENAI_SDK_VERSION = "2.32.0";
function getGeminiFoundationStatus(env = loadServerEnv()) {
  const keyPresent = Boolean(env.geminiApiKey);
  const mode = env.geminiUseMock ? "mock_forced" : keyPresent ? "live_ready" : "key_missing";
  return {
    configured: keyPresent,
    mode,
    defaultModel: env.geminiModel,
    sdkVersion: INSTALLED_GENAI_SDK_VERSION,
    keyPresent,
    paidModelRequired: PAID_MODELS.has(env.geminiModel),
    note: mode === "mock_forced" ? "GEMINI_USE_MOCK=true \u2014 deterministic mock adapter active." : mode === "live_ready" ? "Server-side GEMINI_API_KEY detected; no live call executed during Phase 0A bootstrap." : "GEMINI_API_KEY is not configured in server secrets; mock fallback available for dev/tests."
  };
}

// server/middleware/auth.ts
var JWT_SHAPE_PATTERN = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
function extractBearerToken(authorizationHeader) {
  if (!authorizationHeader || typeof authorizationHeader !== "string") return null;
  const trimmed = authorizationHeader.trim();
  const match = /^Bearer\s+(\S+)$/i.exec(trimmed);
  if (!match) return null;
  const token = match[1];
  if (!JWT_SHAPE_PATTERN.test(token)) return null;
  return token;
}
function createAuthMiddleware(deps = {}) {
  const env = deps.env ?? loadServerEnv();
  const hasCustomVerifier = typeof deps.verifyToken === "function";
  const getStatus = deps.getStatus ?? (() => getFirebaseAdminStatus(env));
  const verifyToken = deps.verifyToken ?? ((token) => verifyFirebaseIdToken(token, env));
  const resolveRole = deps.resolveRole ?? ((decoded) => resolveServerRole(decoded, env));
  return async function requireAuthMiddleware(req, _res, next) {
    try {
      const token = extractBearerToken(req.headers.authorization);
      if (!token) {
        next(new ApiError(401, "UNAUTHENTICATED", "Valid Bearer authentication token is required."));
        return;
      }
      if (!hasCustomVerifier) {
        const status = getStatus();
        if (!status.configured) {
          next(
            new ApiError(
              503,
              "FIREBASE_ADMIN_NOT_CONFIGURED",
              "Server-side Firebase authentication is not configured yet."
            )
          );
          return;
        }
      }
      let decoded;
      try {
        decoded = await verifyToken(token);
      } catch (err) {
        if (err instanceof FirebaseAdminNotConfiguredError) {
          next(
            new ApiError(
              503,
              "FIREBASE_ADMIN_NOT_CONFIGURED",
              "Server-side Firebase authentication is not configured yet."
            )
          );
          return;
        }
        next(new ApiError(401, "INVALID_TOKEN", "Authentication token is invalid, expired, or revoked."));
        return;
      }
      if (!decoded || typeof decoded.uid !== "string" || !decoded.uid.trim()) {
        next(new ApiError(401, "INVALID_TOKEN", "Authentication token is missing required identity claims."));
        return;
      }
      const role = await resolveRole(decoded);
      const email = typeof decoded.email === "string" ? decoded.email.trim().toLowerCase() : null;
      const emailVerified = decoded.email_verified === true;
      req.serverAuth = {
        uid: decoded.uid,
        email,
        emailVerified,
        role,
        claims: {
          sub: decoded.sub,
          iss: decoded.iss,
          aud: decoded.aud,
          exp: decoded.exp,
          iat: decoded.iat
        }
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}
var requireAuth = createAuthMiddleware();
function requireVerifiedEmail(req, _res, next) {
  const auth = req.serverAuth;
  if (!auth) {
    next(new ApiError(401, "UNAUTHENTICATED", "Authentication required."));
    return;
  }
  if (!auth.emailVerified) {
    next(new ApiError(403, "EMAIL_NOT_VERIFIED", "A verified email address is required for this endpoint."));
    return;
  }
  next();
}
function requireRole(allowedRoles) {
  const allowedSet = new Set(allowedRoles);
  return function roleGuard(req, _res, next) {
    const auth = req.serverAuth;
    if (!auth) {
      next(new ApiError(401, "UNAUTHENTICATED", "Authentication required."));
      return;
    }
    if (!allowedSet.has(auth.role)) {
      next(new ApiError(403, "FORBIDDEN", "You do not have permission to access this resource."));
      return;
    }
    next();
  };
}
var requireReviewer = requireRole(["reviewer", "admin"]);
var requireAdmin = requireRole(["admin"]);

// server/routes/questionBank.ts
import express from "express";

// server/lib/questionBankAudit.ts
var HINT_LEAK_AUDIT_DECISIONS = [
  // ---- False Positives (3) ----
  {
    questionId: "p1_number_bonds_10_retention_1",
    hintField: "hintLadder.L2",
    classification: "false_positive",
    quarantine: false,
    rationale: 'Idiom/quantifier ("Do one small step at a time"): "one" modifies "step", not the canonical answer 1 for 9 + ? = 10.'
  },
  {
    questionId: "p6s_avg_g1",
    hintField: "hintLadder.L3",
    classification: "false_positive",
    quarantine: false,
    rationale: 'Divisor from stem word count ("Four bags" -> \xF7 4); extractStemNumbers() skipped the word "Four" and falsely flagged divisor 4 against answer 4.'
  },
  {
    questionId: "p4_fm_r1",
    hintField: "hintLadder.L3",
    classification: "false_positive",
    quarantine: false,
    rationale: 'Conditional decision rule ("Pick Yes if evenly divisible.") does not state whether 56 is divisible by 7.'
  },
  // ---- Ambiguous / Requires Human Review (5) ----
  {
    questionId: "p4_ang_g1",
    hintField: "hintLadder.L1",
    classification: "ambiguous_human_review",
    quarantine: true,
    rationale: 'Published item whose L1 names target option "Obtuse" alongside its angular range; paired with L3 ("90\xB0 < angle < 180\xB0"), it risks defeating classification recall. Quarantined pending reviewer wording check.'
  },
  {
    questionId: "p3_ang_g1",
    hintField: "hintLadder.L1",
    classification: "ambiguous_human_review",
    quarantine: true,
    rationale: 'States "A triangle has 3 straight sides" for answer 3 angles; while teaching side-angle correspondence, it directly gives the integer 3 in L1.'
  },
  {
    questionId: "p4_d3_t1",
    hintField: "hintLadder.L1",
    classification: "ambiguous_human_review",
    quarantine: true,
    rationale: 'States intermediate conversion "0.35 = 35/100" for canonical 7/20 (unsimplified form rejected by requireSimplified=true, yet skips the first conversion step in L1).'
  },
  {
    questionId: "p4_sym_g1",
    hintField: "hintLadder.L2",
    classification: "ambiguous_human_review",
    quarantine: true,
    rationale: 'Mentions "all 4 sides are equal" which refers to square edges rather than symmetry lines, but coincides with canonical answer 4 alongside "2 + 2 = ___ lines" in L3.'
  },
  {
    questionId: "p4_net_g1",
    hintField: "hintLadder.L0",
    classification: "ambiguous_human_review",
    quarantine: true,
    rationale: 'States "a square has 4 edges" in L0 (prior shape fact), but maps 1:1 to 4 triangular faces and item also leaks verbatim in L2.'
  },
  // ---- Genuine Answer Leakage (31 warnings across 27 questions) ----
  {
    questionId: "p5f_fm_i1",
    hintField: "hintLadder.L2",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Prints canonical answer 6 explicitly inside both multiple lists ("Compare 2, 4, 6 with 3, 6, 9.").'
  },
  {
    questionId: "p5f_fm_t1",
    hintField: "hintLadder.L2",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Prints canonical answer 12 explicitly inside list ("List 6, 12, 18 and see which is divisible by 4.").'
  },
  {
    questionId: "p1_2d_g2",
    hintField: "hintLadder.L1",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Verbatim reveal ("One edge is curved; the cut edge is straight.") gives away count 1 directly in L1.'
  },
  {
    questionId: "p2_3d_g1",
    hintField: "hintLadder.L0",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Analogy ("Think of a dice cube numbered 1 to 6.") gives away exact face count 6 at L0.'
  },
  {
    questionId: "p3_n10k_g1",
    hintField: "hintLadder.L3",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Numeric-input item lists exact canonical answer 700 among three candidates ("Write 700, 70, or 7?").'
  },
  {
    questionId: "p3_rf_i1",
    hintField: "hintLadder.L2",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Solves equation in L2 ("Add 3/6 + 1/6 = 4/6."), printing acceptedEquivalent "4/6" verbatim.'
  },
  {
    questionId: "p3_rf_i1",
    hintField: "hintLadder.L3",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Repeats acceptedEquivalent "4/6" and reveals exact divisor ("Simplify 4/6 by dividing top and bottom by 2.").'
  },
  {
    questionId: "p3_rf_t1",
    hintField: "hintLadder.L2",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Prints "6/12" (equal to canonical 1/2 and present in acceptedEquivalents) in symmetric whole-complement problem.'
  },
  {
    questionId: "p3_rf_t1",
    hintField: "hintLadder.L3",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Solves complement arithmetic ("Empty = 12/12 \u2212 6/12 = ___/12.") and repeats acceptedEquivalent 6/12.'
  },
  {
    questionId: "p3_ang_r1",
    hintField: "hintLadder.L2",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Spells out canonical answer ("Count all four corners.") for answer 4.'
  },
  {
    questionId: "p3_pp_i1",
    hintField: "hintLadder.L3",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Directly states "4 corners \u2192 ___ pairs." giving away 4 right before the blank.'
  },
  {
    questionId: "p3_bg_i1",
    hintField: "hintLadder.L3",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Prints the exact answer 10 as the step interval ("Check: 10, 20, 30, 40, 50!").'
  },
  {
    questionId: "p3_bg_r1",
    hintField: "hintLadder.L1",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Prints the entire sequence including canonical answer 24 in L1 ("4, 8, 12, 16, 20, 24.").'
  },
  {
    questionId: "p4_d3_i1",
    hintField: "hintLadder.L3",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Prints computed numerator 28 verbatim ("28/100 = 0.___.") for canonical 0.28.'
  },
  {
    questionId: "p4_das_r1",
    hintField: "hintLadder.L2",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Prints canonical answer ("100 hundredths = 1 whole.") directly in L2.'
  },
  {
    questionId: "p4_apc_r1",
    hintField: "hintLadder.L2",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Prints exact multiplication answer ("Check 6\xD76=36, 7\xD77=49.") for side length 7.'
  },
  {
    questionId: "p4_sym_r1",
    hintField: "hintLadder.L3",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'L3 literally consists of the canonical answer ("2 lines.").'
  },
  {
    questionId: "p4_net_g1",
    hintField: "hintLadder.L2",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Verbatim answer reveal ("All 4 triangles meet at the top apex.") for canonical 4.'
  },
  {
    questionId: "p4_net_r1",
    hintField: "hintLadder.L1",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Directly states "Each of the 3 edges ... holds 1 rectangular side" for answer 3.'
  },
  {
    questionId: "p4_net_r1",
    hintField: "hintLadder.L3",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Verbatim answer reveal ("3 rectangles + 2 triangles = 5 faces total.") for answer 3.'
  },
  {
    questionId: "p5f_ef_t1",
    hintField: "hintLadder.L3",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Direct equivalent phrase leak ("Is 6 half of 12?") for simplest fraction 1/2.'
  },
  {
    questionId: "p5f_mi_t1",
    hintField: "hintLadder.L3",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Verbatim answer reveal ("Check: 3 full cakes = 6 halves.") for answer 3.'
  },
  {
    questionId: "p5f_tm_r1",
    hintField: "hintLadder.L3",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Verbatim answer reveal ("Think: 7 hours after noon.") for answer 7.'
  },
  {
    questionId: "p5f_rs_r1",
    hintField: "hintLadder.L3",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Explicit count reveal ("A rectangle has 4 sides and 4 corners.") for 4 right angles.'
  },
  {
    questionId: "p6f_fd_i1",
    hintField: "hintLadder.L1",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Solves division into exact mixed equivalent ("3/2 = 1 whole and 1/2.") for decimal 1.5.'
  },
  {
    questionId: "p6f_fd_t1",
    hintField: "hintLadder.L1",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Solves division into exact mixed equivalent ("1 whole and 1/4") for decimal 1.25.'
  },
  {
    questionId: "p6f_fo_g2",
    hintField: "hintLadder.L3",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Verbatim answer reveal ("Check: 8 quarters make 2 wholes.") for answer 8.'
  },
  {
    questionId: "p6f_fo_t1",
    hintField: "hintLadder.L3",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Verbatim answer reveal ("Check: 10 half-litres = 5 litres.") for answer 10.'
  },
  {
    questionId: "p6f_dmd_t1",
    hintField: "hintLadder.L2",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Prints exact acceptedEquivalent "1.50" in intermediate subtraction ("with 1.50 left").'
  },
  {
    questionId: "p6f_dmd_t1",
    hintField: "hintLadder.L3",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Prints "1.50" verbatim AND completes the second division step ("1.50 \xF7 3 = 0.50.").'
  },
  {
    questionId: "p6f_rst_r1",
    hintField: "hintLadder.L3",
    classification: "genuine_leak",
    quarantine: true,
    rationale: 'Verbatim answer reveal ("Notice the angles are close to 60\xB0.") for canonical 60.'
  }
];
var DECISION_BY_KEY = new Map(
  HINT_LEAK_AUDIT_DECISIONS.map((d) => [`${d.questionId}::${d.hintField}`, d])
);
function lookupHintAuditDecision(questionId, hintField) {
  return DECISION_BY_KEY.get(`${questionId}::${hintField}`);
}
var PLACEHOLDER_HINT_AUDIT_ENTRIES = [
  {
    questionId: "p1_nb_i1",
    objectiveId: "p1_number_bonds_10",
    approvalStatus: "approved_published",
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: "L0\u2013L3 scaffold cleanly moves from part-whole prompt to subtraction template without leaking 2."
  },
  {
    questionId: "p1_add20_i1",
    objectiveId: "p1_add_sub_20",
    approvalStatus: "in_review",
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: "L0\u2013L3 bridge-to-10 scaffold is sound; objective remains in_review."
  },
  {
    questionId: "p2_pv_i1",
    objectiveId: "p2_place_value_1000",
    approvalStatus: "approved_published",
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: "L0\u2013L3 guide column counting from right to left without leaking 700."
  },
  {
    questionId: "p2_frac_i1",
    objectiveId: "p2_fraction_parts",
    approvalStatus: "approved_published",
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: "L0\u2013L3 guard against used-vs-left confusion without revealing 3/5."
  },
  {
    questionId: "p3_eq_i1",
    objectiveId: "p3_equiv_fractions",
    approvalStatus: "approved_published",
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: "L0\u2013L3 cue common factor division without revealing factor 2 or 2/5."
  },
  {
    questionId: "p3_ap_i1",
    objectiveId: "p3_area_perimeter",
    approvalStatus: "approved_published",
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: "L0\u2013L3 distinguish area from perimeter cleanly without revealing 36."
  },
  {
    questionId: "p4_uf_i1",
    objectiveId: "p4_unlike_fractions",
    approvalStatus: "approved_published",
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: "L0\u2013L3 cue numerator scaling without revealing 2 or 1/2."
  },
  {
    questionId: "p4_ang_i1",
    objectiveId: "p4_angles_turns",
    approvalStatus: "approved_published",
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: "L0\u2013L3 cue compass quarter-turn counting without revealing 2 turns or 180."
  },
  {
    questionId: "p5s_bm_i1",
    objectiveId: "p5s_bar_model_fractions",
    approvalStatus: "approved_published",
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: "L0\u2013L3 align remaining ml to unshaded units cleanly without revealing 750."
  },
  {
    questionId: "p5s_rat_i1",
    objectiveId: "p5s_ratio_basics",
    approvalStatus: "in_review",
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: true,
    reviewNote: "Hints safe, but item is quarantined due to P5 Standard -> P6 Standard syllabus mapping alert."
  },
  {
    questionId: "p5s_pct_i1",
    objectiveId: "p5s_percentage_qty",
    approvalStatus: "approved_published",
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: "L0\u2013L3 teach 10% + 5% decomposition without revealing 30."
  },
  {
    questionId: "p5f_equiv_frac_ops__p5f_ef_i1",
    objectiveId: "p5f_equiv_frac_ops",
    approvalStatus: "approved_published",
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: "L0\u2013L3 cue scaling quarters to eighths without leaking 6/8 or 5/8."
  },
  {
    questionId: "p5f_pa_i1",
    objectiveId: "p5f_perimeter_area_simple",
    approvalStatus: "draft",
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: "L0\u2013L3 scaffold perimeter without leaking 22; objective remains draft."
  },
  {
    questionId: "p6s_alg_i1",
    objectiveId: "p6s_algebra_intro",
    approvalStatus: "approved_published",
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: true,
    reviewNote: 'L3 ("Expression structure: (2 \xD7 unknown) + extra.") is heavy algebraic templating close to 2k + 4; safe only when adaptive engine demotes hint-assisted attempts from independent mastery, flagged for reviewer policy confirmation.'
  },
  {
    questionId: "p6s_frp_i1",
    objectiveId: "p6s_frp_connect",
    approvalStatus: "changes_requested",
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: "L0\u2013L3 scaffold ratio from 100% complement cleanly; objective remains changes_requested."
  },
  {
    questionId: "p6f_pd_i1",
    objectiveId: "p6f_percent_discount",
    approvalStatus: "in_review",
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: "L0\u2013L3 link 50% discount to halving without leaking 10; objective remains in_review."
  }
];
var NEAR_DUPLICATE_AUDIT_DECISIONS = [
  {
    pairQuestionIds: ["p3_rf_r1", "p5f_equiv_frac_ops__p5f_ef_i1"],
    sharedNormalizedStem: "find 3/4 1/8",
    canonicalAnswer: "5/8",
    decision: "preserve_both_distinct_cohorts",
    rationale: "p3_rf_r1 is a P3 Core retention check (moe25_p3_frac_2, unpublished in_review) whereas p5f_equiv_frac_ops__p5f_ef_i1 is a P5 Foundation independent check (moe25_p5f_frac_4, approved_published) revisiting related fractions for Foundation learners. Preserve both records and schedule optional P5F story variation in Phase 2."
  }
];
function applyAuditClassifications(questionId, issues) {
  return issues.map((issue) => {
    if (issue.code !== "HINT_ANSWER_LEAK_WARNING") {
      return issue;
    }
    const decision = lookupHintAuditDecision(questionId, issue.field);
    if (decision) {
      return {
        ...issue,
        auditClassification: decision.classification,
        auditRationale: decision.rationale
      };
    }
    return {
      ...issue,
      auditClassification: "ambiguous_human_review",
      auditRationale: "Unclassified hint leak warning detected; held for human curriculum review before publication."
    };
  });
}
function resolveQuarantineAndPublication(params) {
  const { questionId, basePublicationStatus, baseIsActive, contentOrigin, issues } = params;
  const hasLegacyMappingAlert = contentOrigin === "legacy_demo_needs_remapping" || issues.some((i) => i.code === "LEGACY_DEMO_NEEDS_REMAPPING" || i.code === "COHORT_SYLLABUS_MISMATCH");
  const leakIssues = issues.filter((i) => i.code === "HINT_ANSWER_LEAK_WARNING");
  const hasGenuineLeak = leakIssues.some((i) => i.auditClassification === "genuine_leak");
  const hasAmbiguousReview = leakIssues.some(
    (i) => i.auditClassification === "ambiguous_human_review"
  );
  const placeholderFlagged = PLACEHOLDER_HINT_AUDIT_ENTRIES.some(
    (p) => p.questionId === questionId && p.requiresHumanReview
  );
  if (hasGenuineLeak) {
    return {
      publicationStatus: "unpublished_draft",
      isActive: false,
      quarantineStatus: "quarantined_hint_leak",
      quarantineReason: "Quarantined due to confirmed L0\u2013L3 hint answer leakage; withheld from students until hints are rewritten and re-verified.",
      requiresHumanReview: true
    };
  }
  if (hasLegacyMappingAlert) {
    return {
      publicationStatus: "unpublished_draft",
      isActive: false,
      quarantineStatus: "quarantined_legacy_mapping",
      quarantineReason: "Quarantined pending authoritative P6 Standard syllabus remapping verification (p5s_ratio_basics).",
      requiresHumanReview: true
    };
  }
  if (hasAmbiguousReview) {
    return {
      publicationStatus: "unpublished_draft",
      isActive: false,
      quarantineStatus: "quarantined_human_review",
      quarantineReason: "Quarantined pending human reviewer decision on ambiguous L0\u2013L3 hint wording.",
      requiresHumanReview: true
    };
  }
  return {
    publicationStatus: basePublicationStatus,
    isActive: baseIsActive,
    quarantineStatus: "none",
    quarantineReason: null,
    requiresHumanReview: placeholderFlagged
  };
}

// server/lib/questionBankMigration.ts
import crypto3 from "node:crypto";

// server/data/curriculumMeta.ts
var DEFAULT_VEC = (n, s, a, r, c, re, l, sc, t2) => ({
  numberComplexity: n,
  steps: s,
  abstraction: a,
  representation: r,
  contextFamiliarity: c,
  reasoningDemand: re,
  languageLoad: l,
  scaffolding: sc,
  transferDemand: t2
});
function defaultTopicForStrand(strand) {
  switch (strand) {
    case "Whole Numbers":
      return "Numbers to 1000 & Operations";
    case "Fractions & Decimals":
      return "Fractions & Equivalence";
    case "Ratio & Percentage":
      return "Proportional Reasoning";
    case "Measurement & Geometry":
      return "Shapes, Space & Angles";
    case "Data Analysis":
      return "Interpreting Data";
    case "Algebra":
      return "Algebraic Thinking";
  }
}
var OBJECTIVE_ENRICHMENTS = {
  p1_number_bonds_10: {
    topic: "Addition & Subtraction Within 10",
    subtopic: "Part\u2013whole number bonds",
    knowledgeComponents: ["A whole can be partitioned into two parts", "Commutative pairs preserve the whole"],
    skills: ["Identify missing addend to 10", "Use ten-frame visualization"],
    observableCompetency: "Find missing parts of 10 in everyday contexts without counting on errors.",
    slpDimensions: ["conceptual_understanding", "knowledge_retrieval", "representation_skills"],
    difficultyVector: DEFAULT_VEC(1, 1, 1, 1, 1, 1, 1, 2, 1),
    guidedCanonical: "6",
    guidedInteraction: "numeric_input",
    guidedHints: {
      L0: "Check which number is the whole and which part you already know.",
      L1: "Pairs that make 10 fill an entire ten-frame with no empty spaces left.",
      L2: "Count up calmly from the known part until you reach the whole.",
      L3: "Picture the equation: known part + [ ___ ] = whole.",
      L4: "Parallel example: 3 + ? = 10. Counting up from 3 gives 7 empty boxes on the ten-frame."
    },
    indCanonical: "2",
    indInteraction: "numeric_input",
    indUnit: "buns",
    indHints: {
      L0: "Remember to read whether the question asks for a part or the whole.",
      L1: "The tray holds the whole amount; the pandan buns are one part.",
      L2: "Subtract the known part from the whole tray.",
      L3: "Set it up as: total buns \u2212 pandan buns = [ ___ ].",
      L4: "Parallel example: 10 apples with 6 red leaves 10 \u2212 6 = 4 green apples."
    },
    transferPrompt: "A bookmark strip has 10 circles. 3 circles are painted teal and the rest are plain. How many circles are plain?",
    transferAnswer: "7",
    transferInteraction: "numeric_input",
    transferUnit: "circles",
    transferSolution: "10 \u2212 3 = 7 plain circles.",
    transferTakeaway: "Part\u2013whole thinking works identically for buns, stickers, or painted circles.",
    retentionPrompt: "What number pairs with 9 to make 10?",
    retentionAnswer: "1",
    retentionInteraction: "numeric_input",
    retentionSolution: "9 + 1 = 10."
  },
  p1_add_sub_20: {
    topic: "Addition & Subtraction Within 20",
    subtopic: "Make-10 bridging strategy",
    knowledgeComponents: ["Decomposition of single digits", "Bridging across 10"],
    skills: ["Split the second addend to complete 10", "Add remaining ones to 10"],
    observableCompetency: "Add two single-digit numbers crossing 10 using a make-10 split.",
    slpDimensions: ["procedural_fluency", "strategy_selection", "knowledge_retrieval"],
    difficultyVector: DEFAULT_VEC(1, 2, 1, 2, 1, 2, 1, 2, 1),
    guidedCanonical: "14",
    guidedInteraction: "numeric_input",
    guidedHints: {
      L0: "Start by thinking how much the first number needs to reach 10.",
      L1: "Making 10 turns a tricky sum into an easy 10-plus fact.",
      L2: "Split the second number into two small parts: one to finish 10, and the leftover part.",
      L3: "Write it as (first + part to make 10) + [ leftover ].",
      L4: "Parallel example: 9 + 5 -> split 5 into 1 and 4 -> (9 + 1) + 4 = 10 + 4 = 14."
    },
    indCanonical: "13",
    indInteraction: "numeric_input",
    indUnit: "marbles",
    indHints: {
      L0: "Try bridging through 10 rather than counting one by one.",
      L1: "Find the partner of the first number that makes 10.",
      L2: "Take that amount from the second number and see what remains.",
      L3: "10 + [ remaining part ] gives your total.",
      L4: "Parallel example: 8 + 4 -> (8 + 2) + 2 = 12."
    },
    transferPrompt: "There are 9 pencils in a cup and 7 more on the desk. Use make-10 to find the total number of pencils.",
    transferAnswer: "16",
    transferInteraction: "numeric_input",
    transferUnit: "pencils",
    transferSolution: "9 + 1 = 10, and 7 \u2212 1 = 6 left, so 10 + 6 = 16.",
    transferTakeaway: "Filling 10 first keeps larger sums calm and reliable.",
    retentionPrompt: "What is 8 + 5?",
    retentionAnswer: "13",
    retentionInteraction: "numeric_input",
    retentionSolution: "8 + 2 = 10, plus 3 left = 13."
  },
  p2_place_value_1000: {
    topic: "Numbers to 1000",
    subtopic: "Place value & zero placeholder",
    knowledgeComponents: ["Positional weight of hundreds, tens, ones", "Zero holds empty place-value columns"],
    skills: ["Write 3-digit numbers from words/disks", "Distinguish face value from place value"],
    observableCompetency: "Represent and interpret 3-digit numbers including zero placeholders.",
    slpDimensions: ["conceptual_understanding", "representation_skills", "knowledge_retrieval"],
    difficultyVector: DEFAULT_VEC(2, 1, 2, 2, 1, 1, 1, 2, 1),
    guidedCanonical: "609",
    guidedInteraction: "numeric_input",
    guidedHints: {
      L0: "Draw three empty slots for Hundreds, Tens, and Ones.",
      L1: "Every empty column in the middle still needs a placeholder digit.",
      L2: "Put each stated count directly into its matching column from left to right.",
      L3: "Format: [ H ][ T ][ O ] \u2014 keep the middle slot filled.",
      L4: "Parallel example: 4 hundreds, 0 tens, 5 ones is written as 405, not 45."
    },
    indCanonical: "700",
    indInteraction: "numeric_input",
    indHints: {
      L0: "Notice which column the digit sits in, counting from the right.",
      L1: "A digit\u2019s value depends on its place (hundreds, tens, or ones), not only its face.",
      L2: "Read the leftmost column name in a 3-digit number.",
      L3: "Value = digit \xD7 [ place value ].",
      L4: "Parallel example: in 538, the digit 5 stands for 5 hundreds = 500."
    },
    transferPrompt: "What number is 40 more than 305?",
    transferAnswer: "345",
    transferInteraction: "numeric_input",
    transferSolution: "305 has 0 tens. Adding 4 tens gives 345.",
    transferTakeaway: "Adding tens changes only the middle digit when no regrouping occurs.",
    retentionPrompt: "Write the number for 5 hundreds, 0 tens, and 4 ones.",
    retentionAnswer: "504",
    retentionInteraction: "numeric_input",
    retentionSolution: "5 in hundreds, 0 in tens, 4 in ones gives 504."
  },
  p2_fraction_parts: {
    topic: "Fractions of a Whole",
    subtopic: "Equal parts & unit fractions",
    knowledgeComponents: ["Equal-sized parts define valid fractions", "More equal cuts create smaller individual parts"],
    skills: ["Compare unit fractions visually", "Find remaining fraction of a whole"],
    observableCompetency: "Compare unit fractions and compute remaining fractions from contextual wholes.",
    slpDimensions: ["conceptual_understanding", "representation_skills", "problem_interpretation"],
    difficultyVector: DEFAULT_VEC(1, 1, 2, 2, 1, 2, 2, 2, 1),
    guidedCanonical: "1/3",
    guidedInteraction: "single_choice",
    guidedAllowEquiv: false,
    guidedHints: {
      L0: "Imagine two identical waffles of the exact same size.",
      L1: "Sharing the same whole among more people makes each single piece smaller.",
      L2: "Compare the denominators carefully when the numerators match.",
      L3: "Fewer equal slices means a [ larger / smaller ] slice size.",
      L4: "Parallel example: 1/2 of a strip is wider than 1/4 of the exact same strip."
    },
    indCanonical: "3/5",
    indInteraction: "fraction_input",
    indAllowEquiv: true,
    indHints: {
      L0: "Check whether the prompt asks for the ribbon used or the ribbon left.",
      L1: "The denominator stays the total equal parts in the whole ribbon.",
      L2: "Subtract the used pieces from the total pieces to find the numerator.",
      L3: "Remaining fraction = [ ___ ] / total pieces.",
      L4: "Parallel example: 1 of 4 equal pieces used leaves 3/4 remaining."
    },
    transferPrompt: "A chocolate bar has 8 equal squares. Kai eats 5 squares. What fraction of the chocolate bar is left?",
    transferAnswer: "3/8",
    transferInteraction: "fraction_input",
    transferSolution: "8 \u2212 5 = 3 squares left out of 8, so 3/8.",
    transferTakeaway: "Always verify the denominator is the total parts in 1 whole.",
    retentionPrompt: "A pizza has 6 equal slices. You share 2 slices. What fraction of the pizza remains?",
    retentionAnswer: "4/6",
    retentionInteraction: "fraction_input",
    retentionSolution: "6 \u2212 2 = 4 slices left out of 6 (4/6, equivalent to 2/3)."
  },
  p3_equiv_fractions: {
    topic: "Equivalent Fractions",
    subtopic: "Generating & simplifying equivalent fractions",
    knowledgeComponents: ["Scaling numerator & denominator by the same factor preserves value", "Simplest form has GCD 1"],
    skills: ["Generate equivalent fractions", "Simplify fractions using common factors"],
    observableCompetency: "Produce and recognize equivalent fractions using multiplication or division.",
    slpDimensions: ["conceptual_understanding", "procedural_fluency", "representation_skills"],
    difficultyVector: DEFAULT_VEC(2, 1, 2, 2, 2, 2, 1, 2, 2),
    guidedCanonical: "6/8",
    guidedInteraction: "single_choice",
    guidedAllowEquiv: true,
    guidedHints: {
      L0: "Notice that adding the same number changes a fraction\u2019s size.",
      L1: "Equivalent fractions come from multiplying or dividing BOTH top and bottom by the same factor.",
      L2: "Check whether the top and bottom of each option share the same multiplier.",
      L3: "Try scaling both numerator and denominator by the same small whole number: (top \xD7 k) / (bottom \xD7 k).",
      L4: "Parallel example: 1/3 scaled by 2 gives (1\xD72)/(3\xD72) = 2/6, not 3/5."
    },
    indCanonical: "2/5",
    indInteraction: "fraction_input",
    indAllowEquiv: true,
    indRequireSimplified: true,
    indHints: {
      L0: "Look for a whole number greater than 1 that divides evenly into both parts.",
      L1: "Divide both numerator and denominator by the exact same factor.",
      L2: "Test small even divisors first, then verify no common factor remains.",
      L3: "Simplified = (numerator \xF7 factor) / [ denominator \xF7 factor ].",
      L4: "Parallel example: 6/8 divided by 2 on top and bottom simplifies to 3/4."
    },
    transferPrompt: "Write a fraction equivalent to 2/3 with a denominator of 12.",
    transferAnswer: "8/12",
    transferInteraction: "fraction_input",
    transferSolution: "3 \xD7 4 = 12, so multiply numerator 2 \xD7 4 = 8 to get 8/12.",
    transferTakeaway: "When the denominator grows by a factor, the numerator grows by the exact same factor.",
    retentionPrompt: "Express 6/9 in its simplest form.",
    retentionAnswer: "2/3",
    retentionInteraction: "fraction_input",
    retentionSolution: "Divide top and bottom by 3: 6/9 = 2/3."
  },
  p3_area_perimeter: {
    topic: "Area & Perimeter",
    subtopic: "Rectangles & squares",
    knowledgeComponents: ["Perimeter is 1D boundary length", "Area is 2D unit-square coverage"],
    skills: ["Compute perimeter from length and breadth", "Compute area with correct square units"],
    observableCompetency: "Distinguish and calculate area and perimeter in real-world rectangular contexts.",
    slpDimensions: ["conceptual_understanding", "problem_interpretation", "representation_skills"],
    difficultyVector: DEFAULT_VEC(2, 2, 2, 2, 2, 2, 2, 2, 2),
    guidedCanonical: "26",
    guidedInteraction: "numeric_input",
    guidedUnit: "cm",
    guidedHints: {
      L0: "Ask yourself: is the question asking for the outside fence or the inside space?",
      L1: "A rectangle has four sides altogether \u2014 two matching lengths and two matching breadths.",
      L2: "Add all four outside sides together, or double the sum of length and breadth.",
      L3: "Perimeter = 2 \xD7 (length + breadth) = [ ___ ] cm.",
      L4: "Parallel example: a 6 cm by 4 cm card has perimeter 2 \xD7 (6 + 4) = 20 cm."
    },
    indCanonical: "36",
    indInteraction: "numeric_input",
    indUnit: "cm\xB2",
    indHints: {
      L0: 'Notice the word "area" and the square unit cm\xB2.',
      L1: "Area counts rows of unit squares covering the flat inside surface.",
      L2: "Multiply the length of one side by the breadth (for a square, side \xD7 side).",
      L3: "Area = side \xD7 side = [ ___ ] cm\xB2.",
      L4: "Parallel example: a 5 cm square tile has area 5 \xD7 5 = 25 cm\xB2."
    },
    transferPrompt: "A rectangular notice board is 9 m long and 3 m wide. What is its perimeter in metres?",
    transferAnswer: "24",
    transferInteraction: "numeric_input",
    transferUnit: "m",
    transferSolution: "Perimeter = 9 + 3 + 9 + 3 = 24 m.",
    transferTakeaway: "Trace all four sides before adding so you do not stop halfway.",
    retentionPrompt: "A rectangle is 7 cm long and 4 cm wide. What is its area in cm\xB2?",
    retentionAnswer: "28",
    retentionInteraction: "numeric_input",
    retentionUnit: "cm\xB2",
    retentionSolution: "Area = 7 \xD7 4 = 28 cm\xB2."
  },
  p4_unlike_fractions: {
    topic: "Addition & Subtraction of Unlike Fractions",
    subtopic: "Related denominators",
    knowledgeComponents: ["Only like-sized parts can be added/subtracted", "Denominators never add together"],
    skills: ["Convert to a common denominator", "Combine numerators and simplify"],
    observableCompetency: "Add and subtract unlike fractions accurately using equivalent fractions.",
    slpDimensions: ["conceptual_understanding", "procedural_fluency", "strategy_selection", "self_monitoring"],
    difficultyVector: DEFAULT_VEC(2, 2, 2, 2, 2, 2, 2, 2, 2),
    guidedCanonical: "3/4",
    guidedInteraction: "fraction_input",
    guidedAllowEquiv: true,
    guidedHints: {
      L0: "Remember to estimate first: should the answer be larger or smaller than the bigger piece?",
      L1: "We can only add fractions once both pieces share the exact same denominator.",
      L2: "Convert the fraction with the smaller denominator into an equivalent fraction matching the larger one.",
      L3: "Rewrite the sum with matching bottoms: [ ? ] / [ common ] + [ ? ] / [ common ].",
      L4: "Parallel example: 1/3 + 1/6 -> convert 1/3 to 2/6 -> 2/6 + 1/6 = 3/6 = 1/2."
    },
    indCanonical: "1/2",
    indInteraction: "fraction_input",
    indAllowEquiv: true,
    indHints: {
      L0: "Check the operation sign and make both denominators match before subtracting.",
      L1: "Scale BOTH the numerator and denominator when converting thirds to sixths.",
      L2: "Subtract only the numerators while keeping the common denominator.",
      L3: "Now compute: (5 \u2212 [ scaled numerator ]) / common denominator.",
      L4: "Parallel example: 7/8 \u2212 1/4 -> 7/8 \u2212 2/8 = 5/8."
    },
    transferPrompt: "Tessa drinks 2/5 litre of water in the morning and 3/10 litre in the afternoon. How many litres did she drink altogether?",
    transferAnswer: "7/10",
    transferInteraction: "fraction_input",
    transferUnit: "L",
    transferSolution: "2/5 = 4/10, and 4/10 + 3/10 = 7/10 litre.",
    transferTakeaway: "Benchmarking against 1/2 helps catch denominator-adding errors fast.",
    retentionPrompt: "What is 1/2 + 3/8?",
    retentionAnswer: "7/8",
    retentionInteraction: "fraction_input",
    retentionSolution: "1/2 = 4/8, and 4/8 + 3/8 = 7/8."
  },
  p4_angles_turns: {
    topic: "Angles & Turns",
    subtopic: "Acute, right, obtuse & compass turns",
    knowledgeComponents: ["Right angle equals 90\xB0 quarter-turn", "Straight angle equals 180\xB0 half-turn"],
    skills: ["Classify angles against 90\xB0 and 180\xB0 benchmarks", "Convert compass turns to degrees"],
    observableCompetency: "Identify angle types and determine degree measures of quarter- and half-turns.",
    slpDimensions: ["conceptual_understanding", "representation_skills", "logical_reasoning"],
    difficultyVector: DEFAULT_VEC(2, 1, 2, 2, 2, 2, 1, 2, 2),
    guidedCanonical: "Obtuse",
    guidedInteraction: "single_choice",
    guidedHints: {
      L0: "Benchmark the given angle against a square corner.",
      L1: "Acute angles are sharper than a right angle; obtuse angles are wider than a right angle but less than a straight line.",
      L2: "Compare whether the angle sits below 90\xB0 or between 90\xB0 and 180\xB0.",
      L3: "Since 90\xB0 < angle < 180\xB0, select the matching category.",
      L4: "Parallel example: 60\xB0 is acute; 150\xB0 is obtuse because it sits between 90\xB0 and 180\xB0."
    },
    indCanonical: "180",
    indInteraction: "numeric_input",
    indUnit: "\xB0",
    indHints: {
      L0: "Trace the compass directions clockwise starting from North.",
      L1: "Each quarter-turn (e.g., North to East) equals one right angle.",
      L2: "Count how many quarter-turns lie between North and South.",
      L3: "Multiply the number of quarter-turns by 90\xB0.",
      L4: "Parallel example: East to West is 2 quarter-turns = 180\xB0."
    },
    transferPrompt: "You are facing East and turn 1 right angle clockwise. How many degrees is that turn?",
    transferAnswer: "90",
    transferInteraction: "numeric_input",
    transferUnit: "\xB0",
    transferSolution: "1 right angle = 90\xB0 (you end up facing South).",
    transferTakeaway: "Visualizing a clock face or compass rose anchors angle size reliably.",
    retentionPrompt: "How many degrees are in 2 right angles?",
    retentionAnswer: "180",
    retentionInteraction: "numeric_input",
    retentionUnit: "\xB0",
    retentionSolution: "2 \xD7 90\xB0 = 180\xB0."
  },
  p5s_bar_model_fractions: {
    topic: "Fraction Word Problems",
    subtopic: "Remainder bar model (unit method)",
    knowledgeComponents: ["Bar units correspond strictly to named quantities", "Remaining fraction equals 1 \u2212 used fraction"],
    skills: ["Draw part\u2013whole bar model", "Compute 1 unit value then scale to whole"],
    observableCompetency: "Solve multi-step fraction remainder problems using the unit method.",
    slpDimensions: ["problem_interpretation", "representation_skills", "multi_step_problem_solving", "strategy_selection"],
    difficultyVector: DEFAULT_VEC(3, 3, 2, 3, 2, 3, 3, 2, 3),
    guidedCanonical: "56",
    guidedInteraction: "numeric_input",
    guidedUnit: "SGD",
    guidedHints: {
      L0: 'Circle which words match the given dollar amount: "used" or "left"?',
      L1: "Only divide a known dollar amount by the exact number of equal units it represents.",
      L2: "Find the unshaded (remaining) units first by subtracting shaded units from the total units.",
      L3: "Remaining units = [ ___ ]. Find 1 unit = amount left \xF7 remaining units, then scale to all units.",
      L4: "Parallel example: spent 2/5 and had $18 left -> 3 remaining units = $18 -> 1 unit = $6 -> 5 units = $30."
    },
    indCanonical: "750",
    indInteraction: "numeric_input",
    indUnit: "ml",
    indHints: {
      L0: "Match the remaining millilitres to the unshaded boxes of the bar model.",
      L1: "The denominator shows total units; subtract the poured-out numerator to find remaining units.",
      L2: "Divide the remaining amount by the remaining units to find 1 unit.",
      L3: "Total volume = total units \xD7 [ value of 1 unit ].",
      L4: "Parallel example: poured 1/4, 300 ml left -> 3 units = 300 ml -> 1 unit = 100 ml -> 4 units = 400 ml."
    },
    transferPrompt: "Siti read 1/4 of a storybook and had 90 pages left to read. How many pages are in the whole book?",
    transferAnswer: "120",
    transferInteraction: "numeric_input",
    transferUnit: "pages",
    transferSolution: "3 remaining units = 90 pages -> 1 unit = 30 pages -> 4 units = 120 pages.",
    transferTakeaway: "Label both shaded and unshaded brackets before dividing.",
    retentionPrompt: "After spending 1/3 of his money, Amir had $24 left. How much did he have at first?",
    retentionAnswer: "36",
    retentionInteraction: "numeric_input",
    retentionUnit: "SGD",
    retentionSolution: "2 units = $24 -> 1 unit = $12 -> 3 units = $36."
  },
  p5s_ratio_basics: {
    topic: "Ratio",
    subtopic: "Order, unit scaling & simplification",
    knowledgeComponents: ["Ratio order binds strictly to named groups", "Simplest ratio shares GCD 1"],
    skills: ["Match known count to correct ratio term", "Simplify ratios completely"],
    observableCompetency: "Solve proportional ratio problems and simplify ratios to lowest terms.",
    slpDimensions: ["problem_interpretation", "procedural_fluency", "strategy_selection", "logical_reasoning"],
    difficultyVector: DEFAULT_VEC(3, 2, 2, 2, 2, 3, 2, 2, 2),
    guidedCanonical: "12",
    guidedInteraction: "numeric_input",
    guidedHints: {
      L0: "Write the first letter of each group directly above its ratio number.",
      L1: "Make sure the given count aligns with the correct side of the ratio.",
      L2: "Find the value of 1 ratio unit using the group whose count you know.",
      L3: "Then multiply 1 unit by the target group\u2019s unit count: [ ___ ] units \xD7 [ 1 unit ].",
      L4: "Parallel example: dogs : cats = 2 : 5, with 15 cats -> 5 units = 15 -> 1 unit = 3 -> 2 units = 6 dogs."
    },
    indCanonical: "2:3",
    indInteraction: "numeric_input",
    indRequireSimplified: true,
    indHints: {
      L0: "Check if both numbers in the ratio can be divided evenly by a common factor.",
      L1: "A ratio in simplest form has no shared factor greater than 1.",
      L2: "Try dividing by the largest common factor rather than stopping after dividing by 2.",
      L3: "Keep the original order: smaller : larger in lowest terms.",
      L4: "Parallel example: 10 : 15 divided by 5 simplifies to 2 : 3."
    },
    transferPrompt: "The ratio of red beads to blue beads is 3 : 5. If there are 18 red beads, how many blue beads are there?",
    transferAnswer: "30",
    transferInteraction: "numeric_input",
    transferUnit: "beads",
    transferSolution: "3 units = 18 -> 1 unit = 6 -> 5 units = 30 blue beads.",
    transferTakeaway: "Always label words above ratio numbers to prevent swapping.",
    retentionPrompt: "Simplify 8 : 12 to its simplest form.",
    retentionAnswer: "2:3",
    retentionInteraction: "numeric_input",
    retentionSolution: "Divide both terms by 4 to get 2 : 3."
  },
  p5s_percentage_qty: {
    topic: "Percentage",
    subtopic: "Benchmark percentages of a quantity",
    knowledgeComponents: ["Per cent means out of every 100", "100% represents the whole quantity"],
    skills: ["Convert benchmark % to fractions", "Calculate % of whole quantities"],
    observableCompetency: "Find percentage parts of everyday Singapore dollar and quantity wholes.",
    slpDimensions: ["conceptual_understanding", "procedural_fluency", "strategy_selection"],
    difficultyVector: DEFAULT_VEC(3, 2, 2, 3, 2, 2, 2, 2, 2),
    guidedCanonical: "30",
    guidedInteraction: "numeric_input",
    guidedHints: {
      L0: "Does the percent equal a fixed number, or a fraction of the whole?",
      L1: "Express the percentage as a fraction out of 100, then simplify it.",
      L2: "Use that clean unit fraction to divide the whole quantity evenly.",
      L3: "Result = whole \xF7 [ fraction denominator ].",
      L4: "Parallel example: 50% of 80 = 1/2 \xD7 80 = 40."
    },
    indCanonical: "30",
    indInteraction: "numeric_input",
    indUnit: "beads",
    indHints: {
      L0: "Ask: how many groups of 100 are in the total box?",
      L1: "Find 10% first by dividing by 10, then find 5% as half of 10%.",
      L2: "Combine 10% and 5% to match the target percentage.",
      L3: "Total = (10% value) + (half of 10% value).",
      L4: "Parallel example: 15% of 100 = 10 + 5 = 15."
    },
    transferPrompt: "What is 10% of $240?",
    transferAnswer: "24",
    transferInteraction: "numeric_input",
    transferUnit: "SGD",
    transferSolution: "240 \xF7 10 = $24.",
    transferTakeaway: "Benchmark 10%, 25%, and 50% make percentages quick and transparent.",
    retentionPrompt: "What is 50% of 90?",
    retentionAnswer: "45",
    retentionInteraction: "numeric_input",
    retentionSolution: "50% is half: 90 \xF7 2 = 45."
  },
  p5f_equiv_frac_ops: {
    topic: "Fractions (Foundation)",
    subtopic: "Friendly denominators with visuals",
    knowledgeComponents: ["Match smaller denominator to larger denominator", "Scale top and bottom equally"],
    skills: ["Add and subtract halves, quarters, fifths, eighths, tenths"],
    observableCompetency: "Add and subtract familiar fractions calmly using strip models.",
    slpDimensions: ["conceptual_understanding", "procedural_fluency", "representation_skills"],
    difficultyVector: DEFAULT_VEC(2, 2, 1, 2, 1, 2, 1, 3, 1),
    guidedCanonical: "2/5",
    guidedInteraction: "single_choice",
    guidedAllowEquiv: true,
    guidedHints: {
      L0: "Look at the denominators first \u2014 are the slices the same size yet?",
      L1: "Turn the smaller denominator into tenths so both fraction strips align.",
      L2: "Remember to scale the top number by the same factor as the bottom.",
      L3: "Now combine the matching tenths and check if it simplifies.",
      L4: "Parallel example: 1/2 + 1/4 = 2/4 + 1/4 = 3/4."
    },
    indCanonical: "5/8",
    indInteraction: "fraction_input",
    indAllowEquiv: true,
    indHints: {
      L0: "Convert quarters to eighths before subtracting.",
      L1: "Multiply both numerator and denominator of the first fraction by 2.",
      L2: "Subtract the numerators and keep the shared denominator.",
      L3: "Result = (scaled numerator \u2212 1) / common denominator.",
      L4: "Parallel example: 1/2 \u2212 1/8 = 4/8 \u2212 1/8 = 3/8."
    },
    transferPrompt: "What is 1/2 + 1/8?",
    transferAnswer: "5/8",
    transferInteraction: "fraction_input",
    transferSolution: "1/2 = 4/8; 4/8 + 1/8 = 5/8.",
    transferTakeaway: "Step one is always making the bottom numbers match.",
    retentionPrompt: "What is 1/4 + 1/8?",
    retentionAnswer: "3/8",
    retentionInteraction: "fraction_input",
    retentionSolution: "1/4 = 2/8; 2/8 + 1/8 = 3/8."
  },
  p5f_perimeter_area_simple: {
    topic: "Area & Perimeter (Foundation)",
    subtopic: "Distinguishing border from surface",
    knowledgeComponents: ["Border length uses addition (perimeter)", "Surface coverage uses multiplication (area)"],
    skills: ["Select perimeter vs area formula", "Verify correct units"],
    observableCompetency: "Tell perimeter apart from area and compute rectangle perimeter cleanly.",
    slpDimensions: ["conceptual_understanding", "problem_interpretation", "strategy_selection"],
    difficultyVector: DEFAULT_VEC(2, 1, 1, 2, 1, 2, 1, 3, 1),
    guidedCanonical: "90 \xD7 50",
    guidedInteraction: "single_choice",
    guidedHints: {
      L0: "Read the capitalised word in the question carefully.",
      L1: "Surface covered inside a flat rectangle is area, while edging around the border is perimeter.",
      L2: "Choose the operation that counts rows of unit squares.",
      L3: "Look for the multiplication expression pairing length and breadth.",
      L4: "Parallel example: a 40 cm by 20 cm mat has area 40 \xD7 20."
    },
    indCanonical: "22",
    indInteraction: "numeric_input",
    indUnit: "m",
    indHints: {
      L0: "Walk all the way around all four edges of the rectangle.",
      L1: "Opposite sides of a rectangle have the exact same length.",
      L2: "Add length + breadth + length + breadth.",
      L3: "Perimeter = 2 \xD7 (length + breadth) = [ ___ ] m.",
      L4: "Parallel example: 6 m by 4 m rectangle has perimeter 6 + 4 + 6 + 4 = 20 m."
    },
    transferPrompt: "A square mat has sides of 5 m. What is its perimeter in metres?",
    transferAnswer: "20",
    transferInteraction: "numeric_input",
    transferUnit: "m",
    transferSolution: "5 + 5 + 5 + 5 = 20 m.",
    transferTakeaway: "Count all four sides before writing your perimeter.",
    retentionPrompt: "A rectangle is 6 cm long and 2 cm wide. What is its perimeter in cm?",
    retentionAnswer: "16",
    retentionInteraction: "numeric_input",
    retentionUnit: "cm",
    retentionSolution: "6 + 2 + 6 + 2 = 16 cm."
  },
  p6s_algebra_intro: {
    topic: "Algebra",
    subtopic: "Linear expressions & balance equations",
    knowledgeComponents: ["Letters represent unknown numbers", "Inverse operations keep balance scales level"],
    skills: ["Solve two-step linear equations", "Form algebraic expressions from words"],
    observableCompetency: "Translate word phrases into expressions and solve balanced equations.",
    slpDimensions: ["conceptual_understanding", "procedural_fluency", "logical_reasoning", "self_monitoring"],
    difficultyVector: DEFAULT_VEC(3, 2, 4, 3, 2, 3, 2, 2, 3),
    guidedCanonical: "5",
    guidedInteraction: "numeric_input",
    guidedHints: {
      L0: "Imagine both sides of the equals sign sitting on a level balance scale.",
      L1: "Use the opposite (inverse) operation to undo extra weights added to the unknown.",
      L2: "Subtract the constant from both sides first, then share evenly among the unknown boxes.",
      L3: "Step 1: 3m = 19 \u2212 4. Step 2: divide that result by 3.",
      L4: "Parallel example: 2y + 3 = 11 -> 2y = 8 -> y = 4."
    },
    indCanonical: "2k + 4",
    indInteraction: "single_choice",
    indHints: {
      L0: 'Break the sentence into two phrases: "twice her stickers" and "4 more than".',
      L1: '"Twice" means multiplying the unknown by 2.',
      L2: "Combine the multiplied term with the extra amount added after.",
      L3: "Expression structure: (2 \xD7 unknown) + extra.",
      L4: "Parallel example: 3 more than twice x is written 2x + 3."
    },
    transferPrompt: "Solve for x: 2x + 5 = 17. Enter the value of x.",
    transferAnswer: "6",
    transferInteraction: "numeric_input",
    transferSolution: "2x = 17 \u2212 5 = 12 -> x = 12 \xF7 2 = 6.",
    transferTakeaway: "Substitute your answer back into the original equation to verify.",
    retentionPrompt: "If 4n = 28, what is n?",
    retentionAnswer: "7",
    retentionInteraction: "numeric_input",
    retentionSolution: "28 \xF7 4 = 7."
  },
  p6s_frp_connect: {
    topic: "Fractions, Ratio & Percentage",
    subtopic: "Cross-representation conversion",
    knowledgeComponents: ["Part-to-part ratio differs from part-to-whole percentage", "100% equals total ratio parts"],
    skills: ["Convert ratio to percentage", "Convert percentage complement to simplified ratio"],
    observableCompetency: "Switch accurately between ratio, fraction, and percentage forms.",
    slpDimensions: ["representation_skills", "transfer_of_learning", "multi_step_problem_solving", "strategy_selection"],
    difficultyVector: DEFAULT_VEC(3, 3, 3, 4, 2, 3, 3, 2, 3),
    guidedCanonical: "60%",
    guidedInteraction: "single_choice",
    guidedHints: {
      L0: "Read whether the question compares part-to-part or part-to-all animals.",
      L1: "Percentage compares one part against the TOTAL number of parts.",
      L2: "Add the two ratio terms together first to find total parts.",
      L3: "Write cats as a fraction over total parts, then convert to out of 100.",
      L4: "Parallel example: ratio 1 : 4 -> 5 total parts -> 1/5 = 20%."
    },
    indCanonical: "3:2",
    indInteraction: "single_choice",
    indRequireSimplified: true,
    indHints: {
      L0: "Find the missing non-fiction percentage before writing the ratio.",
      L1: "Both groups together always sum to 100%.",
      L2: "Write fiction first and non-fiction second, matching the question order.",
      L3: "Simplify both percentage numbers by their largest common factor.",
      L4: "Parallel example: 70% vs 30% simplifies to 7 : 3."
    },
    transferPrompt: "In a jar, 25% of marbles are white and the rest are black. What is the simplified ratio of white to black marbles? (format a:b)",
    transferAnswer: "1:3",
    transferInteraction: "numeric_input",
    transferSolution: "25% : 75% simplifies by 25 to 1 : 3.",
    transferTakeaway: "Find the complement out of 100% first, then match ratio order.",
    retentionPrompt: "Ratio of tea to coffee orders is 2 : 3. What percentage are tea orders? (include % or number)",
    retentionAnswer: "40%",
    retentionInteraction: "numeric_input",
    retentionSolution: "2 out of 5 total parts = 2/5 = 40%."
  },
  p6f_percent_discount: {
    topic: "Percentage (Foundation)",
    subtopic: "Discounts & final sale prices",
    knowledgeComponents: ["Original price equals 100%", "Sale price equals original minus discount"],
    skills: ["Find 10% and 20% discounts mentally", "Distinguish discount saved from final price paid"],
    observableCompetency: "Compute final sale prices after simple percentage discounts.",
    slpDimensions: ["problem_interpretation", "procedural_fluency", "multi_step_problem_solving"],
    difficultyVector: DEFAULT_VEC(2, 2, 2, 2, 1, 2, 2, 3, 2),
    guidedCanonical: "24",
    guidedInteraction: "numeric_input",
    guidedUnit: "SGD",
    guidedHints: {
      L0: "Notice whether the question asks how much you SAVE or how much you PAY.",
      L1: "Find 10% first by dividing the original price by 10.",
      L2: "Double that 10% amount to find the 20% discount, then take it away from the original price.",
      L3: "Final price = original price \u2212 [ discount amount ].",
      L4: "Parallel example: $40 with 10% off -> $4 discount -> pay $40 \u2212 $4 = $36."
    },
    indCanonical: "10",
    indInteraction: "numeric_input",
    indUnit: "SGD",
    indHints: {
      L0: "Remember what fraction equals 50%.",
      L1: "A discount always lowers the price paid.",
      L2: "Take half of the original price.",
      L3: "Sale price = original \xF7 2.",
      L4: "Parallel example: $16 at 50% off is $8."
    },
    transferPrompt: "A bag costs $50. There is a 10% discount. How much do you pay after the discount?",
    transferAnswer: "45",
    transferInteraction: "numeric_input",
    transferUnit: "SGD",
    transferSolution: "10% of $50 = $5 -> Pay $50 \u2212 $5 = $45.",
    transferTakeaway: "Write two neat lines: Discount saved, then Price paid.",
    retentionPrompt: "A shirt costs $40 with 25% off. How much is the final price?",
    retentionAnswer: "30",
    retentionInteraction: "numeric_input",
    retentionUnit: "SGD",
    retentionSolution: "25% of $40 = $10 off -> $40 \u2212 $10 = $30."
  }
};

// src/data/moeSyllabus2025.ts
var MOE_SYLLABUS_VERSION = "Oct 2025 (2021 Cohort)";
var MOE_SYLLABUS_SOURCE_ID = "src_moe_math_2021_oct2025";
function t(id, cohort, level, pathway, strand, subStrand, topicNumber, topic, pdfPage, outcomes, opts = {}) {
  const mappedObjectiveIds = opts.mappedObjectiveIds ?? [];
  return {
    id,
    cohort,
    level,
    pathway,
    strand,
    subStrand,
    topicNumber,
    topic,
    pdfPage,
    syllabusVersion: MOE_SYLLABUS_VERSION,
    outcomes,
    prerequisites: opts.prerequisites ?? [],
    relatedSkills: opts.relatedSkills ?? defaultSkillsForStrand(strand),
    relatedProcesses: opts.relatedProcesses ?? ["Reasoning", "Representing and communicating"],
    mappedObjectiveIds,
    validationStatus: mappedObjectiveIds.length > 0 ? "mapped_to_original_content" : "extracted_from_official_pdf"
  };
}
function defaultSkillsForStrand(strand) {
  switch (strand) {
    case "Number and Algebra":
      return ["Numerical calculation", "Estimation"];
    case "Measurement and Geometry":
      return ["Measurement", "Spatial visualisation", "Use of mathematical tools"];
    case "Statistics":
      return ["Data analysis", "Estimation"];
  }
}
var o = (ref, statement, subPoints, noCalculator) => ({
  ref,
  statement,
  ...subPoints ? { subPoints } : {},
  ...noCalculator ? { noCalculator: true } : {}
});
var MOE_SYLLABUS_TOPICS = [
  // ======================= PRIMARY 1 (pp. 31–32) — 8 topics =======================
  t("moe25_p1_wn_1", "P1", "P1", "Core", "Number and Algebra", "Whole Numbers", 1, "Numbers up to 100", 31, [
    o("1.1", "counting to tell the number of objects in a given set"),
    o("1.2", "number notation, representations and place values (tens, ones)"),
    o("1.3", "reading and writing numbers in numerals and in words"),
    o("1.4", "comparing the number of objects in two or more sets"),
    o("1.5", "comparing and ordering numbers"),
    o("1.6", "patterns in number sequences"),
    o("1.7", "ordinal numbers (first, second, up to tenth) and symbols (1st, 2nd, 3rd, etc.)")
  ]),
  t("moe25_p1_wn_2", "P1", "P1", "Core", "Number and Algebra", "Whole Numbers", 2, "Addition and Subtraction", 31, [
    o("2.1", "concepts of addition and subtraction"),
    o("2.2", "use of +, \u2212 and ="),
    o("2.3", "relationship between addition and subtraction"),
    o("2.4", "adding more than two 1-digit numbers"),
    o("2.5", "adding and subtracting within 100"),
    o("2.6", "adding and subtracting using algorithms"),
    o("2.7", "mental calculation involving addition and subtraction", [
      "within 20",
      "of a 2-digit number and ones without renaming",
      "of a 2-digit number and tens"
    ])
  ], {
    prerequisites: ["moe25_p1_wn_1"],
    mappedObjectiveIds: ["p1_number_bonds_10", "p1_add_sub_20"]
  }),
  t("moe25_p1_wn_3", "P1", "P1", "Core", "Number and Algebra", "Whole Numbers", 3, "Multiplication and Division", 31, [
    o("3.1", "concepts of multiplication and division"),
    o("3.2", "use of \xD7"),
    o("3.3", "multiplying within 40"),
    o("3.4", "dividing within 20")
  ], { prerequisites: ["moe25_p1_wn_2"] }),
  t("moe25_p1_money_1", "P1", "P1", "Core", "Number and Algebra", "Money", 1, "Money", 31, [
    o("1.1", "counting amount of money", ["in cents up to $1", "in dollars up to $100"])
  ], {
    prerequisites: ["moe25_p1_wn_1"],
    mappedObjectiveIds: ["p1_money_counting"]
  }),
  t("moe25_p1_meas_1", "P1", "P1", "Core", "Measurement and Geometry", "Measurement", 1, "Length", 32, [
    o("1.1", "measuring length in centimetres"),
    o("1.2", "use of abbreviation cm"),
    o("1.3", "comparing and ordering lengths in cm"),
    o("1.4", "measuring and drawing a line segment to the nearest cm")
  ], { prerequisites: ["moe25_p1_wn_1"] }),
  t("moe25_p1_meas_2", "P1", "P1", "Core", "Measurement and Geometry", "Measurement", 2, "Time", 32, [
    o("2.1", "telling time to 5 minutes"),
    o("2.2", "use of 'am' and 'pm'"),
    o("2.3", "use of abbreviations h and min"),
    o("2.4", "duration of one hour/half hour")
  ], { prerequisites: ["moe25_p1_wn_1"] }),
  t("moe25_p1_geo_1", "P1", "P1", "Core", "Measurement and Geometry", "Geometry", 1, "2D Shapes", 32, [
    o("1.1", "identifying, naming, describing and classifying 2D shapes", [
      "rectangle",
      "square",
      "triangle",
      "circle",
      "half circle",
      "quarter circle"
    ]),
    o("1.2", "forming different 2D figures with", [
      "rectangle",
      "square",
      "triangle",
      "circle",
      "half circle",
      "quarter circle"
    ]),
    o("1.3", "identifying the 2D shapes that make up a given figure"),
    o("1.4", "copying figures on dot grid or square grid")
  ]),
  t("moe25_p1_stat_1", "P1", "P1", "Core", "Statistics", "Data Representation and Interpretation", 1, "Picture Graphs", 32, [
    o("1.1", "reading and interpreting data from picture graphs")
  ], { prerequisites: ["moe25_p1_wn_1"] }),
  // ======================= PRIMARY 2 (pp. 33–34) — 11 topics =======================
  t("moe25_p2_wn_1", "P2", "P2", "Core", "Number and Algebra", "Whole Numbers", 1, "Numbers up to 1000", 33, [
    o("1.1", "counting in tens/hundreds"),
    o("1.2", "number notation, representations and place values (hundreds, tens, ones)"),
    o("1.3", "reading and writing numbers in numerals and in words"),
    o("1.4", "comparing and ordering numbers"),
    o("1.5", "patterns in number sequences"),
    o("1.6", "odd and even numbers")
  ], {
    prerequisites: ["moe25_p1_wn_1"],
    mappedObjectiveIds: ["p2_place_value_1000"]
  }),
  t("moe25_p2_wn_2", "P2", "P2", "Core", "Number and Algebra", "Whole Numbers", 2, "Addition and Subtraction", 33, [
    o("2.1", "addition and subtraction algorithms (up to 3 digits)"),
    o("2.2", "mental calculation involving addition and subtraction of a 3-digit number and ones/tens/hundreds")
  ], { prerequisites: ["moe25_p1_wn_2", "moe25_p2_wn_1"] }),
  t("moe25_p2_wn_3", "P2", "P2", "Core", "Number and Algebra", "Whole Numbers", 3, "Multiplication and Division", 33, [
    o("3.1", "multiplication tables of 2, 3, 4, 5 and 10"),
    o("3.2", "use of \xF7"),
    o("3.3", "relationship between multiplication and division"),
    o("3.4", "multiplying and dividing within the multiplication tables"),
    o("3.5", "mental calculation involving multiplication and division within multiplication tables of 2, 3, 4, 5 and 10")
  ], { prerequisites: ["moe25_p1_wn_3"] }),
  t("moe25_p2_frac_1", "P2", "P2", "Core", "Number and Algebra", "Fractions", 1, "Fraction of a Whole", 33, [
    o("1.1", "fraction as part of a whole"),
    o("1.2", "notation and representations of fractions"),
    o("1.3", "comparing and ordering fractions with denominators of given fractions not exceeding 12", [
      "unit fractions",
      "like fractions"
    ])
  ], {
    prerequisites: ["moe25_p2_wn_1"],
    mappedObjectiveIds: ["p2_fraction_parts"]
  }),
  t("moe25_p2_frac_2", "P2", "P2", "Core", "Number and Algebra", "Fractions", 2, "Addition and Subtraction", 33, [
    o("2.1", "adding and subtracting like fractions within one whole with denominators of given fractions not exceeding 12")
  ], { prerequisites: ["moe25_p2_frac_1"] }),
  t("moe25_p2_money_1", "P2", "P2", "Core", "Number and Algebra", "Money", 1, "Money", 33, [
    o("1.1", "counting amount of money in dollars and cents"),
    o("1.2", "reading and writing money in decimal notation"),
    o("1.3", "comparing two or three amounts of money"),
    o("1.4", "converting an amount of money in decimal notation to cents only, and vice versa")
  ], {
    prerequisites: ["moe25_p1_money_1", "moe25_p2_wn_1"],
    mappedObjectiveIds: ["p2_money_decimals"]
  }),
  t("moe25_p2_meas_1", "P2", "P2", "Core", "Measurement and Geometry", "Measurement", 1, "Length, Mass and Volume", 34, [
    o("1.1", "measuring", ["length in metres", "mass in kilograms/grams", "volume of liquid in litres"]),
    o("1.2", "using appropriate units of measurement and their abbreviations m, g, kg, \u2113"),
    o("1.3", "comparing and ordering", ["lengths", "masses", "volumes"])
  ], { prerequisites: ["moe25_p1_meas_1"] }),
  t("moe25_p2_meas_2", "P2", "P2", "Core", "Measurement and Geometry", "Measurement", 2, "Time", 34, [
    o("2.1", "telling time to the minute"),
    o("2.2", "measuring time in hours and minutes"),
    o("2.3", "converting time in hours and minutes to minutes only, and vice versa")
  ], { prerequisites: ["moe25_p1_meas_2"] }),
  t("moe25_p2_geo_1", "P2", "P2", "Core", "Measurement and Geometry", "Geometry", 1, "2D Shapes", 34, [
    o("1.1", "making/completing patterns with 2D shapes according to one or two of the following attributes", [
      "size",
      "shape",
      "colour",
      "orientation"
    ])
  ], { prerequisites: ["moe25_p1_geo_1"] }),
  t("moe25_p2_geo_2", "P2", "P2", "Core", "Measurement and Geometry", "Geometry", 2, "3D Shapes", 34, [
    o("2.1", "identifying, naming, describing and classifying 3D shapes", ["cube", "cuboid", "cone", "cylinder", "sphere"])
  ], { prerequisites: ["moe25_p1_geo_1"] }),
  t("moe25_p2_stat_1", "P2", "P2", "Core", "Statistics", "Data Representation and Interpretation", 1, "Picture Graphs with Scales", 34, [
    o("1.1", "reading and interpreting data from picture graphs with scales")
  ], { prerequisites: ["moe25_p1_stat_1", "moe25_p2_wn_3"] }),
  // ======================= PRIMARY 3 (pp. 35–36) — 12 topics =======================
  t("moe25_p3_wn_1", "P3", "P3", "Core", "Number and Algebra", "Whole Numbers", 1, "Numbers up to 10 000", 35, [
    o("1.1", "counting in hundreds/thousands"),
    o("1.2", "number notation, representations and place values (thousands, hundreds, tens, ones)"),
    o("1.3", "reading and writing numbers in numerals and in words"),
    o("1.4", "comparing and ordering numbers"),
    o("1.5", "patterns in number sequences")
  ], { prerequisites: ["moe25_p2_wn_1"] }),
  t("moe25_p3_wn_2", "P3", "P3", "Core", "Number and Algebra", "Whole Numbers", 2, "Addition and Subtraction", 35, [
    o("2.1", "addition and subtraction algorithms (up to 4 digits)"),
    o("2.2", "mental calculation involving addition and subtraction of two 2-digit numbers")
  ], { prerequisites: ["moe25_p2_wn_2", "moe25_p3_wn_1"] }),
  t("moe25_p3_wn_3", "P3", "P3", "Core", "Number and Algebra", "Whole Numbers", 3, "Multiplication and Division", 35, [
    o("3.1", "multiplication tables of 6, 7, 8 and 9"),
    o("3.2", "multiplying and dividing within the multiplication tables"),
    o("3.3", "division with remainder"),
    o("3.4", "multiplication and division algorithms (up to 3 digits by 1 digit)"),
    o("3.5", "mental calculation involving multiplication and division within multiplication tables")
  ], { prerequisites: ["moe25_p2_wn_3"] }),
  t("moe25_p3_frac_1", "P3", "P3", "Core", "Number and Algebra", "Fractions", 1, "Equivalent fractions", 35, [
    o("1.1", "equivalent fractions"),
    o("1.2", "expressing a fraction in its simplest form"),
    o("1.3", "comparing and ordering unlike fractions with denominators of given fractions not exceeding 12"),
    o("1.4", "writing the equivalent fraction of a fraction given the denominator or the numerator")
  ], {
    prerequisites: ["moe25_p2_frac_1"],
    mappedObjectiveIds: ["p3_equiv_fractions"]
  }),
  t("moe25_p3_frac_2", "P3", "P3", "Core", "Number and Algebra", "Fractions", 2, "Addition and Subtraction", 35, [
    o("2.1", "adding and subtracting two related fractions within one whole with denominators of given fractions not exceeding 12")
  ], { prerequisites: ["moe25_p2_frac_2", "moe25_p3_frac_1"] }),
  t("moe25_p3_money_1", "P3", "P3", "Core", "Number and Algebra", "Money", 1, "Money", 35, [
    o("1.1", "adding and subtracting money in decimal notation")
  ], { prerequisites: ["moe25_p2_money_1", "moe25_p2_wn_2"] }),
  t("moe25_p3_meas_1", "P3", "P3", "Core", "Measurement and Geometry", "Measurement", 1, "Length, Mass and Volume", 36, [
    o("1.1", "measuring", ["length in kilometres (km)", "volume of liquid in millilitres (ml)"]),
    o("1.2", "measuring length/mass/volume (of liquid) in compound units"),
    o("1.3", "converting a measurement in compound units to the smaller unit, and vice versa", [
      "kilometres and metres",
      "metres and centimetres",
      "kilograms and grams",
      "litres and millilitres"
    ])
  ], { prerequisites: ["moe25_p2_meas_1"] }),
  t("moe25_p3_meas_2", "P3", "P3", "Core", "Measurement and Geometry", "Measurement", 2, "Time", 36, [
    o("2.1", "measuring time in seconds"),
    o("2.2", "finding the starting time, finishing time or duration given the other two quantities"),
    o("2.3", "24-hour clock")
  ], {
    prerequisites: ["moe25_p2_meas_2"],
    mappedObjectiveIds: ["p3_time_duration"]
  }),
  t("moe25_p3_av_1", "P3", "P3", "Core", "Measurement and Geometry", "Area and Volume", 1, "Area and Perimeter", 36, [
    o("1.1", "concepts of area and perimeter of a plane figure"),
    o("1.2", "measuring area in square units, cm\xB2 and m\xB2, excluding conversion between cm\xB2 and m\xB2"),
    o("1.3", "perimeter of", ["rectilinear figure", "rectangle", "square"]),
    o("1.4", "area of rectangle/square")
  ], {
    prerequisites: ["moe25_p2_meas_1", "moe25_p2_wn_3"],
    mappedObjectiveIds: ["p3_area_perimeter"]
  }),
  t("moe25_p3_geo_1", "P3", "P3", "Core", "Measurement and Geometry", "Geometry", 1, "Angles", 36, [
    o("1.1", "concepts of angle"),
    o("1.2", "right angles, angles greater than/smaller than a right angle")
  ], { prerequisites: ["moe25_p1_geo_1"] }),
  t("moe25_p3_geo_2", "P3", "P3", "Core", "Measurement and Geometry", "Geometry", 2, "Perpendicular and Parallel Lines", 36, [
    o("2.1", "perpendicular and parallel lines"),
    o("2.2", "drawing perpendicular and parallel lines")
  ], { prerequisites: ["moe25_p3_geo_1"] }),
  t("moe25_p3_stat_1", "P3", "P3", "Core", "Statistics", "Data Representation and Interpretation", 1, "Bar Graphs", 36, [
    o("1.1", "reading and interpreting data from bar graphs"),
    o("1.2", "using different scales on axis")
  ], { prerequisites: ["moe25_p2_stat_1"] }),
  // ======================= PRIMARY 4 (pp. 37–40) — 15 topics =======================
  t("moe25_p4_wn_1", "P4", "P4", "Core", "Number and Algebra", "Whole Numbers", 1, "Numbers up to 100 000", 37, [
    o("1.1", "number notation, representations and place values (ten thousands, thousands, hundreds, tens, ones)"),
    o("1.2", "reading and writing numbers in numerals and in words"),
    o("1.3", "comparing and ordering numbers"),
    o("1.4", "patterns in number sequences"),
    o("1.5", "rounding numbers to the nearest 10, 100 or 1000"),
    o("1.6", "use of \u2248")
  ], { prerequisites: ["moe25_p3_wn_1"] }),
  t("moe25_p4_wn_2", "P4", "P4", "Core", "Number and Algebra", "Whole Numbers", 2, "Factors and Multiples", 37, [
    o("2.1", "factors, multiples and their relationship"),
    o("2.2", "determining if a 1-digit number is a factor of a given number within 100"),
    o("2.3", "finding the common factors of two given numbers"),
    o("2.4", "determining if a number is a multiple of a given 1-digit number"),
    o("2.5", "finding the common multiples of two given 1-digit numbers")
  ], {
    prerequisites: ["moe25_p3_wn_3"],
    mappedObjectiveIds: ["p4_factors_multiples"]
  }),
  t("moe25_p4_wn_3", "P4", "P4", "Core", "Number and Algebra", "Whole Numbers", 3, "Four Operations", 37, [
    o("3.1", "multiplication algorithm", ["up to 4 digits by 1 digit", "up to 3 digits by 2 digits"]),
    o("3.2", "division algorithm (up to 4 digits by 1 digit)")
  ], { prerequisites: ["moe25_p3_wn_3"] }),
  t("moe25_p4_frac_1", "P4", "P4", "Core", "Number and Algebra", "Fractions", 1, "Mixed Numbers and Improper Fractions", 37, [
    o("1.1", "mixed numbers, improper fractions and their relationship")
  ], { prerequisites: ["moe25_p3_frac_1"] }),
  t("moe25_p4_frac_2", "P4", "P4", "Core", "Number and Algebra", "Fractions", 2, "Fraction of a Set", 37, [
    o("2.1", "fraction as part of a set")
  ], { prerequisites: ["moe25_p3_frac_1"] }),
  t("moe25_p4_frac_3", "P4", "P4", "Core", "Number and Algebra", "Fractions", 3, "Addition and Subtraction", 37, [
    o("3.1", "adding and subtracting fractions with denominators of given fractions not exceeding 12 and not more than two different denominators")
  ], {
    prerequisites: ["moe25_p3_frac_2"],
    mappedObjectiveIds: ["p4_unlike_fractions"]
  }),
  t("moe25_p4_dec_1", "P4", "P4", "Core", "Number and Algebra", "Decimals", 1, "Decimals up to 3 decimal places", 38, [
    o("1.1", "notation, representations and place values (tenths, hundredths, thousandths)"),
    o("1.2", "comparing and ordering decimals"),
    o("1.3", "expressing decimals as fractions"),
    o("1.4", "expressing fractions as decimals when the denominator is a factor of 10 or 100"),
    o("1.5", "rounding decimals to", ["the nearest whole number", "1 decimal place", "2 decimal places"])
  ], { prerequisites: ["moe25_p3_frac_1", "moe25_p3_money_1"] }),
  t("moe25_p4_dec_2", "P4", "P4", "Core", "Number and Algebra", "Decimals", 2, "Addition and Subtraction", 38, [
    o("2.1", "adding and subtracting decimals (up to 2 decimal places)")
  ], { prerequisites: ["moe25_p4_dec_1"] }),
  t("moe25_p4_dec_3", "P4", "P4", "Core", "Number and Algebra", "Decimals", 3, "Multiplication and Division", 38, [
    o("3.1", "multiplying and dividing decimals (up to 2 decimal places) by a 1-digit whole number"),
    o("3.2", "dividing a whole number by a whole number with quotient as a decimal"),
    o("3.3", "rounding answers to a specified degree of accuracy")
  ], { prerequisites: ["moe25_p4_dec_1", "moe25_p4_wn_3"] }),
  t("moe25_p4_av_1", "P4", "P4", "Core", "Measurement and Geometry", "Area and Volume", 1, "Area and Perimeter", 39, [
    o("1.1", "finding one dimension of a rectangle given the other dimension and its area/perimeter"),
    o("1.2", "finding the length of one side of a square given its area/perimeter"),
    o("1.3", "finding the area and perimeter of composite figures made up of rectangles and squares")
  ], { prerequisites: ["moe25_p3_av_1"] }),
  t("moe25_p4_geo_1", "P4", "P4", "Core", "Measurement and Geometry", "Geometry", 1, "Angles", 39, [
    o("1.1", "using notation such as \u2220ABC and \u2220a to name angles"),
    o("1.2", "measuring angles in degrees"),
    o("1.3", "drawing an angle of given size")
  ], {
    prerequisites: ["moe25_p3_geo_1"],
    mappedObjectiveIds: ["p4_angles_turns"]
  }),
  t("moe25_p4_geo_2", "P4", "P4", "Core", "Measurement and Geometry", "Geometry", 2, "Rectangle and Square", 39, [
    o("2.1", "properties of rectangle and square, excluding diagonal properties"),
    o("2.2", "drawing rectangles and squares")
  ], { prerequisites: ["moe25_p3_geo_2"] }),
  t("moe25_p4_geo_3", "P4", "P4", "Core", "Measurement and Geometry", "Geometry", 3, "Line Symmetry", 39, [
    o("3.1", "identifying symmetric figures"),
    o("3.2", "determining whether a straight line is a line of symmetry of a symmetric figure"),
    o("3.3", "completing a symmetric figure with respect to a given line of symmetry on square grid")
  ], { prerequisites: ["moe25_p2_geo_1"] }),
  t("moe25_p4_geo_4", "P4", "P4", "Core", "Measurement and Geometry", "Geometry", 4, "Nets", 39, [
    o("4.1", "identifying 2D representations of", ["cube", "cuboid", "cone", "cylinder", "prism", "pyramid"]),
    o("4.2", "drawing 2D representations of", ["cube", "cuboid", "prism", "pyramid"]),
    o("4.3", "identifying the nets of 3D solids", ["cube", "cuboid", "prism", "pyramid"]),
    o("4.4", "identifying the solid which can be formed by a given net")
  ], { prerequisites: ["moe25_p2_geo_2"] }),
  t("moe25_p4_stat_1", "P4", "P4", "Core", "Statistics", "Data Representation and Interpretation", 1, "Tables, Line Graphs and Pie Charts", 40, [
    o("1.1", "completing a table from given data"),
    o("1.2", "reading and interpreting data from tables/line graphs/pie charts")
  ], { prerequisites: ["moe25_p3_stat_1"] }),
  // ======================= PRIMARY 5 STANDARD (pp. 41–42) — 12 topics =======================
  // NOTE: Statistics strand is intentionally absent in P5 Standard. Ratio is in P6 Standard (p. 43).
  t("moe25_p5s_wn_1", "P5_Standard", "P5", "Standard", "Number and Algebra", "Whole Numbers", 1, "Numbers up to 10 million", 41, [
    o("1.1", "reading and writing numbers in numerals and in words")
  ], { prerequisites: ["moe25_p4_wn_1"] }),
  t("moe25_p5s_wn_2", "P5_Standard", "P5", "Standard", "Number and Algebra", "Whole Numbers", 2, "Four Operations", 41, [
    o("2.1", "multiplying and dividing by 10, 100, 1000 and their multiples without calculator", void 0, true),
    o("2.2", "order of operations without calculator", void 0, true),
    o("2.3", "use of brackets without calculator", void 0, true)
  ], { prerequisites: ["moe25_p4_wn_3"] }),
  t("moe25_p5s_frac_1", "P5_Standard", "P5", "Standard", "Number and Algebra", "Fractions", 1, "Fraction and Division", 41, [
    o("1.1", "dividing a whole number by a whole number with quotient as a fraction"),
    o("1.2", "expressing fractions as decimals")
  ], { prerequisites: ["moe25_p4_frac_1", "moe25_p4_dec_1"] }),
  t("moe25_p5s_frac_2", "P5_Standard", "P5", "Standard", "Number and Algebra", "Fractions", 2, "Four Operations", 41, [
    o("2.1", "adding and subtracting mixed numbers"),
    o("2.2", "multiplying a proper/improper fraction and a whole number without calculator", void 0, true),
    o("2.3", "multiplying a proper fraction and a proper/improper fractions without calculator", void 0, true),
    o("2.4", "multiplying two improper fractions"),
    o("2.5", "multiplying a mixed number and a whole number")
  ], {
    prerequisites: ["moe25_p4_frac_3"],
    mappedObjectiveIds: ["p5s_bar_model_fractions"]
  }),
  t("moe25_p5s_dec_1", "P5_Standard", "P5", "Standard", "Number and Algebra", "Decimals", 1, "Four Operations", 41, [
    o("1.1", "multiplying and dividing decimals (up to 3 decimal places) by 10, 100, 1000 and their multiples without calculator", void 0, true),
    o("1.2", "converting a measurement from a smaller unit to a larger unit in decimal form, and vice versa", [
      "kilometres and metres",
      "metres and centimetres",
      "kilograms and grams",
      "litres and millilitres"
    ])
  ], { prerequisites: ["moe25_p4_dec_3", "moe25_p3_meas_1"] }),
  t("moe25_p5s_pct_1", "P5_Standard", "P5", "Standard", "Number and Algebra", "Percentage", 1, "Percentage", 41, [
    o("1.1", "expressing a part of a whole as a percentage"),
    o("1.2", "use of %"),
    o("1.3", "finding a percentage part of a whole"),
    o("1.4", "finding discount, GST and annual interest")
  ], {
    prerequisites: ["moe25_p5s_frac_1", "moe25_p4_dec_1"],
    mappedObjectiveIds: ["p5s_percentage_qty"]
  }),
  t("moe25_p5s_rate_1", "P5_Standard", "P5", "Standard", "Number and Algebra", "Rate", 1, "Rate", 41, [
    o("1.1", "rate as the amount of a quantity per unit of another quantity"),
    o("1.2", "finding rate, total amount or number of units given the other two quantities")
  ], {
    prerequisites: ["moe25_p4_wn_3"],
    mappedObjectiveIds: ["p5s_rate_unit"]
  }),
  t("moe25_p5s_av_1", "P5_Standard", "P5", "Standard", "Measurement and Geometry", "Area and Volume", 1, "Area of Triangle", 42, [
    o("1.1", "concepts of base and height of a triangle"),
    o("1.2", "area of triangle"),
    o("1.3", "finding the area of composite figures made up of rectangles, squares and triangles")
  ], {
    prerequisites: ["moe25_p4_av_1"],
    mappedObjectiveIds: ["p5s_area_triangle"]
  }),
  t("moe25_p5s_av_2", "P5_Standard", "P5", "Standard", "Measurement and Geometry", "Area and Volume", 2, "Volume of Cube and Cuboid", 42, [
    o("2.1", "building solids with unit cubes"),
    o("2.2", "measuring volume in cubic units, cm\xB3/m\xB3, excluding conversion between cm\xB3 and m\xB3"),
    o("2.3", "drawing cubes and cuboids on isometric grid"),
    o("2.4", "volume of a cube/cuboid"),
    o("2.5", "finding the volume of liquid in a rectangular tank"),
    o("2.6", "relationship between \u2113 (or ml) with cm\xB3")
  ], { prerequisites: ["moe25_p4_av_1", "moe25_p3_meas_1"] }),
  t("moe25_p5s_geo_1", "P5_Standard", "P5", "Standard", "Measurement and Geometry", "Geometry", 1, "Angles", 42, [
    o("1.1", "angles on a straight line"),
    o("1.2", "angles at a point"),
    o("1.3", "vertically opposite angles"),
    o("1.4", "finding unknown angles")
  ], { prerequisites: ["moe25_p4_geo_1"] }),
  t("moe25_p5s_geo_2", "P5_Standard", "P5", "Standard", "Measurement and Geometry", "Geometry", 2, "Triangle", 42, [
    o("2.1", "properties of", ["isosceles triangle", "equilateral triangle", "right-angled triangle"]),
    o("2.2", "angle sum of a triangle"),
    o("2.3", "finding unknown angles without additional construction of lines")
  ], { prerequisites: ["moe25_p5s_geo_1"] }),
  t("moe25_p5s_geo_3", "P5_Standard", "P5", "Standard", "Measurement and Geometry", "Geometry", 3, "Parallelogram, Rhombus and Trapezium", 42, [
    o("3.1", "properties of", ["parallelogram", "rhombus", "trapezium"]),
    o("3.2", "finding unknown angles without additional construction of lines")
  ], { prerequisites: ["moe25_p4_geo_2", "moe25_p5s_geo_2"] }),
  // ======================= PRIMARY 5 FOUNDATION (pp. 45–48) — 17 topics =======================
  t("moe25_p5f_wn_1", "P5_Foundation", "P5", "Foundation", "Number and Algebra", "Whole Numbers", 1, "Numbers up to 10 million", 45, [
    o("1.1", "reading and writing numbers in numerals and in words"),
    o("1.2", "comparing and ordering numbers up to 100 000"),
    o("1.3", "rounding numbers to the nearest 10, 100 or 1000"),
    o("1.4", "patterns in number sequences"),
    o("1.5", "use of \u2248")
  ], { prerequisites: ["moe25_p4_wn_1"] }),
  t("moe25_p5f_wn_2", "P5_Foundation", "P5", "Foundation", "Number and Algebra", "Whole Numbers", 2, "Four Operations", 45, [
    o("2.1", "addition and subtraction algorithms (up to 3 digits) without calculator", void 0, true),
    o("2.2", "multiplication and division algorithms (up to 2 digits by 1 digit) without calculator", void 0, true),
    o("2.3", "multiplying and dividing by 10, 100, 1000 and their multiples without calculator", void 0, true),
    o("2.4", "order of operations"),
    o("2.5", "use of brackets"),
    o("2.6", "mental calculation involving", [
      "addition and subtraction of a 3-digit number and ones/tens/hundreds",
      "multiplication and division within the multiplication tables"
    ])
  ], { prerequisites: ["moe25_p4_wn_3"] }),
  t("moe25_p5f_wn_3", "P5_Foundation", "P5", "Foundation", "Number and Algebra", "Whole Numbers", 3, "Factors and Multiples", 45, [
    o("3.1", "factors, multiples and their relationship"),
    o("3.2", "determining if a 1-digit number is a factor of a given number within 100"),
    o("3.3", "finding the common factors of two given numbers"),
    o("3.4", "determining if a number is a multiple of a given 1-digit number"),
    o("3.5", "finding the common multiples of two given 1-digit numbers")
  ], {
    prerequisites: ["moe25_p3_wn_3"],
    mappedObjectiveIds: ["p5f_factors_multiples"]
  }),
  t("moe25_p5f_frac_1", "P5_Foundation", "P5", "Foundation", "Number and Algebra", "Fractions", 1, "Concepts of Fractions", 45, [
    o("1.1", "fraction as part of a whole"),
    o("1.2", "fraction as part of a set")
  ], { prerequisites: ["moe25_p2_frac_1"] }),
  t("moe25_p5f_frac_2", "P5_Foundation", "P5", "Foundation", "Number and Algebra", "Fractions", 2, "Equivalent Fractions", 45, [
    o("2.1", "equivalent fractions"),
    o("2.2", "expressing a fraction in its simplest form"),
    o("2.3", "comparing and ordering unlike fractions, with denominators of given fractions not exceeding 12"),
    o("2.4", "writing the equivalent fraction of a fraction given the denominator or the numerator")
  ], { prerequisites: ["moe25_p5f_frac_1"] }),
  t("moe25_p5f_frac_3", "P5_Foundation", "P5", "Foundation", "Number and Algebra", "Fractions", 3, "Mixed Numbers and Improper Fractions", 45, [
    o("3.1", "mixed numbers and improper fractions and their relationships")
  ], { prerequisites: ["moe25_p5f_frac_2"] }),
  t("moe25_p5f_frac_4", "P5_Foundation", "P5", "Foundation", "Number and Algebra", "Fractions", 4, "Four Operations", 45, [
    o("4.1", "adding and subtracting fractions with denominators of given fractions not exceeding 12 and not more than two different denominators without calculator", void 0, true),
    o("4.2", "adding and subtracting mixed numbers"),
    o("4.3", "multiplying a proper/improper fraction and a whole number without calculator", void 0, true),
    o("4.4", "multiplying a proper fraction and a proper/improper fraction without calculator", void 0, true)
  ], {
    prerequisites: ["moe25_p5f_frac_2"],
    mappedObjectiveIds: ["p5f_equiv_frac_ops"]
  }),
  t("moe25_p5f_dec_1", "P5_Foundation", "P5", "Foundation", "Number and Algebra", "Decimals", 1, "Decimals up to 3 decimal places", 46, [
    o("1.1", "notation, representations and place values (tenths, hundredths, thousandths)"),
    o("1.2", "comparing and ordering decimals"),
    o("1.3", "expressing decimals as fractions"),
    o("1.4", "expressing fractions as decimals when the denominator is a factor of 10 or 100"),
    o("1.5", "rounding decimals to", ["the nearest whole number", "1 decimal place", "2 decimal places"])
  ], { prerequisites: ["moe25_p5f_frac_1"] }),
  t("moe25_p5f_dec_2", "P5_Foundation", "P5", "Foundation", "Number and Algebra", "Decimals", 2, "Four operations", 46, [
    o("2.1", "adding and subtracting decimals (up to 2 decimal places) without calculator", void 0, true),
    o("2.2", "multiplying and dividing decimals (up to 3 decimal places) by 10, 100, 1000 without calculator", void 0, true),
    o("2.3", "converting a measurement from a smaller unit to a larger unit in decimal form, and vice versa", [
      "kilometres and metres",
      "metres and centimetres",
      "kilograms and grams",
      "litres and millilitres"
    ])
  ], { prerequisites: ["moe25_p5f_dec_1"] }),
  t("moe25_p5f_rate_1", "P5_Foundation", "P5", "Foundation", "Number and Algebra", "Rate", 1, "Rate", 46, [
    o("1.1", "rate as the amount of a quantity per unit of another quantity"),
    o("1.2", "finding rate, total amount or number of units given the other two quantities")
  ], { prerequisites: ["moe25_p5f_wn_2"] }),
  t("moe25_p5f_meas_1", "P5_Foundation", "P5", "Foundation", "Measurement and Geometry", "Measurement", 1, "Time", 47, [
    o("1.1", "measuring time in hours and minutes"),
    o("1.2", "converting time in hours and minutes to minutes only, and vice versa"),
    o("1.3", "finding the starting time, finishing time or duration given the other two quantities"),
    o("1.4", "24-hour clock")
  ], { prerequisites: ["moe25_p3_meas_2"] }),
  t("moe25_p5f_av_1", "P5_Foundation", "P5", "Foundation", "Measurement and Geometry", "Area and Volume", 1, "Area and Perimeter", 47, [
    o("1.1", "concept of area and perimeter of a plane figure"),
    o("1.2", "measuring area in square units, cm\xB2 and m\xB2, excluding conversion between cm\xB2 and m\xB2"),
    o("1.3", "area and perimeter of rectangle/square"),
    o("1.4", "finding one dimension of a rectangle given the other dimension and its area/perimeter"),
    o("1.5", "finding the length of one side of a square given its area/perimeter"),
    o("1.6", "finding the area and perimeter of composite figures made up of rectangles and squares")
  ], {
    prerequisites: ["moe25_p3_av_1"],
    mappedObjectiveIds: ["p5f_perimeter_area_simple"]
  }),
  t("moe25_p5f_av_2", "P5_Foundation", "P5", "Foundation", "Measurement and Geometry", "Area and Volume", 2, "Volume of Cube and Cuboid", 47, [
    o("2.1", "building solids with unit cubes"),
    o("2.2", "measuring volume in cubic units, cm\xB3 and m\xB3 excluding conversion between cm\xB3 and m\xB3"),
    o("2.3", "drawing cubes and cuboids on isometric grid")
  ], { prerequisites: ["moe25_p5f_av_1"] }),
  t("moe25_p5f_geo_1", "P5_Foundation", "P5", "Foundation", "Measurement and Geometry", "Geometry", 1, "Perpendicular and Parallel Lines", 47, [
    o("1.1", "perpendicular and parallel lines"),
    o("1.2", "drawing perpendicular and parallel lines")
  ], { prerequisites: ["moe25_p3_geo_2"] }),
  t("moe25_p5f_geo_2", "P5_Foundation", "P5", "Foundation", "Measurement and Geometry", "Geometry", 2, "Angles", 47, [
    o("2.1", "using notation such as \u2220ABC and \u2220a to name angles"),
    o("2.2", "measuring angles in degrees"),
    o("2.3", "drawing an angle of a given size"),
    o("2.4", "angles on a straight line"),
    o("2.5", "angles at a point"),
    o("2.6", "vertically opposite angles"),
    o("2.7", "finding unknown angles")
  ], { prerequisites: ["moe25_p4_geo_1"] }),
  t("moe25_p5f_geo_3", "P5_Foundation", "P5", "Foundation", "Measurement and Geometry", "Geometry", 3, "Rectangle and Square", 47, [
    o("3.1", "properties of rectangle and square, excluding diagonal properties"),
    o("3.2", "drawing rectangle and square")
  ], { prerequisites: ["moe25_p5f_geo_1"] }),
  t("moe25_p5f_stat_1", "P5_Foundation", "P5", "Foundation", "Statistics", "Data Representation and Interpretation", 1, "Tables, Bar Graphs and Line Graphs", 48, [
    o("1.1", "reading and interpreting data from tables/graphs"),
    o("1.2", "completing a table from given data")
  ], { prerequisites: ["moe25_p4_stat_1"] }),
  // ======================= PRIMARY 6 STANDARD (pp. 43–44) — 8 topics =======================
  t("moe25_p6s_frac_1", "P6_Standard", "P6", "Standard", "Number and Algebra", "Fractions", 1, "Four Operations", 43, [
    o("1.1", "dividing a proper fraction by a whole number without calculator", void 0, true),
    o("1.2", "dividing a whole number/proper fraction by a proper fraction without calculator", void 0, true)
  ], { prerequisites: ["moe25_p5s_frac_2"] }),
  t("moe25_p6s_pct_1", "P6_Standard", "P6", "Standard", "Number and Algebra", "Percentage", 1, "Percentage", 43, [
    o("1.1", "finding the whole given a part and the percentage"),
    o("1.2", "finding percentage increase/decrease")
  ], {
    prerequisites: ["moe25_p5s_pct_1"],
    mappedObjectiveIds: ["p6s_frp_connect"]
  }),
  t("moe25_p6s_ratio_1", "P6_Standard", "P6", "Standard", "Number and Algebra", "Ratio", 1, "Ratio", 43, [
    o("1.1", "notation, representations and interpretation of a:b and a:b:c, where a, b and c are whole numbers, excluding ratios involving fractions and decimals"),
    o("1.2", "equivalent ratios"),
    o("1.3", "dividing a quantity in a given ratio"),
    o("1.4", "expressing a ratio in its simplest form"),
    o("1.5", "finding the ratio of two or three given quantities"),
    o("1.6", "finding the missing term in a pair of equivalent ratios"),
    o("1.7", "relationship between fraction and ratio")
  ], {
    prerequisites: ["moe25_p5s_frac_1", "moe25_p4_wn_2"],
    mappedObjectiveIds: ["p6s_ratio_official"]
  }),
  t("moe25_p6s_alg_1", "P6_Standard", "P6", "Standard", "Number and Algebra", "Algebra", 1, "Algebra", 43, [
    o("1.1", "using a letter to represent an unknown number"),
    o("1.2", "notation, representations and interpretation of simple algebraic expressions", ["a \xB1 3", "a \xD7 3 or 3a", "a \xF7 3 or a/3"]),
    o("1.3", "simplifying simple linear expressions excluding brackets"),
    o("1.4", "evaluating simple linear expressions by substitution"),
    o("1.5", "simple linear equations involving whole number coefficient only")
  ], {
    prerequisites: ["moe25_p5s_wn_2"],
    relatedSkills: ["Algebraic manipulation", "Numerical calculation"],
    mappedObjectiveIds: ["p6s_algebra_intro"]
  }),
  t("moe25_p6s_av_1", "P6_Standard", "P6", "Standard", "Measurement and Geometry", "Area and Volume", 1, "Area and Circumference of Circle", 44, [
    o("1.1", "area and circumference of circle"),
    o("1.2", "finding the area and perimeter of", ["semicircle", "quarter circle"]),
    o("1.3", "finding the area and perimeter of composite figures made up of square, rectangle, triangle, semicircle and quarter circle")
  ], { prerequisites: ["moe25_p5s_av_1"] }),
  t("moe25_p6s_av_2", "P6_Standard", "P6", "Standard", "Measurement and Geometry", "Area and Volume", 2, "Volume of Cube and Cuboid", 44, [
    o("2.1", "finding one dimension of a cuboid given its volume and the other dimensions"),
    o("2.2", "finding the length of one edge of a cube given its volume"),
    o("2.3", "finding the height of a cuboid given its volume and base area"),
    o("2.4", "finding the area of a face of a cuboid given its volume and one dimension"),
    o("2.5", "use of \u221A, \xB3\u221A")
  ], { prerequisites: ["moe25_p5s_av_2"] }),
  t("moe25_p6s_geo_1", "P6_Standard", "P6", "Standard", "Measurement and Geometry", "Geometry", 1, "Special Quadrilaterals", 44, [
    o("1.1", "finding unknown angles, without additional construction of lines, in composite geometric figures involving", [
      "square",
      "rectangle",
      "triangle",
      "parallelogram",
      "rhombus",
      "trapezium"
    ])
  ], { prerequisites: ["moe25_p5s_geo_3"] }),
  t("moe25_p6s_stat_1", "P6_Standard", "P6", "Standard", "Statistics", "Data Analysis", 1, "Average of a Set of Data", 44, [
    o("1.1", "average as 'total value \xF7 number of data'"),
    o("1.2", "relationship between average, total value and number of data")
  ], {
    prerequisites: ["moe25_p5s_wn_2"],
    mappedObjectiveIds: ["p6s_average_data"]
  }),
  // ======================= PRIMARY 6 FOUNDATION (pp. 49–50) — 9 topics =======================
  t("moe25_p6f_frac_1", "P6_Foundation", "P6", "Foundation", "Number and Algebra", "Fractions", 1, "Fraction and Division", 49, [
    o("1.1", "dividing a whole number by a whole number with quotient as a fraction"),
    o("1.2", "expressing fractions as decimals")
  ], { prerequisites: ["moe25_p5f_frac_3", "moe25_p5f_dec_1"] }),
  t("moe25_p6f_frac_2", "P6_Foundation", "P6", "Foundation", "Number and Algebra", "Fractions", 2, "Four Operations", 49, [
    o("2.1", "dividing a proper fraction by a whole number"),
    o("2.2", "dividing a whole number/proper fraction by a proper fraction")
  ], { prerequisites: ["moe25_p5f_frac_4"] }),
  t("moe25_p6f_dec_1", "P6_Foundation", "P6", "Foundation", "Number and Algebra", "Decimals", 1, "Multiplication and Division", 49, [
    o("1.1", "multiplying and dividing decimals"),
    o("1.2", "dividing a whole number by a whole number with quotient as a decimal without calculator", void 0, true),
    o("1.3", "rounding answers to a specified degree of accuracy")
  ], { prerequisites: ["moe25_p5f_dec_2"] }),
  t("moe25_p6f_pct_1", "P6_Foundation", "P6", "Foundation", "Number and Algebra", "Percentage", 1, "Percentage", 49, [
    o("1.1", "expressing a part of a whole as a percentage"),
    o("1.2", "use of %"),
    o("1.3", "finding a percentage part of a whole"),
    o("1.4", "finding discount, GST and annual interest")
  ], {
    prerequisites: ["moe25_p6f_frac_1"],
    mappedObjectiveIds: ["p6f_percent_discount"]
  }),
  t("moe25_p6f_av_1", "P6_Foundation", "P6", "Foundation", "Measurement and Geometry", "Area and Volume", 1, "Area of Triangle", 49, [
    o("1.1", "concepts of base and height of a triangle"),
    o("1.2", "area of triangle"),
    o("1.3", "finding the area and perimeter of composite figures made up of squares, rectangles and triangles")
  ], { prerequisites: ["moe25_p5f_av_1"] }),
  t("moe25_p6f_av_2", "P6_Foundation", "P6", "Foundation", "Measurement and Geometry", "Area and Volume", 2, "Volume of cube and cuboid", 49, [
    o("2.1", "volume of a cube/cuboid"),
    o("2.2", "finding the volume of liquid in a rectangular tank excluding conversion between cm\xB3 and m\xB3"),
    o("2.3", "relationship between \u2113 (or ml) with cm\xB3")
  ], { prerequisites: ["moe25_p5f_av_2"] }),
  t("moe25_p6f_geo_1", "P6_Foundation", "P6", "Foundation", "Measurement and Geometry", "Geometry", 1, "Rectangle, square and triangle", 49, [
    o("1.1", "properties of", ["isosceles triangle", "equilateral triangle", "right-angled triangle"]),
    o("1.2", "angle sum of a triangle"),
    o("1.3", "finding unknown angles, without additional construction of lines, in composite geometric figures involving", [
      "square",
      "rectangle",
      "triangle"
    ])
  ], { prerequisites: ["moe25_p5f_geo_2", "moe25_p5f_geo_3"] }),
  t("moe25_p6f_stat_1", "P6_Foundation", "P6", "Foundation", "Statistics", "Data Representation and Interpretation", 1, "Pie Charts", 50, [
    o("1.1", "reading and interpreting data from pie charts")
  ], { prerequisites: ["moe25_p5f_stat_1"] }),
  t("moe25_p6f_stat_2", "P6_Foundation", "P6", "Foundation", "Statistics", "Data Analysis", 1, "Average of a set of data", 50, [
    o("1.1", "average as 'total value \xF7 number of data'"),
    o("1.2", "relationship between average, total value and number of data")
  ], {
    prerequisites: ["moe25_p5f_wn_2"],
    mappedObjectiveIds: ["p6f_average_data"]
  })
];

// server/data/syllabusLessons2025.ts
var EXISTING_OBJECTIVE_PROVENANCE = {
  p1_number_bonds_10: {
    moeStrand: "Number and Algebra",
    moeSubStrand: "Whole Numbers",
    officialTopicId: "moe25_p1_wn_2",
    officialSyllabusRef: "P1 Whole Numbers 2.1, 2.3, 2.7 (within 20)",
    officialPdfPage: 31,
    contentOrigin: "original_instructional_strategy",
    scopeNote: "Original ten-frame / number-bond teaching strategy mapped to P1 Addition & Subtraction."
  },
  p1_add_sub_20: {
    moeStrand: "Number and Algebra",
    moeSubStrand: "Whole Numbers",
    officialTopicId: "moe25_p1_wn_2",
    officialSyllabusRef: "P1 Whole Numbers 2.1\u20132.7",
    officialPdfPage: 31,
    contentOrigin: "original_instructional_strategy",
    scopeNote: "Original make-10 bridging strategy supporting P1 mental calculation within 20."
  },
  p2_place_value_1000: {
    moeStrand: "Number and Algebra",
    moeSubStrand: "Whole Numbers",
    officialTopicId: "moe25_p2_wn_1",
    officialSyllabusRef: "P2 Whole Numbers 1.2\u20131.3",
    officialPdfPage: 33,
    contentOrigin: "official_syllabus_mapped"
  },
  p2_fraction_parts: {
    moeStrand: "Number and Algebra",
    moeSubStrand: "Fractions",
    officialTopicId: "moe25_p2_frac_1",
    officialSyllabusRef: "P2 Fractions 1.1\u20131.3",
    officialPdfPage: 33,
    contentOrigin: "official_syllabus_mapped"
  },
  p3_equiv_fractions: {
    moeStrand: "Number and Algebra",
    moeSubStrand: "Fractions",
    officialTopicId: "moe25_p3_frac_1",
    officialSyllabusRef: "P3 Fractions 1.1\u20131.2, 1.4",
    officialPdfPage: 35,
    contentOrigin: "official_syllabus_mapped"
  },
  p3_area_perimeter: {
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Area and Volume",
    officialTopicId: "moe25_p3_av_1",
    officialSyllabusRef: "P3 Area and Perimeter 1.1\u20131.4",
    officialPdfPage: 36,
    contentOrigin: "official_syllabus_mapped"
  },
  p4_unlike_fractions: {
    moeStrand: "Number and Algebra",
    moeSubStrand: "Fractions",
    officialTopicId: "moe25_p4_frac_3",
    officialSyllabusRef: "P4 Fractions 3.1",
    officialPdfPage: 37,
    contentOrigin: "official_syllabus_mapped"
  },
  p4_angles_turns: {
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Geometry",
    officialTopicId: "moe25_p4_geo_1",
    officialSyllabusRef: "P4 Angles 1.1\u20131.3 (cf. P3 Angles 1.2)",
    officialPdfPage: 39,
    contentOrigin: "original_instructional_strategy",
    scopeNote: "Scope drift notice: acute/right/obtuse classification is introduced in P3 (p. 36); P4 Angles (p. 39) focuses on \u2220ABC/\u2220a notation, measuring degrees, and drawing angles."
  },
  p5s_bar_model_fractions: {
    moeStrand: "Number and Algebra",
    moeSubStrand: "Fractions",
    officialTopicId: "moe25_p5s_frac_2",
    officialSyllabusRef: "P5 Std Fractions 2.1\u20132.5",
    officialPdfPage: 41,
    contentOrigin: "original_instructional_strategy",
    scopeNote: "Original bar-model remainder heuristic mapped to P5 Standard Fractions Four Operations."
  },
  p5s_ratio_basics: {
    moeStrand: "Number and Algebra",
    moeSubStrand: "Ratio",
    officialTopicId: "moe25_p6s_ratio_1",
    officialSyllabusRef: "P6 Std Ratio 1.1\u20131.7 (NOT in P5 Std)",
    officialPdfPage: 43,
    contentOrigin: "legacy_demo_needs_remapping",
    scopeNote: "Placement alert: In the Oct 2025 (2021 cohort) syllabus, Ratio is placed in P6 Standard (p. 43), NOT P5 Standard. Retained here for historical demo continuity; use p6s_ratio_official for P6 Standard."
  },
  p5s_percentage_qty: {
    moeStrand: "Number and Algebra",
    moeSubStrand: "Percentage",
    officialTopicId: "moe25_p5s_pct_1",
    officialSyllabusRef: "P5 Std Percentage 1.1\u20131.4",
    officialPdfPage: 41,
    contentOrigin: "official_syllabus_mapped"
  },
  p5f_equiv_frac_ops: {
    moeStrand: "Number and Algebra",
    moeSubStrand: "Fractions",
    officialTopicId: "moe25_p5f_frac_4",
    officialSyllabusRef: "P5 Fdn Fractions 4.1",
    officialPdfPage: 45,
    contentOrigin: "official_syllabus_mapped"
  },
  p5f_perimeter_area_simple: {
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Area and Volume",
    officialTopicId: "moe25_p5f_av_1",
    officialSyllabusRef: "P5 Fdn Area and Perimeter 1.1\u20131.3",
    officialPdfPage: 47,
    contentOrigin: "official_syllabus_mapped"
  },
  p6s_algebra_intro: {
    moeStrand: "Number and Algebra",
    moeSubStrand: "Algebra",
    officialTopicId: "moe25_p6s_alg_1",
    officialSyllabusRef: "P6 Std Algebra 1.1\u20131.5",
    officialPdfPage: 43,
    contentOrigin: "official_syllabus_mapped"
  },
  p6s_frp_connect: {
    moeStrand: "Number and Algebra",
    moeSubStrand: "Percentage",
    officialTopicId: "moe25_p6s_pct_1",
    officialSyllabusRef: "P6 Std Percentage 1.1\u20131.2 & Ratio 1.7",
    officialPdfPage: 43,
    contentOrigin: "original_instructional_strategy",
    scopeNote: "Cross-representation bridge linking P6 Standard Ratio 1.7 and Percentage 1.1\u20131.2."
  },
  p6f_percent_discount: {
    moeStrand: "Number and Algebra",
    moeSubStrand: "Percentage",
    officialTopicId: "moe25_p6f_pct_1",
    officialSyllabusRef: "P6 Fdn Percentage 1.3\u20131.4",
    officialPdfPage: 49,
    contentOrigin: "official_syllabus_mapped"
  }
};
var DV = (n, s, a, r, c, re, l, sc, t2) => ({
  numberComplexity: n,
  steps: s,
  abstraction: a,
  representation: r,
  contextFamiliarity: c,
  reasoningDemand: re,
  languageLoad: l,
  scaffolding: sc,
  transferDemand: t2
});
var stemNums = (prompt) => Array.from(new Set(prompt.match(/\b\d+(?:\.\d+)?\b/g) ?? []));
function buildItem(objId, bp) {
  return {
    id: bp.id,
    taskVersionId: `${bp.id}_v1.0`,
    variantFamilyId: `fam_${objId}_${bp.purpose}`,
    purpose: bp.purpose,
    interactionType: bp.interactionType,
    prompt: bp.prompt,
    contextLabel: bp.contextLabel,
    unitLabel: bp.unit,
    inputPlaceholder: bp.interactionType === "fraction_input" ? "e.g. 2/7" : bp.canonicalAnswer.includes(":") ? "e.g. 3:4:5" : "Enter answer",
    options: bp.options ?? [],
    hints: bp.hints,
    hintLadder: bp.hintLadder,
    evaluator: {
      evaluatorId: `eval_${bp.id}`,
      evaluatorVersion: "1.0",
      evaluatorType: bp.interactionType === "single_choice" ? "exact_choice" : bp.interactionType === "fraction_input" ? "deterministic_fraction" : "deterministic_numeric",
      canonicalAnswer: bp.canonicalAnswer,
      acceptedEquivalents: bp.acceptedEquivalents,
      unit: bp.unit,
      allowEquivalentForms: true,
      requireSimplified: bp.requireSimplified ?? false,
      stemAllowedNumbers: stemNums(bp.prompt)
    },
    difficulty: bp.difficulty,
    slpDimensions: bp.slpDimensions,
    solutionSummary: bp.solutionSummary,
    keyTakeaway: bp.keyTakeaway,
    isTransferVariant: bp.isTransferVariant,
    isRetentionVariant: bp.isRetentionVariant
  };
}
var NEW_SYLLABUS_OBJECTIVES_2025 = [
  // ---- P1: Money (p. 31) ----
  {
    id: "p1_money_counting",
    code: "P1-MO-01",
    version: "1.0",
    sourceId: MOE_SYLLABUS_SOURCE_ID,
    sourceMappingNote: "Original lesson mapped to Oct 2025 MOE Primary Mathematics Syllabus, P1 Money 1.1 (p. 31). Not MOE-endorsed.",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Money",
    officialTopicId: "moe25_p1_money_1",
    officialSyllabusRef: "P1 Money 1.1",
    officialPdfPage: 31,
    contentOrigin: "official_syllabus_mapped",
    title: "Counting Coins and Dollars",
    level: "P1",
    pathway: "Core",
    strand: "Whole Numbers",
    topic: "Money",
    subtopic: "Counting cents up to $1 and dollars up to $100",
    knowledgeComponents: ["Coin and note denominations represent fixed values", "100 cents equals $1"],
    skills: ["Count coins from largest value to smallest", "Combine dollar notes and coins calmly"],
    observableCompetency: "Count sets of coins up to $1 and dollar notes up to $100 accurately.",
    slpDimensions: ["conceptual_understanding", "procedural_fluency", "problem_interpretation"],
    difficultyVector: DV(1, 2, 1, 1, 1, 1, 1, 2, 1),
    estimatedMinutes: 8,
    prerequisites: ["p1_number_bonds_10"],
    summary: "Start with the biggest coin or note first, then count on to find the total amount of money.",
    conceptSteps: [
      "Sort coins or notes so the biggest values sit on the left.",
      "Skip-count carefully by 50s, 20s, 10s, or 5s for coins (up to 100\xA2 = $1).",
      "Count dollar notes in order ($10, $5, $1) without mixing cents and dollars."
    ],
    visual: {
      type: "number_bond",
      caption: "Break $1 (100\xA2) or $10 notes into smaller everyday coin/note parts.",
      defaultA: 50,
      defaultB: 50,
      defaultC: 100,
      labelA: "Part A (cents)",
      labelB: "Part B (cents)",
      unit: "\xA2"
    },
    workedExample: {
      problem: "Mei has one 50\xA2 coin, two 20\xA2 coins, and one 10\xA2 coin. How many cents does she have?",
      steps: [
        { title: "Start with largest coin", expression: "50\xA2", explanation: "Always begin with the biggest value." },
        { title: "Add the two 20\xA2 coins", expression: "50 + 20 + 20 = 90\xA2", explanation: "Count on by twenties." },
        { title: "Add the 10\xA2 coin", expression: "90 + 10 = 100\xA2 ($1)", explanation: "100 cents makes 1 dollar." }
      ],
      finalAnswer: "100\xA2 (or $1)"
    },
    guidedItems: [
      buildItem("p1_money_counting", {
        id: "p1_mon_g1",
        purpose: "guided_practice",
        interactionType: "numeric_input",
        prompt: "Count the coins: three 20\xA2 coins and one 10\xA2 coin. How many cents is that altogether?",
        contextLabel: "Guided practice \xB7 Cents up to $1",
        canonicalAnswer: "70",
        unit: "\xA2",
        hints: [
          "Start by adding the three 20\xA2 coins together.",
          "20, 40, 60 \u2014 then add the 10\xA2 coin.",
          "Add 60 + 10 to find the total cents."
        ],
        hintLadder: {
          L0: "Look at how many 20\xA2 coins there are and remember the extra 10\xA2 coin.",
          L1: "Skip-count the matching coins first before adding the smaller coin.",
          L2: "Count by twenties three times, then add the single 10\xA2 coin.",
          L3: "Subtotal from 20\xA2 coins + 10\xA2 = [ ___ ]\xA2.",
          L4: "Parallel example: two 20\xA2 coins and one 10\xA2 coin = 20 + 20 + 10 = 50\xA2."
        },
        solutionSummary: "20 + 20 + 20 + 10 = 70\xA2.",
        keyTakeaway: "Grouping identical coins makes counting faster and calmer.",
        difficulty: DV(1, 2, 1, 1, 1, 1, 1, 2, 1),
        slpDimensions: ["procedural_fluency", "knowledge_retrieval"]
      })
    ],
    independentItems: [
      buildItem("p1_money_counting", {
        id: "p1_mon_i1",
        purpose: "independent_check",
        interactionType: "numeric_input",
        prompt: "Raj has two $10 notes, one $5 note, and three $1 coins. How many dollars does he have?",
        contextLabel: "Independent check \xB7 Dollars up to $100",
        canonicalAnswer: "28",
        unit: "SGD",
        hints: [
          "Count the $10 notes first.",
          "Add the $5 note to your $10 subtotal.",
          "Count on the three $1 coins at the end."
        ],
        hintLadder: {
          L0: "Check each note or coin value carefully: tens, fives, and ones.",
          L1: "Count from the largest denomination down to the $1 coins.",
          L2: "Find the total of the two $10 notes, then add $5, then add three $1 coins.",
          L3: "Total = (tens total) + 5 + 3 = $[ ___ ].",
          L4: "Parallel example: one $10, one $5, two $1 = 10 + 5 + 2 = $17."
        },
        solutionSummary: "$20 + $5 + $3 = $28.",
        keyTakeaway: "Always count biggest notes first, then smaller notes and coins.",
        difficulty: DV(1, 2, 1, 1, 1, 1, 1, 3, 1),
        slpDimensions: ["procedural_fluency", "problem_interpretation"]
      })
    ],
    transferItem: buildItem("p1_money_counting", {
      id: "p1_mon_t1",
      purpose: "transfer",
      interactionType: "numeric_input",
      prompt: "A pencil costs four 10\xA2 coins and one 50\xA2 coin. How many cents does it cost?",
      contextLabel: "New context application",
      canonicalAnswer: "90",
      unit: "\xA2",
      hints: ["Start with the 50\xA2 coin.", "Count on four 10\xA2 coins.", "Check your sum."],
      hintLadder: {
        L0: "Notice the largest coin is written second in the sentence.",
        L1: "Even when coins are listed in any order, start counting from the largest coin.",
        L2: "Start at 50\xA2 and count up by 10\xA2 four times.",
        L3: "50 + [ value of four 10\xA2 coins ] = [ ___ ]\xA2.",
        L4: "Parallel example: three 10\xA2 coins and one 50\xA2 coin = 50 + 30 = 80\xA2."
      },
      solutionSummary: "50\xA2 + 40\xA2 = 90\xA2.",
      keyTakeaway: "Reorder coins largest-to-smallest mentally before counting.",
      difficulty: DV(1, 2, 1, 1, 2, 2, 2, 4, 2),
      slpDimensions: ["transfer_of_learning", "strategy_selection"],
      isTransferVariant: true
    }),
    retentionItem: buildItem("p1_money_counting", {
      id: "p1_mon_r1",
      purpose: "retention_check",
      interactionType: "numeric_input",
      prompt: "How many dollars is one $50 note and two $10 notes?",
      contextLabel: "Quick revisit",
      canonicalAnswer: "70",
      unit: "SGD",
      hints: ["Start at $50.", "Add two $10 notes.", "Check the total."],
      hintLadder: {
        L0: "Start with the $50 note.",
        L1: "Count on in tens for each $10 note.",
        L2: "50 + 10 + 10.",
        L3: "Write the dollar total.",
        L4: "Parallel example: one $50 and one $10 = $60."
      },
      solutionSummary: "$50 + $20 = $70.",
      keyTakeaway: "Counting on by tens works for notes just like numbers.",
      difficulty: DV(1, 1, 1, 1, 1, 1, 1, 4, 1),
      slpDimensions: ["knowledge_retention"],
      isRetentionVariant: true
    }),
    parentHomeActivity: {
      title: "Coin Sort Snack Shop",
      setting: "Kitchen table with real coins",
      steps: "Pick a mix of 50\xA2, 20\xA2, and 10\xA2 coins totalling under $1. Invite your child to sort them biggest-first and count aloud."
    },
    commonMisconceptions: [
      { code: "counting_coin_count_not_value", title: "Counting number of coins instead of their value", remediation: "Label each coin with its number value before counting on." }
    ],
    initialReviewStatus: "in_review",
    authorId: "demo_author_syllabus25"
  },
  // ---- P2: Money decimal notation (p. 33) ----
  {
    id: "p2_money_decimals",
    code: "P2-MO-01",
    version: "1.0",
    sourceId: MOE_SYLLABUS_SOURCE_ID,
    sourceMappingNote: "Original lesson mapped to Oct 2025 MOE Primary Mathematics Syllabus, P2 Money 1.1\u20131.4 (p. 33). Not MOE-endorsed.",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Money",
    officialTopicId: "moe25_p2_money_1",
    officialSyllabusRef: "P2 Money 1.1\u20131.4",
    officialPdfPage: 33,
    contentOrigin: "official_syllabus_mapped",
    title: "Dollars, Cents, and Decimal Notation",
    level: "P2",
    pathway: "Core",
    strand: "Whole Numbers",
    topic: "Money",
    subtopic: "Converting between decimal dollars and cents",
    knowledgeComponents: ["The dot separates whole dollars from cents", "100 cents = $1.00"],
    skills: ["Convert dollars in decimal form to cents", "Write cents using two digits after the decimal point"],
    observableCompetency: "Convert accurately between decimal dollar notation and cents only.",
    slpDimensions: ["conceptual_understanding", "representation_skills", "procedural_fluency"],
    difficultyVector: DV(2, 1, 2, 2, 1, 1, 1, 2, 1),
    estimatedMinutes: 8,
    prerequisites: ["p1_money_counting", "p2_place_value_1000"],
    summary: "The decimal point splits dollars on the left from two-digit cents on the right ($3.05 = 305\xA2).",
    conceptSteps: [
      "Always keep TWO digits after the dot for cents (5\xA2 is written .05, not .5).",
      "To change dollars to cents, multiply dollars by 100 and add the cents.",
      "To change cents to dollars, split off the last two digits after the dot."
    ],
    visual: {
      type: "place_value",
      caption: "Treat dollars as hundreds of cents, tens of cents, and ones of cents.",
      defaultA: 3,
      defaultB: 4,
      defaultC: 5,
      labelA: "Dollars (100\xA2)",
      labelB: "Ten-cents",
      unit: "\xA2"
    },
    workedExample: {
      problem: "Write $3.45 in cents only.",
      steps: [
        { title: "Change dollars to cents", expression: "$3 = 300\xA2", explanation: "Each dollar holds 100 cents." },
        { title: "Add remaining cents", expression: "300\xA2 + 45\xA2 = 345\xA2", explanation: "Combine cleanly." }
      ],
      finalAnswer: "345\xA2"
    },
    guidedItems: [
      buildItem("p2_money_decimals", {
        id: "p2_mon_g1",
        purpose: "guided_practice",
        interactionType: "numeric_input",
        prompt: "Write $2.05 in cents only.",
        contextLabel: "Guided practice \xB7 Zero placeholder in cents",
        canonicalAnswer: "205",
        unit: "\xA2",
        hints: [
          "Remember $1 = 100\xA2.",
          "The 0 holds the ten-cents place.",
          "Combine 200\xA2 and 5\xA2."
        ],
        hintLadder: {
          L0: "Look carefully at the zero right after the decimal point.",
          L1: "One dollar equals 100 cents, and cents take two places after the dot.",
          L2: "Convert $2 into cents, then add 5\xA2.",
          L3: "200\xA2 + 5\xA2 = [ ___ ]\xA2.",
          L4: "Parallel example: $4.08 = 400\xA2 + 8\xA2 = 408\xA2 (not 48\xA2)."
        },
        solutionSummary: "$2 = 200\xA2, so $2.05 = 205\xA2.",
        keyTakeaway: "Never drop the zero placeholder in the tenths (ten-cents) place.",
        difficulty: DV(2, 1, 2, 2, 1, 2, 1, 2, 1),
        slpDimensions: ["conceptual_understanding", "representation_skills"]
      })
    ],
    independentItems: [
      buildItem("p2_money_decimals", {
        id: "p2_mon_i1",
        purpose: "independent_check",
        interactionType: "numeric_input",
        prompt: "Convert 460 cents into dollars in decimal notation (do not type $).",
        contextLabel: "Independent check \xB7 Cents to dollars",
        canonicalAnswer: "4.60",
        acceptedEquivalents: ["4.6", "4.60", "$4.60"],
        unit: "SGD",
        hints: [
          "Group 400\xA2 into whole dollars.",
          "60\xA2 sits after the decimal point.",
          "Write dollars dot cents."
        ],
        hintLadder: {
          L0: "Separate the hundreds (whole dollars) from the remaining cents.",
          L1: "Every 100\xA2 makes $1.",
          L2: "Split 460\xA2 into 400\xA2 and 60\xA2.",
          L3: "Format: [ dollars ].[ two-digit cents ].",
          L4: "Parallel example: 230\xA2 = 200\xA2 + 30\xA2 = $2.30."
        },
        solutionSummary: "460\xA2 = $4.60.",
        keyTakeaway: "The last two digits always represent the cents after the dot.",
        difficulty: DV(2, 1, 2, 2, 1, 2, 1, 3, 1),
        slpDimensions: ["representation_skills", "procedural_fluency"]
      })
    ],
    transferItem: buildItem("p2_money_decimals", {
      id: "p2_mon_t1",
      purpose: "transfer",
      interactionType: "numeric_input",
      prompt: "A sticker pack costs $5.80. How many cents does it cost?",
      contextLabel: "New context application",
      canonicalAnswer: "580",
      unit: "\xA2",
      hints: ["$5 is 500\xA2.", "Add 80\xA2.", "Combine them."],
      hintLadder: {
        L0: "Convert the whole dollars into cents first.",
        L1: "Each dollar is 100 cents.",
        L2: "Write 500\xA2 + 80\xA2.",
        L3: "Enter the total cents.",
        L4: "Parallel example: $3.20 = 320\xA2."
      },
      solutionSummary: "$5.80 = 580\xA2.",
      keyTakeaway: "Removing the dot from standard two-decimal dollars gives cents.",
      difficulty: DV(2, 1, 2, 2, 2, 2, 1, 4, 2),
      slpDimensions: ["transfer_of_learning"],
      isTransferVariant: true
    }),
    retentionItem: buildItem("p2_money_decimals", {
      id: "p2_mon_r1",
      purpose: "retention_check",
      interactionType: "numeric_input",
      prompt: "Write 305 cents in dollars (e.g. 1.25).",
      contextLabel: "Quick revisit",
      canonicalAnswer: "3.05",
      acceptedEquivalents: ["3.05", "$3.05"],
      unit: "SGD",
      hints: ["300\xA2 = $3.", "Keep the zero in .05.", "Write with dot."],
      hintLadder: {
        L0: "Split 305 into hundreds and ones.",
        L1: "Keep two digits after the decimal point for cents.",
        L2: "3 dollars and 5 cents.",
        L3: "Write it as [ dollar ].0[ cent ].",
        L4: "Parallel example: 109\xA2 = $1.09."
      },
      solutionSummary: "305\xA2 = $3.05.",
      keyTakeaway: "Single-digit cents always need a leading zero after the dot.",
      difficulty: DV(2, 1, 2, 2, 1, 1, 1, 4, 1),
      slpDimensions: ["knowledge_retention"],
      isRetentionVariant: true
    }),
    parentHomeActivity: {
      title: "Receipt Price Reader",
      setting: "Supermarket receipt",
      steps: "Pick 3 prices like $1.05, $2.40, and $6.80. Ask your child to say each amount in cents only."
    },
    commonMisconceptions: [
      { code: "drop_zero_cents", title: "Writing $2.05 as 25\xA2 or $2.50", remediation: "Always place dollars, ten-cents, and one-cent coins in H-T-O columns." }
    ],
    initialReviewStatus: "in_review",
    authorId: "demo_author_syllabus25"
  },
  // ---- P3: Time duration & 24-hour clock (p. 36) ----
  {
    id: "p3_time_duration",
    code: "P3-ME-01",
    version: "1.0",
    sourceId: MOE_SYLLABUS_SOURCE_ID,
    sourceMappingNote: "Original lesson mapped to Oct 2025 MOE Primary Mathematics Syllabus, P3 Time 2.1\u20132.3 (p. 36). Not MOE-endorsed.",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Measurement",
    officialTopicId: "moe25_p3_meas_2",
    officialSyllabusRef: "P3 Time 2.1\u20132.3",
    officialPdfPage: 36,
    contentOrigin: "official_syllabus_mapped",
    title: "Time Duration, Seconds & 24-Hour Clock",
    level: "P3",
    pathway: "Core",
    strand: "Measurement & Geometry",
    topic: "Time",
    subtopic: "Durations across the hour & 24-hour notation",
    knowledgeComponents: ["1 hour = 60 minutes; 1 minute = 60 seconds", "PM hours add 12 for 24-hour clock"],
    skills: ["Bridge to the nearest whole hour to find duration", "Convert 12-hour PM times to 24-hour format"],
    observableCompetency: "Find time duration across an hour and convert afternoon times to 24-hour clock.",
    slpDimensions: ["procedural_fluency", "strategy_selection", "representation_skills"],
    difficultyVector: DV(2, 2, 2, 2, 1, 2, 2, 2, 2),
    estimatedMinutes: 10,
    prerequisites: ["p2_place_value_1000"],
    summary: "Bridge to the next full hour on a timeline to find duration easily, and add 12 hours to afternoon times for the 24-hour clock.",
    conceptSteps: [
      "When finding duration, jump from start time to the next whole hour first.",
      "Then add the remaining minutes after that hour.",
      "For 24-hour clock: add 12 to PM hours (except 12 pm, which stays 12:00)."
    ],
    visual: {
      type: "number_bond",
      caption: "Split 1 hour (60 minutes) into minutes before the hour and minutes left.",
      defaultA: 40,
      defaultB: 20,
      defaultC: 60,
      labelA: "Passed (min)",
      labelB: "To next hour (min)",
      unit: "min"
    },
    workedExample: {
      problem: "A bus leaves at 14:20 and arrives at 15:05. How many minutes is the ride?",
      steps: [
        { title: "Jump to next hour", expression: "14:20 \u2192 15:00 = 40 min", explanation: "60 \u2212 20 = 40 minutes to 15:00." },
        { title: "Add remaining minutes", expression: "15:00 \u2192 15:05 = 5 min", explanation: "Five extra minutes." },
        { title: "Combine both jumps", expression: "40 + 5 = 45 min", explanation: "Total duration is 45 minutes." }
      ],
      finalAnswer: "45 minutes"
    },
    guidedItems: [
      buildItem("p3_time_duration", {
        id: "p3_time_g1",
        purpose: "guided_practice",
        interactionType: "numeric_input",
        prompt: "Reading starts at 9:20 am and ends at 10:05 am. How many minutes did it last?",
        contextLabel: "Guided practice \xB7 Duration across the hour",
        canonicalAnswer: "45",
        unit: "min",
        hints: [
          "How many minutes from 9:20 to 10:00?",
          "Remember 1 hour is 60 minutes, not 100 minutes.",
          "Add the 5 minutes past 10:00."
        ],
        hintLadder: {
          L0: "Bridge calmly through 10:00 am instead of subtracting 1005 \u2212 920.",
          L1: "Every whole hour has 60 minutes.",
          L2: "Find minutes from 9:20 to 10:00, then add the minutes from 10:00 to 10:05.",
          L3: "(60 \u2212 20) + 5 = [ ___ ] minutes.",
          L4: "Parallel example: 8:30 to 9:10 = 30 min + 10 min = 40 min."
        },
        solutionSummary: "9:20 \u2192 10:00 is 40 min; 10:00 \u2192 10:05 is 5 min; total = 45 min.",
        keyTakeaway: "Never subtract clock times as base-100 numbers \u2014 hours hold 60 minutes.",
        difficulty: DV(2, 2, 2, 2, 1, 2, 1, 2, 1),
        slpDimensions: ["procedural_fluency", "strategy_selection"]
      })
    ],
    independentItems: [
      buildItem("p3_time_duration", {
        id: "p3_time_i1",
        purpose: "independent_check",
        interactionType: "numeric_input",
        prompt: "Write 3:45 pm in 24-hour clock format as a 4-digit number (e.g. 1315 for 1:15 pm).",
        contextLabel: "Independent check \xB7 24-hour clock",
        canonicalAnswer: "1545",
        acceptedEquivalents: ["1545", "15:45"],
        hints: [
          "Since it is pm, add 12 to the hour.",
          "The minutes stay the same.",
          "Join the new hour and minutes."
        ],
        hintLadder: {
          L0: 'Notice the "pm" \u2014 afternoon times continue counting after 12:00.',
          L1: "For 1 pm through 11 pm, add 12 to the hour and keep the minutes unchanged.",
          L2: "Compute 3 + 12 for the hour, then write 45 for the minutes.",
          L3: "Format: [ 3 + 12 ][ 45 ].",
          L4: "Parallel example: 2:30 pm -> 2 + 12 = 14 -> 1430 (14:30)."
        },
        solutionSummary: "3 + 12 = 15, so 3:45 pm = 1545 (15:45).",
        keyTakeaway: "Add 12 to the hour for afternoon PM times (keep minutes unchanged).",
        difficulty: DV(2, 1, 2, 2, 1, 1, 2, 3, 1),
        slpDimensions: ["representation_skills", "knowledge_retrieval"]
      })
    ],
    transferItem: buildItem("p3_time_duration", {
      id: "p3_time_t1",
      purpose: "transfer",
      interactionType: "numeric_input",
      prompt: "An MRT trip runs from 13:40 to 15:10. How many minutes long is the trip?",
      contextLabel: "New context application",
      canonicalAnswer: "90",
      unit: "min",
      hints: ["Jump 13:40 to 14:00.", "Jump 14:00 to 15:00.", "Add 15:00 to 15:10."],
      hintLadder: {
        L0: "Break the journey into three clean hops on a timeline.",
        L1: "1 hour = 60 minutes.",
        L2: "Hop 1: 13:40\u219214:00. Hop 2: 14:00\u219215:00. Hop 3: 15:00\u219215:10.",
        L3: "Add the three hops in minutes.",
        L4: "Parallel example: 10:50 to 12:10 = 10 + 60 + 10 = 80 min."
      },
      solutionSummary: "20 + 60 + 10 = 90 minutes.",
      keyTakeaway: "Timeline hops handle multi-hour 24-hour intervals reliably.",
      difficulty: DV(2, 3, 2, 2, 2, 2, 2, 4, 2),
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      isTransferVariant: true
    }),
    retentionItem: buildItem("p3_time_duration", {
      id: "p3_time_r1",
      purpose: "retention_check",
      interactionType: "numeric_input",
      prompt: "How many seconds are in 2 minutes?",
      contextLabel: "Quick revisit",
      canonicalAnswer: "120",
      unit: "s",
      hints: ["1 minute has 60 seconds.", "Double 60.", "Write the answer."],
      hintLadder: {
        L0: "Recall how many seconds fill 1 minute.",
        L1: "Multiply 60 by the number of minutes.",
        L2: "60 \xD7 2.",
        L3: "Enter the number of seconds.",
        L4: "Parallel example: 3 minutes = 3 \xD7 60 = 180 seconds."
      },
      solutionSummary: "2 \xD7 60 = 120 seconds.",
      keyTakeaway: "Both hours and minutes divide into 60 smaller units.",
      difficulty: DV(1, 1, 1, 1, 1, 1, 1, 4, 1),
      slpDimensions: ["knowledge_retention"],
      isRetentionVariant: true
    }),
    parentHomeActivity: {
      title: "MRT Timetable Hops",
      setting: "Transit app or kitchen clock",
      steps: "Pick a start and end time across an hour. Ask your child to jump to the next full hour first, then add the leftover minutes."
    },
    commonMisconceptions: [
      { code: "base100_time_sub", title: "Treating 1 hour as 100 minutes when subtracting times", remediation: "Always draw a timeline jump through the whole hour using 60 minutes." }
    ],
    initialReviewStatus: "in_review",
    authorId: "demo_author_syllabus25"
  },
  // ---- P4: Factors and Multiples (p. 37) ----
  {
    id: "p4_factors_multiples",
    code: "P4-WN-01",
    version: "1.0",
    sourceId: MOE_SYLLABUS_SOURCE_ID,
    sourceMappingNote: "Original lesson mapped to Oct 2025 MOE Primary Mathematics Syllabus, P4 Factors and Multiples 2.1\u20132.5 (p. 37). Not MOE-endorsed.",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Whole Numbers",
    officialTopicId: "moe25_p4_wn_2",
    officialSyllabusRef: "P4 Factors and Multiples 2.1\u20132.5",
    officialPdfPage: 37,
    contentOrigin: "official_syllabus_mapped",
    title: "Factors, Multiples & Common Matches",
    level: "P4",
    pathway: "Core",
    strand: "Whole Numbers",
    topic: "Factors and Multiples",
    subtopic: "Common factors and common multiples",
    knowledgeComponents: ["Factors divide a number evenly without remainder", "Multiples come from skip-counting (times tables)"],
    skills: ["List factor pairs systematically", "Find common factors and common multiples of two numbers"],
    observableCompetency: "Distinguish factors from multiples and find common factors/multiples accurately.",
    slpDimensions: ["conceptual_understanding", "procedural_fluency", "logical_reasoning"],
    difficultyVector: DV(2, 2, 2, 2, 1, 2, 2, 2, 2),
    estimatedMinutes: 10,
    prerequisites: ["p3_equiv_fractions"],
    summary: "Factors fit cleanly inside a number (\u2264 number); multiples grow outward by multiplying (\u2265 number).",
    conceptSteps: [
      "Factor pairs of 12: (1, 12), (2, 6), (3, 4) \u2014 check sequentially until pairs repeat.",
      "Common factors appear in BOTH factor lists (used when simplifying fractions!).",
      "Multiples of 4: 4, 8, 12, 16\u2026 Common multiples appear in BOTH lists (used for common denominators!)."
    ],
    visual: {
      type: "area_grid",
      caption: "Each rectangle of fixed area shows a factor pair (length \xD7 breadth = area).",
      defaultA: 4,
      defaultB: 3,
      unit: "units"
    },
    workedExample: {
      problem: "Find the greatest common factor of 12 and 18.",
      steps: [
        { title: "List factors of 12", expression: "1, 2, 3, 4, 6, 12", explanation: "Pairs: 1\xD712, 2\xD76, 3\xD74." },
        { title: "List factors of 18", expression: "1, 2, 3, 6, 9, 18", explanation: "Pairs: 1\xD718, 2\xD79, 3\xD76." },
        { title: "Pick largest shared", expression: "Common: 1, 2, 3, 6 \u2192 Greatest = 6", explanation: "6 divides both 12 and 18 evenly." }
      ],
      finalAnswer: "6"
    },
    guidedItems: [
      buildItem("p4_factors_multiples", {
        id: "p4_fm_g1",
        purpose: "guided_practice",
        interactionType: "numeric_input",
        prompt: "What is the greatest common factor of 12 and 16?",
        contextLabel: "Guided practice \xB7 Common factors",
        canonicalAnswer: "4",
        hints: [
          "List all factor pairs of 12 and 16.",
          "Find numbers that appear in BOTH lists.",
          "Pick the largest shared factor."
        ],
        hintLadder: {
          L0: "Remember factors divide evenly with zero remainder.",
          L1: "Write the factor list for 12 and for 16 side by side.",
          L2: "Check which factors of 12 also divide evenly into 16.",
          L3: "Common factors are 1, 2, and [ ___ ]. Pick the biggest.",
          L4: "Parallel example: factors of 8 (1,2,4,8) and 12 (1,2,3,4,6,12) share greatest factor 4."
        },
        solutionSummary: "F(12)={1,2,3,4,6,12}, F(16)={1,2,4,8,16} \u2192 greatest common factor is 4.",
        keyTakeaway: "Factors never exceed the number itself.",
        difficulty: DV(2, 2, 2, 2, 1, 2, 1, 2, 1),
        slpDimensions: ["procedural_fluency", "logical_reasoning"]
      })
    ],
    independentItems: [
      buildItem("p4_factors_multiples", {
        id: "p4_fm_i1",
        purpose: "independent_check",
        interactionType: "numeric_input",
        prompt: "What is the smallest common multiple of 4 and 6?",
        contextLabel: "Independent check \xB7 Common multiples",
        canonicalAnswer: "12",
        hints: [
          "List multiples of 6 first: 6, 12, 18\u2026",
          "Check which one is also in the 4 times table.",
          "Choose the first match."
        ],
        hintLadder: {
          L0: "Check whether the question asks for factors (smaller) or multiples (larger).",
          L1: "Multiples come from skip-counting in each number\u2019s times table.",
          L2: "List the first few multiples of 6 and test whether 4 divides each one.",
          L3: "First number in both times tables = [ ___ ].",
          L4: "Parallel example: multiples of 3 (3,6,9,12) and 5 (5,10,15) meet first at 15."
        },
        solutionSummary: "M(4)=4, 8, 12; M(6)=6, 12 \u2192 smallest common multiple is 12.",
        keyTakeaway: "Multiples link directly to finding common denominators in fractions.",
        difficulty: DV(2, 2, 2, 2, 1, 2, 1, 3, 1),
        slpDimensions: ["conceptual_understanding", "procedural_fluency"]
      })
    ],
    transferItem: buildItem("p4_factors_multiples", {
      id: "p4_fm_t1",
      purpose: "transfer",
      interactionType: "numeric_input",
      prompt: "Bell A rings every 3 minutes and Bell B rings every 5 minutes. They ring together now. After how many minutes will they next ring together?",
      contextLabel: "New context application",
      canonicalAnswer: "15",
      unit: "min",
      hints: ["List Bell A times: 3, 6, 9\u2026", "List Bell B times: 5, 10, 15\u2026", "Find first match."],
      hintLadder: {
        L0: "Events repeating together ask for a common multiple.",
        L1: "Write the skip-counting schedule for both bells.",
        L2: "Compare multiples of 5 against multiples of 3.",
        L3: "Choose the first time both bells match.",
        L4: "Parallel example: bells every 2 and 7 min meet again at 14 min."
      },
      solutionSummary: "First common multiple of 3 and 5 is 15 minutes.",
      keyTakeaway: "\u201CNext time together\u201D problems always use common multiples.",
      difficulty: DV(2, 2, 2, 2, 2, 3, 2, 4, 2),
      slpDimensions: ["transfer_of_learning", "problem_interpretation"],
      isTransferVariant: true
    }),
    retentionItem: buildItem("p4_factors_multiples", {
      id: "p4_fm_r1",
      purpose: "retention_check",
      interactionType: "single_choice",
      prompt: "Is 7 a factor of 56?",
      contextLabel: "Quick revisit",
      canonicalAnswer: "Yes",
      options: [
        { id: "y", label: "Yes", isCorrect: true, simulatedTutorNote: "Correct! 7 \xD7 8 = 56 with zero remainder." },
        { id: "n", label: "No", isCorrect: false, misconceptionCode: "times_table_slip", simulatedTutorNote: "Check the 7 times table: 7 \xD7 8 gives 56." }
      ],
      hints: ["Check 56 \xF7 7.", "Does it leave a remainder?", "Choose Yes or No."],
      hintLadder: {
        L0: "Recall your 7 times table.",
        L1: "A factor divides evenly with zero remainder.",
        L2: "Check whether 7 \xD7 something equals 56.",
        L3: "Pick Yes if evenly divisible.",
        L4: "Parallel example: 6 is a factor of 42 because 6 \xD7 7 = 42."
      },
      solutionSummary: "Yes, because 7 \xD7 8 = 56.",
      keyTakeaway: "Division with zero remainder proves a factor.",
      difficulty: DV(1, 1, 1, 1, 1, 1, 1, 4, 1),
      slpDimensions: ["knowledge_retention"],
      isRetentionVariant: true
    }),
    parentHomeActivity: {
      title: "Egg Carton Factor Pairs",
      setting: "Kitchen with 12 or 18 small items",
      steps: "Arrange 12 grapes into equal rows (1\xD712, 2\xD76, 3\xD74). Each row-and-column pair is a factor pair of 12."
    },
    commonMisconceptions: [
      { code: "confuse_factor_multiple", title: "Swapping factors with multiples", remediation: "Factors Fit inside (smaller/equal); Multiples Multiply outward (bigger/equal)." }
    ],
    initialReviewStatus: "in_review",
    authorId: "demo_author_syllabus25"
  },
  // ---- P5 Standard: Rate (p. 41) ----
  {
    id: "p5s_rate_unit",
    code: "P5S-RT-01",
    version: "1.0",
    sourceId: MOE_SYLLABUS_SOURCE_ID,
    sourceMappingNote: "Original lesson mapped to Oct 2025 MOE Primary Mathematics Syllabus, P5 Standard Rate 1.1\u20131.2 (p. 41). Not MOE-endorsed.",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Rate",
    officialTopicId: "moe25_p5s_rate_1",
    officialSyllabusRef: "P5 Std Rate 1.1\u20131.2",
    officialPdfPage: 41,
    contentOrigin: "official_syllabus_mapped",
    title: "Rate, Total Amount & Number of Units",
    level: "P5",
    pathway: "Standard",
    strand: "Ratio & Percentage",
    topic: "Rate",
    subtopic: "Amount per unit and finding rate, total, or units",
    knowledgeComponents: ["Rate = Total \xF7 Number of units", "Total = Rate \xD7 Number of units"],
    skills: ["Compute unit rate", "Find total or units given the other two quantities"],
    observableCompetency: "Solve everyday rate problems by linking rate, total amount, and number of units.",
    slpDimensions: ["conceptual_understanding", "procedural_fluency", "problem_interpretation"],
    difficultyVector: DV(3, 2, 2, 2, 2, 2, 2, 2, 2),
    estimatedMinutes: 10,
    prerequisites: ["p4_factors_multiples"],
    summary: "Rate always tells you how much for ONE unit \u2014 once you know the rate for 1, you can scale cleanly.",
    conceptSteps: [
      "Rate = Total amount \xF7 Number of units (e.g., pages per minute).",
      "Total amount = Rate \xD7 Number of units.",
      "Number of units = Total amount \xF7 Rate."
    ],
    visual: {
      type: "ratio_scaler",
      caption: "Scale a 1-unit rate smoothly to find the total for multiple units.",
      defaultA: 1,
      defaultB: 12,
      defaultC: 5,
      labelA: "Units",
      labelB: "Amount per unit",
      unit: "\u2113"
    },
    workedExample: {
      problem: "A tap fills 60 litres in 5 minutes. How much water flows in 8 minutes at the same rate?",
      steps: [
        { title: "Find unit rate (1 min)", expression: "60 \xF7 5 = 12 \u2113/min", explanation: "Divide total litres by minutes." },
        { title: "Scale to 8 minutes", expression: "12 \xD7 8 = 96 \u2113", explanation: "Multiply the 1-min rate by 8." }
      ],
      finalAnswer: "96 \u2113"
    },
    guidedItems: [
      buildItem("p5s_rate_unit", {
        id: "p5s_rate_g1",
        purpose: "guided_practice",
        interactionType: "numeric_input",
        prompt: "A printer prints 120 pages in 4 minutes. How many pages does it print per minute?",
        contextLabel: "Guided practice \xB7 Unit rate",
        canonicalAnswer: "30",
        unit: "pages/min",
        hints: ['"Per minute" means for 1 minute.', "Divide total pages by total minutes.", "Compute 120 \xF7 4."],
        hintLadder: {
          L0: 'Focus on the phrase "per minute" \u2014 that means for 1 single minute.',
          L1: "Unit rate = Total amount \xF7 Number of units.",
          L2: "Share the 120 pages evenly across the 4 minutes.",
          L3: "120 \xF7 4 = [ ___ ] pages per minute.",
          L4: "Parallel example: 90 pages in 3 min = 90 \xF7 3 = 30 pages/min."
        },
        solutionSummary: "120 \xF7 4 = 30 pages per minute.",
        keyTakeaway: 'Always identify which quantity is "per 1" before dividing.',
        difficulty: DV(2, 1, 2, 2, 1, 2, 1, 2, 1),
        slpDimensions: ["conceptual_understanding", "procedural_fluency"]
      })
    ],
    independentItems: [
      buildItem("p5s_rate_unit", {
        id: "p5s_rate_i1",
        purpose: "independent_check",
        interactionType: "numeric_input",
        prompt: "Wei Jie saves $8 every week. How many weeks will he take to save $96?",
        contextLabel: "Independent check \xB7 Finding number of units",
        canonicalAnswer: "12",
        unit: "weeks",
        hints: ["You know the rate ($8/week) and total ($96).", "Divide total by the weekly rate.", "Compute 96 \xF7 8."],
        hintLadder: {
          L0: "Check which two quantities are given: rate and total.",
          L1: "Number of units = Total amount \xF7 Rate.",
          L2: "Ask how many groups of $8 fit inside $96.",
          L3: "96 \xF7 8 = [ ___ ] weeks.",
          L4: "Parallel example: saving $5/week to reach $45 takes 45 \xF7 5 = 9 weeks."
        },
        solutionSummary: "$96 \xF7 $8 = 12 weeks.",
        keyTakeaway: "Check your answer by multiplying back: 12 \xD7 $8 = $96.",
        difficulty: DV(2, 1, 2, 2, 1, 2, 2, 3, 1),
        slpDimensions: ["procedural_fluency", "self_monitoring"]
      })
    ],
    transferItem: buildItem("p5s_rate_unit", {
      id: "p5s_rate_t1",
      purpose: "transfer",
      interactionType: "numeric_input",
      prompt: "A car travels 180 km in 3 hours at a constant rate. How far does it travel in 5 hours?",
      contextLabel: "New context application",
      canonicalAnswer: "300",
      unit: "km",
      hints: ["Find distance in 1 hour first.", "Multiply that hourly rate by 5.", "Check units (km)."],
      hintLadder: {
        L0: "This is a two-step problem: find 1 hour first, then 5 hours.",
        L1: "Divide total distance by time to get the rate per hour.",
        L2: "180 \xF7 3 gives 1 hour, then multiply by 5.",
        L3: "(180 \xF7 3) \xD7 5 = [ ___ ] km.",
        L4: "Parallel example: 100 km in 2 h -> 50 km/h -> 4 h = 200 km."
      },
      solutionSummary: "180 \xF7 3 = 60 km/h; 60 \xD7 5 = 300 km.",
      keyTakeaway: "Step through 1 unit whenever scaling between non-matching totals.",
      difficulty: DV(3, 2, 2, 2, 2, 3, 2, 4, 2),
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      isTransferVariant: true
    }),
    retentionItem: buildItem("p5s_rate_unit", {
      id: "p5s_rate_r1",
      purpose: "retention_check",
      interactionType: "numeric_input",
      prompt: "Stickers cost $2 each. How much do 15 stickers cost?",
      contextLabel: "Quick revisit",
      canonicalAnswer: "30",
      unit: "SGD",
      hints: ["Rate is $2 per sticker.", "Multiply by 15.", "Write dollar value."],
      hintLadder: {
        L0: "Notice $2 is already the unit rate.",
        L1: "Total = Rate \xD7 Number of units.",
        L2: "2 \xD7 15.",
        L3: "Enter the dollar cost.",
        L4: "Parallel example: $3 each for 10 = $30."
      },
      solutionSummary: "15 \xD7 $2 = $30.",
      keyTakeaway: "Unit rates multiply directly to find any total.",
      difficulty: DV(2, 1, 1, 1, 1, 1, 1, 4, 1),
      slpDimensions: ["knowledge_retention"],
      isRetentionVariant: true
    }),
    parentHomeActivity: {
      title: "Grocery Unit Price Check",
      setting: "Supermarket shelf",
      steps: "Compare a 4-pack and 6-pack of milk or juice. Ask your child to find the price per carton."
    },
    commonMisconceptions: [
      { code: "invert_rate_division", title: "Dividing time by quantity instead of quantity by time", remediation: 'Match units to the question: "pages per minute" = pages \xF7 minutes.' }
    ],
    initialReviewStatus: "in_review",
    authorId: "demo_author_syllabus25"
  },
  // ---- P5 Standard: Area of Triangle (p. 42) ----
  {
    id: "p5s_area_triangle",
    code: "P5S-AV-01",
    version: "1.0",
    sourceId: MOE_SYLLABUS_SOURCE_ID,
    sourceMappingNote: "Original lesson mapped to Oct 2025 MOE Primary Mathematics Syllabus, P5 Standard Area of Triangle 1.1\u20131.3 (p. 42). Not MOE-endorsed.",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Area and Volume",
    officialTopicId: "moe25_p5s_av_1",
    officialSyllabusRef: "P5 Std Area of Triangle 1.1\u20131.3",
    officialPdfPage: 42,
    contentOrigin: "official_syllabus_mapped",
    title: "Area of a Triangle (Base & Height)",
    level: "P5",
    pathway: "Standard",
    strand: "Measurement & Geometry",
    topic: "Area of Triangle",
    subtopic: "Perpendicular base-height pairs and \xBD \xD7 base \xD7 height",
    knowledgeComponents: ["Height must meet the base at a right angle (90\xB0)", "A triangle fills half its enclosing rectangle"],
    skills: ["Identify perpendicular base and height", "Compute area using \xBD \xD7 base \xD7 height with cm\xB2/m\xB2 units"],
    observableCompetency: "Calculate the area of triangles accurately using perpendicular base and height.",
    slpDimensions: ["conceptual_understanding", "representation_skills", "procedural_fluency"],
    difficultyVector: DV(2, 2, 2, 3, 1, 2, 2, 2, 2),
    estimatedMinutes: 10,
    prerequisites: ["p3_area_perimeter"],
    summary: "Every triangle is half of a matching rectangle, so its area is \xBD \xD7 base \xD7 perpendicular height.",
    conceptSteps: [
      "Always pick a height that meets the chosen base at a 90\xB0 right angle.",
      "Ignore slanted side lengths when calculating area.",
      "Compute \xBD \xD7 base \xD7 height (or (base \xD7 height) \xF7 2)."
    ],
    visual: {
      type: "area_grid",
      caption: "Picture the enclosing rectangle (base \xD7 height); the triangle is exactly half.",
      defaultA: 8,
      defaultB: 5,
      unit: "cm"
    },
    workedExample: {
      problem: "A triangle has a base of 10 cm and a perpendicular height of 6 cm. Find its area.",
      steps: [
        { title: "Multiply base \xD7 height", expression: "10 \xD7 6 = 60 cm\xB2", explanation: "Area of enclosing rectangle." },
        { title: "Take half", expression: "60 \xF7 2 = 30 cm\xB2", explanation: "Triangle is half of that rectangle." }
      ],
      finalAnswer: "30 cm\xB2"
    },
    guidedItems: [
      buildItem("p5s_area_triangle", {
        id: "p5s_tri_g1",
        purpose: "guided_practice",
        interactionType: "numeric_input",
        prompt: "A triangle has base 12 cm and height 5 cm. What is its area in cm\xB2?",
        contextLabel: "Guided practice \xB7 \xBD \xD7 base \xD7 height",
        canonicalAnswer: "30",
        unit: "cm\xB2",
        hints: ["Multiply base and height first.", "Remember to divide by 2 for a triangle.", "Check square units (cm\xB2)."],
        hintLadder: {
          L0: "Remember a triangle takes up half the space of a matching rectangle.",
          L1: "Area of triangle = \xBD \xD7 base \xD7 height.",
          L2: "You can halve the even number 12 first, or multiply 12 \xD7 5 then divide by 2.",
          L3: "(12 \xD7 5) \xF7 2 = [ ___ ] cm\xB2.",
          L4: "Parallel example: base 8, height 5 -> \xBD \xD7 8 \xD7 5 = 20 cm\xB2."
        },
        solutionSummary: "\xBD \xD7 12 \xD7 5 = 30 cm\xB2.",
        keyTakeaway: "Forgetting to halve gives the rectangle, not the triangle.",
        difficulty: DV(2, 2, 2, 2, 1, 2, 1, 2, 1),
        slpDimensions: ["procedural_fluency", "conceptual_understanding"]
      })
    ],
    independentItems: [
      buildItem("p5s_area_triangle", {
        id: "p5s_tri_i1",
        purpose: "independent_check",
        interactionType: "numeric_input",
        prompt: "A triangular garden patch has a base of 8 m and a perpendicular height of 9 m. Find its area in m\xB2.",
        contextLabel: "Independent check \xB7 Square metres",
        canonicalAnswer: "36",
        unit: "m\xB2",
        hints: ["Find 8 \xD7 9.", "Divide by 2.", "Check the unit m\xB2."],
        hintLadder: {
          L0: "Notice the base is even \u2014 halving it first keeps numbers small.",
          L1: "Area of triangle = \xBD \xD7 base \xD7 perpendicular height.",
          L2: "Either (8 \xF7 2) \xD7 9 or (8 \xD7 9) \xF7 2.",
          L3: "4 \xD7 9 = [ ___ ] m\xB2.",
          L4: "Parallel example: base 6, height 7 -> \xBD \xD7 6 \xD7 7 = 21 m\xB2."
        },
        solutionSummary: "\xBD \xD7 8 \xD7 9 = 36 m\xB2.",
        keyTakeaway: "Halving whichever dimension is even makes mental math clean.",
        difficulty: DV(2, 2, 2, 2, 1, 2, 1, 3, 1),
        slpDimensions: ["procedural_fluency", "strategy_selection"]
      })
    ],
    transferItem: buildItem("p5s_area_triangle", {
      id: "p5s_tri_t1",
      purpose: "transfer",
      interactionType: "numeric_input",
      prompt: "A rectangular card measures 10 cm by 8 cm. It is cut diagonally into 2 identical triangles. What is the area of one triangle in cm\xB2?",
      contextLabel: "New context application",
      canonicalAnswer: "40",
      unit: "cm\xB2",
      hints: ["Find the rectangle area first.", "Cut it into 2 equal halves.", "Write the area of 1 triangle."],
      hintLadder: {
        L0: "First picture the full rectangle before the diagonal cut.",
        L1: "A diagonal splits any rectangle into two equal triangles.",
        L2: "Find 10 \xD7 8, then divide by 2.",
        L3: "Half of rectangle area = [ ___ ] cm\xB2.",
        L4: "Parallel example: 6 by 4 rectangle cut diagonally -> 24 \xF7 2 = 12 cm\xB2 each."
      },
      solutionSummary: "Rectangle area = 80 cm\xB2; one triangle = 80 \xF7 2 = 40 cm\xB2.",
      keyTakeaway: "That diagonal cut proves why triangle area has \xBD in the formula.",
      difficulty: DV(2, 2, 2, 3, 2, 3, 2, 4, 2),
      slpDimensions: ["transfer_of_learning", "representation_skills"],
      isTransferVariant: true
    }),
    retentionItem: buildItem("p5s_area_triangle", {
      id: "p5s_tri_r1",
      purpose: "retention_check",
      interactionType: "numeric_input",
      prompt: "Find the area of a triangle with base 14 cm and height 4 cm (in cm\xB2).",
      contextLabel: "Quick revisit",
      canonicalAnswer: "28",
      unit: "cm\xB2",
      hints: ["Apply \xBD \xD7 base \xD7 height.", "Try 14 \xD7 2.", "Check units."],
      hintLadder: {
        L0: "Use the triangle area rule.",
        L1: "Take half of either the base or the height, then multiply.",
        L2: "7 \xD7 4 or 14 \xD7 2.",
        L3: "Enter the area in cm\xB2.",
        L4: "Parallel example: base 10, height 4 -> 20 cm\xB2."
      },
      solutionSummary: "\xBD \xD7 14 \xD7 4 = 28 cm\xB2.",
      keyTakeaway: "Always verify you halved exactly once.",
      difficulty: DV(2, 1, 2, 2, 1, 1, 1, 4, 1),
      slpDimensions: ["knowledge_retention"],
      isRetentionVariant: true
    }),
    parentHomeActivity: {
      title: "Paper Diagonal Cut",
      setting: "Desk with rectangular paper & scissors",
      steps: "Measure a rectangle, compute its area, cut diagonally, and show both triangles overlap perfectly \u2014 proving each is half."
    },
    commonMisconceptions: [
      { code: "forget_half_triangle", title: "Computing base \xD7 height without dividing by 2", remediation: "Always draw the dotted enclosing rectangle first so half is visually obvious." }
    ],
    initialReviewStatus: "in_review",
    authorId: "demo_author_syllabus25"
  },
  // ---- P5 Foundation: Factors and Multiples (p. 45) ----
  {
    id: "p5f_factors_multiples",
    code: "P5F-WN-01",
    version: "1.0",
    sourceId: MOE_SYLLABUS_SOURCE_ID,
    sourceMappingNote: "Original lesson mapped to Oct 2025 MOE Primary Mathematics Syllabus, P5 Foundation Factors and Multiples 3.1\u20133.5 (p. 45). Not MOE-endorsed.",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Whole Numbers",
    officialTopicId: "moe25_p5f_wn_3",
    officialSyllabusRef: "P5 Fdn Factors and Multiples 3.1\u20133.5",
    officialPdfPage: 45,
    contentOrigin: "official_syllabus_mapped",
    title: "Factors & Multiples Basics (Foundation)",
    level: "P5",
    pathway: "Foundation",
    strand: "Whole Numbers",
    topic: "Factors and Multiples",
    subtopic: "Testing factors and finding simple common multiples",
    knowledgeComponents: ["Factors divide cleanly with zero remainder", "Multiples follow times tables"],
    skills: ["Check whether a 1-digit number is a factor", "Find small common multiples calmly"],
    observableCompetency: "Identify factors and common multiples using multiplication facts.",
    slpDimensions: ["conceptual_understanding", "procedural_fluency", "knowledge_retrieval"],
    difficultyVector: DV(2, 1, 1, 2, 1, 2, 1, 3, 1),
    estimatedMinutes: 8,
    prerequisites: ["p3_equiv_fractions"],
    summary: "A factor fits inside a number with nothing left over; a multiple grows up through times tables.",
    conceptSteps: [
      "To test if 6 is a factor of 24, ask: does 24 \xF7 6 leave zero remainder? Yes (4)!",
      "To list multiples of 4, skip-count: 4, 8, 12, 16\u2026"
    ],
    visual: {
      type: "area_grid",
      caption: "Equal rows inside a rectangle show exact factor pairs.",
      defaultA: 6,
      defaultB: 4,
      unit: "units"
    },
    workedExample: {
      problem: "Is 4 a factor of 28?",
      steps: [
        { title: "Divide cleanly", expression: "28 \xF7 4 = 7 R 0", explanation: "There is no remainder." },
        { title: "Confirm by multiplying", expression: "4 \xD7 7 = 28", explanation: "So 4 is a factor of 28." }
      ],
      finalAnswer: "Yes, 4 is a factor of 28."
    },
    guidedItems: [
      buildItem("p5f_factors_multiples", {
        id: "p5f_fm_g1",
        purpose: "guided_practice",
        interactionType: "single_choice",
        prompt: "Which number below is a factor of 24?",
        contextLabel: "Guided practice \xB7 Testing a factor",
        canonicalAnswer: "6",
        options: [
          { id: "a", label: "5", isCorrect: false, misconceptionCode: "remainder_ignored", simulatedTutorNote: "5 \xD7 4 = 20 and 5 \xD7 5 = 25, so 5 leaves a remainder." },
          { id: "b", label: "6", isCorrect: true, simulatedTutorNote: "Spot on! 6 \xD7 4 = 24 with no remainder." },
          { id: "c", label: "7", isCorrect: false, misconceptionCode: "remainder_ignored", simulatedTutorNote: "7 \xD7 3 = 21 and 7 \xD7 4 = 28 \u2014 not 24." },
          { id: "d", label: "9", isCorrect: false, misconceptionCode: "remainder_ignored", simulatedTutorNote: "9 \xD7 2 = 18 and 9 \xD7 3 = 27 \u2014 not 24." }
        ],
        hints: ["Test each choice in its times table.", "Look for zero remainder.", "Pick the exact match."],
        hintLadder: {
          L0: "Check which option divides 24 evenly.",
          L1: "A factor leaves zero remainder when dividing.",
          L2: "Try multiplying each choice by 4.",
          L3: "Choose the number whose times table lands exactly on 24.",
          L4: "Parallel example: 3 is a factor of 18 because 3 \xD7 6 = 18."
        },
        solutionSummary: "6 \xD7 4 = 24, so 6 is a factor of 24.",
        keyTakeaway: "Factors always pair neatly with a whole-number partner.",
        difficulty: DV(1, 1, 1, 1, 1, 1, 1, 3, 1),
        slpDimensions: ["knowledge_retrieval", "conceptual_understanding"]
      })
    ],
    independentItems: [
      buildItem("p5f_factors_multiples", {
        id: "p5f_fm_i1",
        purpose: "independent_check",
        interactionType: "numeric_input",
        prompt: "What is the smallest common multiple of 2 and 3?",
        contextLabel: "Independent check \xB7 First common multiple",
        canonicalAnswer: "6",
        hints: ["Skip-count by 2s.", "Skip-count by 3s.", "Pick the first shared number."],
        hintLadder: {
          L0: "List the first few multiples of 2 and of 3.",
          L1: "Multiples are times-table results.",
          L2: "Compare 2, 4, 6 with 3, 6, 9.",
          L3: "Enter the first number in both lists.",
          L4: "Parallel example: multiples of 2 and 5 first meet at 10."
        },
        solutionSummary: "First common multiple of 2 and 3 is 6.",
        keyTakeaway: "Common multiples help match fraction denominators.",
        difficulty: DV(1, 1, 1, 1, 1, 1, 1, 3, 1),
        slpDimensions: ["procedural_fluency", "conceptual_understanding"]
      })
    ],
    transferItem: buildItem("p5f_factors_multiples", {
      id: "p5f_fm_t1",
      purpose: "transfer",
      interactionType: "numeric_input",
      prompt: "Pencils come in packs of 4 and erasers in packs of 6. What is the smallest equal number of each you can buy?",
      contextLabel: "New context application",
      canonicalAnswer: "12",
      hints: ["Multiples of 4: 4, 8, 12\u2026", "Multiples of 6: 6, 12\u2026", "Pick first match."],
      hintLadder: {
        L0: "Look for a shared number in both pack sizes.",
        L1: "This asks for the smallest common multiple of 4 and 6.",
        L2: "List 6, 12, 18 and see which is divisible by 4.",
        L3: "Smallest match = [ ___ ].",
        L4: "Parallel example: packs of 2 and 5 match first at 10."
      },
      solutionSummary: "3 packs of 4 = 12; 2 packs of 6 = 12. Answer: 12.",
      keyTakeaway: "Real pack-matching problems use common multiples.",
      difficulty: DV(2, 2, 1, 2, 2, 2, 2, 4, 2),
      slpDimensions: ["transfer_of_learning"],
      isTransferVariant: true
    }),
    retentionItem: buildItem("p5f_factors_multiples", {
      id: "p5f_fm_r1",
      purpose: "retention_check",
      interactionType: "numeric_input",
      prompt: "What is the 4th multiple of 5?",
      contextLabel: "Quick revisit",
      canonicalAnswer: "20",
      hints: ["Count by 5s four times.", "5 \xD7 4.", "Write the result."],
      hintLadder: {
        L0: "Skip-count by 5.",
        L1: "4th multiple means 5 \xD7 4.",
        L2: "5, 10, 15, ...",
        L3: "Enter the 4th number.",
        L4: "Parallel example: 3rd multiple of 4 is 12."
      },
      solutionSummary: "5 \xD7 4 = 20.",
      keyTakeaway: "The nth multiple is simply n times the number.",
      difficulty: DV(1, 1, 1, 1, 1, 1, 1, 4, 1),
      slpDimensions: ["knowledge_retention"],
      isRetentionVariant: true
    }),
    parentHomeActivity: {
      title: "Pack Matching",
      setting: "Everyday snack packs",
      steps: "Spot packs of 4 and packs of 6 at home. Ask how many packs of each give the same total count."
    },
    commonMisconceptions: [
      { code: "remainder_ignored", title: "Calling a number a factor even with a remainder", remediation: "Always multiply back to confirm the total matches exactly." }
    ],
    initialReviewStatus: "in_review",
    authorId: "demo_author_syllabus25"
  },
  // ---- P6 Standard: Ratio — OFFICIAL P6 STANDARD PLACEMENT (p. 43) ----
  {
    id: "p6s_ratio_official",
    code: "P6S-RA-01",
    version: "1.0",
    sourceId: MOE_SYLLABUS_SOURCE_ID,
    sourceMappingNote: "Original lesson mapped to Oct 2025 MOE Primary Mathematics Syllabus, P6 Standard Ratio 1.1\u20131.7 (p. 43). Replaces legacy P5S placement alert. Not MOE-endorsed.",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Ratio",
    officialTopicId: "moe25_p6s_ratio_1",
    officialSyllabusRef: "P6 Std Ratio 1.1\u20131.7",
    officialPdfPage: 43,
    contentOrigin: "official_syllabus_mapped",
    title: "Ratio: Equivalent Forms, Dividing & Fraction Links",
    level: "P6",
    pathway: "Standard",
    strand: "Ratio & Percentage",
    topic: "Ratio",
    subtopic: "a:b and a:b:c whole numbers, dividing quantities & fraction\u2194ratio",
    knowledgeComponents: ["Ratios compare whole-number parts in strict order", "Ratio a:b equals part fraction a/(a+b)"],
    skills: ["Divide quantities in a given ratio", "Find missing equivalent terms", "Simplify 2- and 3-term ratios"],
    observableCompetency: "Solve P6 Standard ratio problems across 2- and 3-term whole-number ratios and fraction links.",
    slpDimensions: ["conceptual_understanding", "procedural_fluency", "problem_interpretation", "representation_skills"],
    difficultyVector: DV(3, 2, 3, 3, 2, 3, 2, 2, 2),
    estimatedMinutes: 12,
    prerequisites: ["p5s_bar_model_fractions", "p4_factors_multiples"],
    summary: "In the 2021 syllabus (Oct 2025 update), Ratio begins in P6 Standard. Match labels strictly, work through 1 unit, and link ratio parts to total units.",
    conceptSteps: [
      "Always write word labels directly above each ratio term (e.g., A : B = 4 : 5).",
      "To divide a total, sum all ratio parts to find total units, then find 1 unit.",
      "To convert ratio a:b to a fraction of the whole, place the part over (a + b)."
    ],
    visual: {
      type: "ratio_scaler",
      caption: "Keep every term scaled by the exact same multiplier to preserve equivalence.",
      defaultA: 4,
      defaultB: 5,
      defaultC: 8,
      labelA: "Amy units",
      labelB: "Ben units",
      unit: "SGD"
    },
    workedExample: {
      problem: "Red, Blue, and Green marbles are in the ratio 2 : 3 : 5. If there are 80 marbles in total, how many are Blue?",
      steps: [
        { title: "Sum total units", expression: "2 + 3 + 5 = 10 units", explanation: "All three colours make the whole." },
        { title: "Find 1 unit", expression: "80 \xF7 10 = 8 marbles", explanation: "Divide total marbles by total units." },
        { title: "Scale to Blue (3 units)", expression: "3 \xD7 8 = 24 marbles", explanation: "Match Blue to the middle term." }
      ],
      finalAnswer: "24 blue marbles"
    },
    guidedItems: [
      buildItem("p6s_ratio_official", {
        id: "p6s_rat_g1",
        purpose: "guided_practice",
        interactionType: "numeric_input",
        prompt: "Divide $72 between Amy and Ben in the ratio 4 : 5. How much money does Ben receive?",
        contextLabel: "Guided practice \xB7 Dividing a quantity",
        canonicalAnswer: "40",
        unit: "SGD",
        hints: ["Add 4 + 5 to find total units.", "Divide $72 by total units for 1 unit.", "Multiply 1 unit by Ben\u2019s 5 units."],
        hintLadder: {
          L0: "Check whose share is asked: Amy (4 units) or Ben (5 units)?",
          L1: "Total money matches the SUM of both ratio parts.",
          L2: "Compute 4 + 5 = 9 total units, then find $72 \xF7 9.",
          L3: "Ben gets 5 \xD7 [ value of 1 unit ] = $[ ___ ].",
          L4: "Parallel example: $30 split 2 : 3 -> 5 units = $30 -> 1 unit = $6 -> 3 units = $18."
        },
        solutionSummary: "9 units = $72 \u2192 1 unit = $8 \u2192 Ben (5 units) = $40.",
        keyTakeaway: "Always check whether the given number is one part or the total.",
        difficulty: DV(3, 2, 2, 2, 1, 3, 2, 2, 1),
        slpDimensions: ["procedural_fluency", "problem_interpretation"]
      })
    ],
    independentItems: [
      buildItem("p6s_ratio_official", {
        id: "p6s_rat_i1",
        purpose: "independent_check",
        interactionType: "numeric_input",
        prompt: "Find the missing term in the equivalent ratio: 3 : 7 = 12 : ?",
        contextLabel: "Independent check \xB7 Missing term",
        canonicalAnswer: "28",
        hints: ["How was 3 multiplied to reach 12?", "Use the same multiplier on 7.", "Compute 7 \xD7 4."],
        hintLadder: {
          L0: "Compare the two left-side terms: 3 and 12.",
          L1: "Equivalent ratios scale BOTH sides by the exact same factor.",
          L2: "Find 12 \xF7 3 to discover the multiplier.",
          L3: "Missing term = 7 \xD7 [ multiplier ].",
          L4: "Parallel example: 2 : 5 = 6 : ? -> \xD73 -> 5 \xD7 3 = 15."
        },
        solutionSummary: "3 \xD7 4 = 12, so 7 \xD7 4 = 28.",
        keyTakeaway: "Never add to ratio terms \u2014 always multiply or divide equally.",
        difficulty: DV(2, 1, 2, 2, 1, 2, 1, 3, 1),
        slpDimensions: ["procedural_fluency", "conceptual_understanding"]
      })
    ],
    transferItem: buildItem("p6s_ratio_official", {
      id: "p6s_rat_t1",
      purpose: "transfer",
      interactionType: "fraction_input",
      prompt: "The ratio of apples to pears in a crate is 2 : 5. What fraction of ALL the fruits are apples?",
      contextLabel: "New context application \xB7 Ratio to fraction",
      canonicalAnswer: "2/7",
      hints: ["Add 2 + 5 for total fruit units.", "Apples is the numerator.", "Total units is the denominator."],
      hintLadder: {
        L0: "Watch carefully: the denominator must represent ALL fruits, not just pears.",
        L1: "Part-to-whole fractions put one ratio part over the sum of all parts.",
        L2: "Find total parts = 2 + 5.",
        L3: "Apples fraction = 2 / [ total parts ].",
        L4: "Parallel example: ratio 1 : 4 -> 1 out of 5 total = 1/5."
      },
      solutionSummary: "Total parts = 2 + 5 = 7, so apples are 2/7 of all fruits.",
      keyTakeaway: "Part-to-part (2:5) changes to part-to-whole (2/7) when written as a fraction of the total.",
      difficulty: DV(2, 2, 3, 3, 2, 3, 2, 4, 3),
      slpDimensions: ["transfer_of_learning", "representation_skills"],
      isTransferVariant: true
    }),
    retentionItem: buildItem("p6s_ratio_official", {
      id: "p6s_rat_r1",
      purpose: "retention_check",
      interactionType: "single_choice",
      prompt: "Express 15 : 20 : 25 in its simplest form.",
      contextLabel: "Quick revisit \xB7 3-term ratio",
      canonicalAnswer: "3:4:5",
      options: [
        { id: "a", label: "3:4:5", isCorrect: true, simulatedTutorNote: "Cleanly divided all three terms by 5." },
        { id: "b", label: "5:4:3", isCorrect: false, misconceptionCode: "ratio_order_swap", simulatedTutorNote: "Keep the exact original order from left to right." },
        { id: "c", label: "3:5:4", isCorrect: false, misconceptionCode: "ratio_order_swap", simulatedTutorNote: "Check the middle and last terms carefully." },
        { id: "d", label: "6:8:10", isCorrect: false, misconceptionCode: "unsimplified_ratio", simulatedTutorNote: "6:8:10 can still be divided by 2." }
      ],
      hints: ["Find the common factor of 15, 20, and 25.", "Divide all three terms by it.", "Keep original order."],
      hintLadder: {
        L0: "Notice all three numbers end in 0 or 5.",
        L1: "Divide every term in a 3-term ratio by the same largest common factor.",
        L2: "Divide 15, 20, and 25 each by 5.",
        L3: "Match the ordered result.",
        L4: "Parallel example: 10 : 15 : 30 \xF7 5 = 2 : 3 : 6."
      },
      solutionSummary: "15 : 20 : 25 divided by 5 = 3 : 4 : 5.",
      keyTakeaway: "Divide all terms equally and preserve order.",
      difficulty: DV(2, 1, 2, 2, 1, 2, 1, 4, 1),
      slpDimensions: ["knowledge_retention"],
      isRetentionVariant: true
    }),
    parentHomeActivity: {
      title: "Cordial Drink Scaling",
      setting: "Kitchen",
      steps: "Mix 1 cup syrup to 4 cups water (1:4). Ask how many cups of syrup and water make 2 batches or what fraction of the drink is syrup (1/5)."
    },
    commonMisconceptions: [
      { code: "ratio_as_part_whole", title: "Writing ratio a:b directly as fraction a/b instead of a/(a+b)", remediation: "Always draw total boxes (a + b) before forming the fraction of the whole." }
    ],
    initialReviewStatus: "in_review",
    authorId: "demo_author_syllabus25"
  },
  // ---- P6 Standard: Average of a Set of Data (p. 44) ----
  {
    id: "p6s_average_data",
    code: "P6S-ST-01",
    version: "1.0",
    sourceId: MOE_SYLLABUS_SOURCE_ID,
    sourceMappingNote: "Original lesson mapped to Oct 2025 MOE Primary Mathematics Syllabus, P6 Standard Average 1.1\u20131.2 (p. 44). Not MOE-endorsed.",
    moeStrand: "Statistics",
    moeSubStrand: "Data Analysis",
    officialTopicId: "moe25_p6s_stat_1",
    officialSyllabusRef: "P6 Std Average 1.1\u20131.2",
    officialPdfPage: 44,
    contentOrigin: "official_syllabus_mapped",
    title: "Average, Total Value & Missing Data",
    level: "P6",
    pathway: "Standard",
    strand: "Data Analysis",
    topic: "Average of a Set of Data",
    subtopic: "Linking average, total value, and count of data",
    knowledgeComponents: ["Average = Total value \xF7 Number of data", "Total value = Average \xD7 Number of data"],
    skills: ["Compute average of a set", "Find total value or a missing score from the average"],
    observableCompetency: "Apply the triangle relationship among average, total value, and number of data.",
    slpDimensions: ["conceptual_understanding", "procedural_fluency", "multi_step_problem_solving"],
    difficultyVector: DV(3, 2, 2, 2, 1, 3, 2, 2, 2),
    estimatedMinutes: 10,
    prerequisites: ["p5s_rate_unit"],
    summary: "Think of average as levelling stacks so every stack has the exact same height: Average = Total \xF7 Count.",
    conceptSteps: [
      "Find the total sum of all values first.",
      "Divide by the exact number of items (including any zeros!).",
      "Whenever given the average, immediately find Total = Average \xD7 Count."
    ],
    visual: {
      type: "bar_model",
      caption: "Level out unequal items so every equal unit matches the average.",
      defaultA: 2,
      defaultB: 4,
      defaultC: 4,
      labelA: "Items",
      unit: "kg"
    },
    workedExample: {
      problem: "Find the average of 70, 80, and 90.",
      steps: [
        { title: "Find total value", expression: "70 + 80 + 90 = 240", explanation: "Add all three scores." },
        { title: "Divide by count (3)", expression: "240 \xF7 3 = 80", explanation: "Level evenly across 3 scores." }
      ],
      finalAnswer: "80"
    },
    guidedItems: [
      buildItem("p6s_average_data", {
        id: "p6s_avg_g1",
        purpose: "guided_practice",
        interactionType: "numeric_input",
        prompt: "Four bags weigh 3 kg, 5 kg, 6 kg, and 2 kg. What is the average mass of one bag (in kg)?",
        contextLabel: "Guided practice \xB7 Computing average",
        canonicalAnswer: "4",
        unit: "kg",
        hints: ["Add all 4 masses together.", "Count how many bags there are.", "Divide total by 4."],
        hintLadder: {
          L0: "Check how many bags are listed in the question.",
          L1: "Average = Total value \xF7 Number of data.",
          L2: "Sum 3 + 5 + 6 + 2 first.",
          L3: "Total mass \xF7 4 = [ ___ ] kg.",
          L4: "Parallel example: 2, 4, 6 -> sum 12 -> 12 \xF7 3 = 4."
        },
        solutionSummary: "(3 + 5 + 6 + 2) \xF7 4 = 16 \xF7 4 = 4 kg.",
        keyTakeaway: "Your average must always sit between the smallest and largest values.",
        difficulty: DV(2, 2, 2, 2, 1, 2, 1, 2, 1),
        slpDimensions: ["procedural_fluency", "self_monitoring"]
      })
    ],
    independentItems: [
      buildItem("p6s_average_data", {
        id: "p6s_avg_i1",
        purpose: "independent_check",
        interactionType: "numeric_input",
        prompt: "The average of 5 numbers is 14. What is the total sum of the 5 numbers?",
        contextLabel: "Independent check \xB7 Total from average",
        canonicalAnswer: "70",
        hints: ["Use Total = Average \xD7 Count.", "Multiply 14 by 5.", "Check with 70 \xF7 5."],
        hintLadder: {
          L0: "This time you already know the average \u2014 find the total.",
          L1: "Total value = Average \xD7 Number of data.",
          L2: "Multiply 5 by 14.",
          L3: "Total = 5 \xD7 14 = [ ___ ].",
          L4: "Parallel example: average of 4 numbers is 10 -> total = 4 \xD7 10 = 40."
        },
        solutionSummary: "5 \xD7 14 = 70.",
        keyTakeaway: "Whenever a problem gives you an average, find the total first.",
        difficulty: DV(2, 1, 2, 2, 1, 2, 1, 3, 1),
        slpDimensions: ["conceptual_understanding", "procedural_fluency"]
      })
    ],
    transferItem: buildItem("p6s_average_data", {
      id: "p6s_avg_t1",
      purpose: "transfer",
      interactionType: "numeric_input",
      prompt: "The average of 3 test scores is 80. Two of the scores are 75 and 82. What is the third score?",
      contextLabel: "New context application \xB7 Missing value",
      canonicalAnswer: "83",
      hints: ["Find total for 3 scores first (3 \xD7 80).", "Add the two known scores (75 + 82).", "Subtract from total."],
      hintLadder: {
        L0: "Start by finding the total of all 3 scores together.",
        L1: "Total = Average \xD7 Count; Missing score = Total \u2212 Known scores.",
        L2: "Find 3 \xD7 80, then subtract (75 + 82).",
        L3: "240 \u2212 157 = [ ___ ].",
        L4: "Parallel example: avg of 3 is 10 -> total 30; known 8 and 11 (sum 19) -> missing 11."
      },
      solutionSummary: "Total = 240; known sum = 157; third score = 240 \u2212 157 = 83.",
      keyTakeaway: "Finding the total unlocks every missing-value average problem.",
      difficulty: DV(3, 3, 2, 2, 2, 3, 2, 4, 3),
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      isTransferVariant: true
    }),
    retentionItem: buildItem("p6s_average_data", {
      id: "p6s_avg_r1",
      purpose: "retention_check",
      interactionType: "numeric_input",
      prompt: "What is the average of 10, 20, and 30?",
      contextLabel: "Quick revisit",
      canonicalAnswer: "20",
      hints: ["Sum the three numbers.", "Divide by 3.", "Check reasonableness."],
      hintLadder: {
        L0: "Add all three numbers first.",
        L1: "Divide the sum by how many numbers there are (3).",
        L2: "60 \xF7 3.",
        L3: "Enter the average.",
        L4: "Parallel example: average of 5, 10, 15 is 10."
      },
      solutionSummary: "(10 + 20 + 30) \xF7 3 = 60 \xF7 3 = 20.",
      keyTakeaway: "For evenly spaced numbers, the average is the middle value.",
      difficulty: DV(1, 1, 1, 1, 1, 1, 1, 4, 1),
      slpDimensions: ["knowledge_retention"],
      isRetentionVariant: true
    }),
    parentHomeActivity: {
      title: "Weekly Pocket Money Average",
      setting: "Notebook",
      steps: "Track 4 days of small readings or steps. Sum them and divide by 4 to find the daily average."
    },
    commonMisconceptions: [
      { code: "wrong_divisor_count", title: "Dividing by wrong number of items or skipping zero values", remediation: "Always count every entry explicitly before dividing." }
    ],
    initialReviewStatus: "in_review",
    authorId: "demo_author_syllabus25"
  },
  // ---- P6 Foundation: Average of a Set of Data (p. 50) ----
  {
    id: "p6f_average_data",
    code: "P6F-ST-01",
    version: "1.0",
    sourceId: MOE_SYLLABUS_SOURCE_ID,
    sourceMappingNote: "Original lesson mapped to Oct 2025 MOE Primary Mathematics Syllabus, P6 Foundation Average 1.1\u20131.2 (p. 50). Not MOE-endorsed.",
    moeStrand: "Statistics",
    moeSubStrand: "Data Analysis",
    officialTopicId: "moe25_p6f_stat_2",
    officialSyllabusRef: "P6 Fdn Average 1.1\u20131.2",
    officialPdfPage: 50,
    contentOrigin: "official_syllabus_mapped",
    title: "Everyday Average (Foundation)",
    level: "P6",
    pathway: "Foundation",
    strand: "Data Analysis",
    topic: "Average of a set of data",
    subtopic: "Average = total value \xF7 number of data",
    knowledgeComponents: ["Sharing the total equally gives the average", "Total = Average \xD7 number of items"],
    skills: ["Find average of 2\u20134 small numbers", "Find total given average and count"],
    observableCompetency: "Compute simple averages and total values in everyday contexts.",
    slpDimensions: ["conceptual_understanding", "procedural_fluency"],
    difficultyVector: DV(2, 1, 1, 2, 1, 2, 1, 3, 1),
    estimatedMinutes: 8,
    prerequisites: ["p5f_factors_multiples"],
    summary: "Add all items to find the total, then share equally by dividing by the number of items.",
    conceptSteps: [
      "Total value = add every number in the set.",
      "Average = Total value \xF7 how many numbers."
    ],
    visual: {
      type: "bar_model",
      caption: "Level beads equally across bowls to see the average.",
      defaultA: 1,
      defaultB: 3,
      defaultC: 6,
      labelA: "Bowls",
      unit: "beads"
    },
    workedExample: {
      problem: "Zaki read 10, 14, and 12 pages over 3 days. What was his average per day?",
      steps: [
        { title: "Add total pages", expression: "10 + 14 + 12 = 36", explanation: "All 3 days combined." },
        { title: "Divide by 3 days", expression: "36 \xF7 3 = 12 pages", explanation: "Equal daily share." }
      ],
      finalAnswer: "12 pages"
    },
    guidedItems: [
      buildItem("p6f_average_data", {
        id: "p6f_avg_g1",
        purpose: "guided_practice",
        interactionType: "numeric_input",
        prompt: "Three bowls hold 4, 6, and 8 beads. What is the average number of beads per bowl?",
        contextLabel: "Guided practice \xB7 Equal sharing",
        canonicalAnswer: "6",
        unit: "beads",
        hints: ["Add 4 + 6 + 8.", "Divide the total by 3 bowls.", "Check your answer sits between 4 and 8."],
        hintLadder: {
          L0: "First put all beads into one big pile.",
          L1: "Average = Total \xF7 Number of bowls.",
          L2: "Find 4 + 6 + 8, then share equally among 3.",
          L3: "18 \xF7 3 = [ ___ ] beads.",
          L4: "Parallel example: 2, 4, 6 beads -> total 12 -> 12 \xF7 3 = 4 beads."
        },
        solutionSummary: "(4 + 6 + 8) \xF7 3 = 18 \xF7 3 = 6 beads.",
        keyTakeaway: "Put together first, then share equally.",
        difficulty: DV(1, 2, 1, 1, 1, 1, 1, 3, 1),
        slpDimensions: ["procedural_fluency", "conceptual_understanding"]
      })
    ],
    independentItems: [
      buildItem("p6f_average_data", {
        id: "p6f_avg_i1",
        purpose: "independent_check",
        interactionType: "numeric_input",
        prompt: "The average of 4 numbers is 10. What is their total value?",
        contextLabel: "Independent check \xB7 Total value",
        canonicalAnswer: "40",
        hints: ["Each of the 4 numbers averages 10.", "Multiply 4 \xD7 10.", "Write the total."],
        hintLadder: {
          L0: "We know the average and how many numbers there are.",
          L1: "Total value = Average \xD7 Number of items.",
          L2: "Compute 4 \xD7 10.",
          L3: "Total = [ ___ ].",
          L4: "Parallel example: average of 3 numbers is 5 -> total = 3 \xD7 5 = 15."
        },
        solutionSummary: "4 \xD7 10 = 40.",
        keyTakeaway: "Multiply average by count to rebuild the total.",
        difficulty: DV(1, 1, 1, 1, 1, 2, 1, 3, 1),
        slpDimensions: ["procedural_fluency"]
      })
    ],
    transferItem: buildItem("p6f_average_data", {
      id: "p6f_avg_t1",
      purpose: "transfer",
      interactionType: "numeric_input",
      prompt: "Lina spent $6 on Monday and $10 on Tuesday. What was her average spending per day?",
      contextLabel: "New context application",
      canonicalAnswer: "8",
      unit: "SGD",
      hints: ["Find total spending.", "Divide by 2 days.", "Check it sits between $6 and $10."],
      hintLadder: {
        L0: "Count how many days Lina spent money.",
        L1: "Average = Total \xF7 2 days.",
        L2: "Find $6 + $10, then halve it.",
        L3: "16 \xF7 2 = $[ ___ ].",
        L4: "Parallel example: $4 and $8 -> total $12 -> average $6."
      },
      solutionSummary: "($6 + $10) \xF7 2 = $8.",
      keyTakeaway: "With 2 items, average is simply halfway between them.",
      difficulty: DV(1, 1, 1, 1, 2, 2, 1, 4, 2),
      slpDimensions: ["transfer_of_learning"],
      isTransferVariant: true
    }),
    retentionItem: buildItem("p6f_average_data", {
      id: "p6f_avg_r1",
      purpose: "retention_check",
      interactionType: "numeric_input",
      prompt: "Find the average of 5 and 9.",
      contextLabel: "Quick revisit",
      canonicalAnswer: "7",
      hints: ["Add 5 + 9.", "Divide by 2.", "Check halfway."],
      hintLadder: {
        L0: "Add both numbers.",
        L1: "Divide by 2.",
        L2: "14 \xF7 2.",
        L3: "Write the average.",
        L4: "Parallel example: average of 2 and 6 is 4."
      },
      solutionSummary: "(5 + 9) \xF7 2 = 7.",
      keyTakeaway: "Average always lies between the lowest and highest values.",
      difficulty: DV(1, 1, 1, 1, 1, 1, 1, 4, 1),
      slpDimensions: ["knowledge_retention"],
      isRetentionVariant: true
    }),
    parentHomeActivity: {
      title: "Equal Sharing Snack Bowls",
      setting: "Kitchen",
      steps: "Put 3, 5, and 7 grapes in 3 bowls. Move grapes until all 3 bowls match \u2014 that shared number is the average (5)."
    },
    commonMisconceptions: [
      { code: "forgetting_divide", title: "Giving the total sum instead of dividing by the count", remediation: "Always complete both steps: 1) Total, 2) Share equally." }
    ],
    initialReviewStatus: "in_review",
    authorId: "demo_author_syllabus25"
  }
];

// server/data/syllabusBatches/lessonFactory.ts
function extractStemNumbers(prompt) {
  const matches = prompt.match(/\d+(?:\.\d+)?(?:\/\d+)?/g);
  return matches ? Array.from(new Set(matches)) : [];
}
function buildPracticeItem(objectiveId, t2, isTransferVariant, isRetentionVariant) {
  const options = (t2.options ?? []).map((opt) => ({
    id: opt.id,
    label: opt.label,
    isCorrect: Boolean(opt.isCorrect),
    misconceptionCode: opt.misconceptionCode,
    misconceptionSummary: opt.misconceptionSummary,
    simulatedTutorNote: opt.tutorNote
  }));
  const evaluatorType = t2.interaction === "single_choice" ? "exact_choice" : t2.interaction === "fraction_input" ? "deterministic_fraction" : "deterministic_numeric";
  return {
    id: t2.id,
    taskVersionId: `${t2.id}_v1`,
    variantFamilyId: `fam_${objectiveId}_${t2.variantSuffix ?? t2.purpose}`,
    purpose: t2.purpose,
    interactionType: t2.interaction,
    prompt: t2.prompt,
    contextLabel: t2.contextLabel,
    inputPlaceholder: t2.placeholder,
    unitLabel: t2.unit,
    options,
    hints: [t2.hints.L0, t2.hints.L1, t2.hints.L2],
    hintLadder: t2.hints,
    evaluator: {
      evaluatorId: `eval_${t2.id}`,
      evaluatorVersion: "1.0",
      evaluatorType,
      canonicalAnswer: t2.canonicalAnswer,
      acceptedEquivalents: t2.acceptedEquivalents,
      unit: t2.unit,
      allowEquivalentForms: evaluatorType !== "exact_choice",
      requireSimplified: t2.requireSimplified,
      stemAllowedNumbers: extractStemNumbers(t2.prompt)
    },
    difficulty: t2.difficulty,
    slpDimensions: t2.slpDimensions,
    solutionSummary: t2.solutionSummary,
    keyTakeaway: t2.keyTakeaway,
    isTransferVariant,
    isRetentionVariant,
    misconceptionHintsByCode: t2.misconceptionHintsByCode
  };
}
function buildSyllabusLesson(input) {
  return {
    id: input.id,
    code: input.code,
    version: "1.0",
    sourceId: MOE_SYLLABUS_SOURCE_ID,
    sourceMappingNote: `Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (${input.officialSyllabusRef}, p. ${input.officialPdfPage}). Not MOE-endorsed; pending qualified educator review.`,
    moeStrand: input.moeStrand,
    moeSubStrand: input.moeSubStrand,
    officialTopicId: input.officialTopicId,
    officialSyllabusRef: input.officialSyllabusRef,
    officialPdfPage: input.officialPdfPage,
    contentOrigin: "official_syllabus_mapped",
    scopeNote: input.scopeNote,
    title: input.title,
    level: input.level,
    pathway: input.pathway,
    strand: input.strand,
    topic: input.topic,
    subtopic: input.subtopic,
    knowledgeComponents: input.knowledgeComponents,
    skills: input.skills,
    observableCompetency: input.observableCompetency,
    slpDimensions: input.slpDimensions,
    difficultyVector: input.difficultyVector,
    estimatedMinutes: input.estimatedMinutes,
    prerequisites: input.prerequisites,
    summary: input.summary,
    conceptSteps: input.conceptSteps,
    visual: input.visual,
    workedExample: input.workedExample,
    guidedItems: input.guided.map((g) => buildPracticeItem(input.id, g)),
    independentItems: input.independent.map((ind) => buildPracticeItem(input.id, ind)),
    transferItem: buildPracticeItem(input.id, input.transfer, true, false),
    retentionItem: buildPracticeItem(input.id, input.retention, false, true),
    parentHomeActivity: input.parentHomeActivity,
    commonMisconceptions: input.misconceptions,
    initialReviewStatus: "in_review",
    authorId: "platform_curriculum_author"
  };
}

// server/data/syllabusBatches/p1p2.ts
var D_EASY = {
  numberComplexity: 1,
  steps: 1,
  abstraction: 1,
  representation: 1,
  contextFamiliarity: 1,
  reasoningDemand: 1,
  languageLoad: 1,
  scaffolding: 3,
  transferDemand: 1
};
var D_MED = {
  numberComplexity: 1,
  steps: 1,
  abstraction: 2,
  representation: 2,
  contextFamiliarity: 1,
  reasoningDemand: 2,
  languageLoad: 1,
  scaffolding: 2,
  transferDemand: 1
};
var BATCH_P1_P2_LESSONS = [
  // 1. P1 Whole Numbers: Numbers up to 100 (p. 31)
  buildSyllabusLesson({
    id: "p1_numbers_100",
    code: "P1-WN-100",
    title: "Numbers up to 100: Place Value & Order",
    level: "P1",
    pathway: "Core",
    strand: "Whole Numbers",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Whole Numbers",
    officialTopicId: "moe25_p1_wn_1",
    officialSyllabusRef: "P1 Whole Numbers 1.1\u20131.7",
    officialPdfPage: 31,
    topic: "Numbers up to 100",
    subtopic: "Counting, tens and ones, ordering, patterns, and ordinal numbers",
    estimatedMinutes: 9,
    prerequisites: [],
    summary: "Group objects into tens and ones to read, compare, order, and spot patterns up to 100.",
    conceptSteps: [
      "A 2-digit number tells how many groups of 10 (tens) and how many single counters (ones) there are.",
      "To compare two 2-digit numbers, check the tens digit first. If tens are equal, compare the ones digit.",
      "Ordinal numbers (1st, 2nd, 3rd \u2026 10th) tell a position in a line rather than a total count."
    ],
    knowledgeComponents: ["Counting by tens and ones", "Tens and ones place value", "Comparing and ordering within 100", "Ordinal positions up to 10th"],
    skills: ["Represent numbers with tens and ones", "Compare two 2-digit numbers", "Continue counting patterns"],
    observableCompetency: "Identify tens and ones, compare 2-digit numbers, extend simple number sequences, and name ordinal positions.",
    slpDimensions: ["conceptual_understanding", "representation_skills", "logical_reasoning"],
    difficultyVector: D_EASY,
    visual: {
      type: "place_value",
      caption: "Adjust the tens and ones sliders to see how 2-digit numbers are built.",
      defaultA: 0,
      defaultB: 4,
      defaultC: 7,
      unit: "blocks"
    },
    workedExample: {
      problem: "Siti has 5 bundles of 10 ice-cream sticks and 8 loose sticks. Which number does she have, and is it greater than 49?",
      steps: [
        { title: "Count the tens", expression: "5 tens = 50", explanation: "Five bundles of 10 make 50." },
        { title: "Add the loose ones", expression: "50 + 8 = 58", explanation: "Eight ones give 58 in total." },
        { title: "Compare tens digits", expression: "5 tens > 4 tens", explanation: "Because 5 tens is greater than 4 tens, 58 is greater than 49." }
      ],
      finalAnswer: "58 (greater than 49)"
    },
    guided: [
      {
        id: "p1_n100_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A box holds 6 groups of 10 marbles and 3 loose marbles. How many marbles are there altogether?",
        contextLabel: "Tens and ones",
        canonicalAnswer: "63",
        unit: "marbles",
        placeholder: "e.g. 63",
        hints: {
          L0: "Check how many full groups of 10 there are and how many extras.",
          L1: "Each group of 10 counts as ten: count 10, 20, 30, 40, 50, 60.",
          L2: "Combine 6 tens (60) with the 3 loose ones.",
          L3: "Write 60 + 3 = ___.",
          L4: "In a similar task, 4 groups of 10 and 2 loose ones make 40 + 2 = 42."
        },
        solutionSummary: "6 tens = 60, and 60 + 3 = 63 marbles.",
        keyTakeaway: "Write the tens digit on the left and the ones digit on the right.",
        slpDimensions: ["conceptual_understanding", "representation_skills"],
        difficulty: D_EASY
      },
      {
        id: "p1_n100_g2",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "Which number is the GREATEST among 39, 42, and 28?",
        contextLabel: "Comparing numbers",
        canonicalAnswer: "b",
        options: [
          { id: "a", label: "39", misconceptionCode: "compare_ones_first", misconceptionSummary: "Compared the ones digit (9) instead of the tens digit.", tutorNote: "9 is the largest ones digit, so check the tens column first: 3 tens vs 4 tens." },
          { id: "b", label: "42", isCorrect: true, tutorNote: "4 tens is greater than 3 tens and 2 tens, so 42 is greatest." },
          { id: "c", label: "28", misconceptionCode: "compare_ones_first", misconceptionSummary: "Focused on 8 ones instead of 2 tens.", tutorNote: "28 only has 2 tens, which is the smallest tens value here." }
        ],
        hints: {
          L0: "Look at the first digit (tens) of each number.",
          L1: "Compare 3 tens, 4 tens, and 2 tens.",
          L2: "Pick the number with the most groups of 10.",
          L3: "Compare 4 tens against 3 tens: which is larger?",
          L4: "For 29, 31, and 18, 31 is greatest because 3 tens beats 2 tens and 1 ten."
        },
        solutionSummary: "42 has 4 tens, which is more than 3 tens (39) and 2 tens (28).",
        keyTakeaway: "Always compare the tens place before the ones place.",
        slpDimensions: ["logical_reasoning"],
        difficulty: D_EASY
      }
    ],
    independent: [
      {
        id: "p1_n100_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Look at the pattern: 24, 34, 44, ___, 64. What is the missing number?",
        contextLabel: "Number sequence",
        canonicalAnswer: "54",
        placeholder: "Missing number",
        hints: {
          L0: "Notice which digit stays the same and which digit changes.",
          L1: "Each number is 10 more than the one before it.",
          L2: "Add 1 ten to 44.",
          L3: "4 tens + 1 ten = ___ tens, with 4 ones.",
          L4: "In the sequence 12, 22, 32, ___, 52, adding 10 to 32 gives 42."
        },
        solutionSummary: "The pattern adds 10 each step: 44 + 10 = 54.",
        keyTakeaway: "Adding 10 increases only the tens digit by 1.",
        slpDimensions: ["logical_reasoning", "procedural_fluency"],
        difficulty: D_MED
      }
    ],
    transfer: {
      id: "p1_n100_t1",
      purpose: "transfer",
      interaction: "single_choice",
      prompt: "Eight children stand in a queue. Ravi is 3rd from the front. How many children stand BEHIND Ravi?",
      contextLabel: "Ordinal numbers in context",
      canonicalAnswer: "b",
      options: [
        { id: "a", label: "3", misconceptionCode: "ordinal_as_remaining", misconceptionSummary: "Repeated Ravi\u2019s position number instead of subtracting from the total.", tutorNote: "3rd means Ravi is child number 3. Count the children after number 3 up to 8." },
        { id: "b", label: "5", isCorrect: true, tutorNote: "Children 4th, 5th, 6th, 7th, and 8th stand behind Ravi \u2014 that is 5 children." },
        { id: "c", label: "6", misconceptionCode: "included_self", misconceptionSummary: "Counted Ravi as standing behind himself.", tutorNote: "Don\u2019t include Ravi himself! Only count positions 4th to 8th." }
      ],
      hints: {
        L0: "Imagine 8 spots numbered 1st to 8th.",
        L1: "Ravi stands on spot 3. Do not count Ravi.",
        L2: "Count how many spots come after spot 3 up to spot 8.",
        L3: "Compute 8 \u2212 3 = ___.",
        L4: "If 6 children queue and one is 2nd, there are 6 \u2212 2 = 4 children behind."
      },
      solutionSummary: "8 \u2212 3 = 5 children stand behind Ravi (positions 4th to 8th).",
      keyTakeaway: "Subtract the position number from the total to find how many are behind.",
      slpDimensions: ["problem_interpretation", "transfer_of_learning"],
      difficulty: D_MED
    },
    retention: {
      id: "p1_n100_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Write the number that has 8 tens and 0 ones.",
      contextLabel: "Place value recall",
      canonicalAnswer: "80",
      placeholder: "Number",
      hints: {
        L0: "Think about how we show zero ones.",
        L1: "Zero holds the ones place so 8 stays in the tens place.",
        L2: "8 groups of 10 with none left over.",
        L3: "Write 8 followed by ___.",
        L4: "5 tens and 0 ones is written as 50."
      },
      solutionSummary: "8 tens and 0 ones is 80.",
      keyTakeaway: "Zero is a placeholder that keeps the tens digit in its spot.",
      slpDimensions: ["knowledge_retention", "knowledge_retrieval"],
      difficulty: D_EASY
    },
    misconceptions: [
      { code: "compare_ones_first", title: "Compares ones digit before tens digit", remediation: "Line numbers vertically under T and O headings and compare T first." },
      { code: "included_self", title: "Includes the named person in \u201Cbehind\u201D count", remediation: "Act out the queue with counters and circle the person separately." }
    ],
    parentHomeActivity: {
      title: "Toothpick bundles",
      setting: "Kitchen table",
      steps: "Use rubber bands to bundle 10 toothpicks or straws at a time, then ask your child to read random piles and compare which pile is larger."
    }
  }),
  // 2. P1 Whole Numbers: Multiplication and Division (p. 31)
  buildSyllabusLesson({
    id: "p1_mult_div_intro",
    code: "P1-WN-03",
    title: "Equal Groups: Multiplication & Division",
    level: "P1",
    pathway: "Core",
    strand: "Whole Numbers",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Whole Numbers",
    officialTopicId: "moe25_p1_wn_3",
    officialSyllabusRef: "P1 Whole Numbers 3.1\u20133.4",
    officialPdfPage: 31,
    topic: "Multiplication and Division",
    subtopic: "Equal groups, \xD7 symbol, multiplying within 40, dividing within 20",
    estimatedMinutes: 9,
    prerequisites: ["p1_numbers_100", "p1_add_sub_20"],
    summary: "See multiplication as joining equal groups and division as sharing or grouping equally.",
    conceptSteps: [
      "When every group has the same number of items, we can use \xD7 instead of adding repeatedly: 3 groups of 4 = 3 \xD7 4 = 12.",
      "Sharing equally means giving one item to each plate at a time until all items are used up.",
      "Grouping equally means putting a fixed number into each bag and counting how many bags you fill."
    ],
    knowledgeComponents: ["Equal groups concept", "Meaning of \xD7 symbol", "Multiplying within 40", "Sharing and grouping within 20"],
    skills: ["Write repeated addition as \xD7", "Multiply equal groups within 40", "Share up to 20 objects equally"],
    observableCompetency: "Solve equal-group multiplication within 40 and equal-sharing or grouping division within 20.",
    slpDimensions: ["conceptual_understanding", "representation_skills", "problem_interpretation"],
    difficultyVector: D_MED,
    visual: {
      type: "area_grid",
      caption: "Treat rows as groups and columns as items in each group to see equal groups clearly.",
      defaultA: 5,
      defaultB: 3,
      unit: "tiles"
    },
    workedExample: {
      problem: "There are 4 trays. Each tray has 6 buns. How many buns are there in all?",
      steps: [
        { title: "Spot equal groups", expression: "4 groups of 6", explanation: "Every tray holds the same number of buns (6)." },
        { title: "Write as multiplication", expression: "4 \xD7 6", explanation: "4 groups of 6 is written 4 \xD7 6." },
        { title: "Skip-count to find total", expression: "6, 12, 18, 24", explanation: "6 + 6 + 6 + 6 = 24 buns." }
      ],
      finalAnswer: "24 buns"
    },
    guided: [
      {
        id: "p1_md_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Write the total: 5 baskets, each holding 4 oranges. What is 5 \xD7 4?",
        contextLabel: "Equal groups",
        canonicalAnswer: "20",
        unit: "oranges",
        placeholder: "Total oranges",
        hints: {
          L0: "There are 5 baskets with the same count in each.",
          L1: "Multiplication adds the same number repeatedly.",
          L2: "Skip-count by 4 five times: 4, 8, 12, \u2026",
          L3: "4 + 4 + 4 + 4 + 4 = ___.",
          L4: "For 3 baskets of 4 oranges, 4 + 4 + 4 = 12."
        },
        solutionSummary: "5 groups of 4 = 4 + 4 + 4 + 4 + 4 = 20 oranges.",
        keyTakeaway: "5 \xD7 4 means 5 equal groups of 4.",
        slpDimensions: ["conceptual_understanding", "procedural_fluency"],
        difficulty: D_EASY
      },
      {
        id: "p1_md_g2",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "Which expression matches 3 + 3 + 3 + 3?",
        contextLabel: "Repeated addition to \xD7",
        canonicalAnswer: "a",
        options: [
          { id: "a", label: "4 \xD7 3", isCorrect: true, tutorNote: "There are 4 equal groups, each with 3." },
          { id: "b", label: "4 + 3", misconceptionCode: "add_groups_and_size", misconceptionSummary: "Added the number of groups and group size instead of multiplying.", tutorNote: "4 + 3 only gives 7, whereas 3 + 3 + 3 + 3 gives 12." },
          { id: "c", label: "3 \xD7 3", misconceptionCode: "miscounted_groups", misconceptionSummary: "Counted 3 groups instead of 4 groups.", tutorNote: "Count how many 3s are written: one, two, three, four." }
        ],
        hints: {
          L0: "Count how many times the number 3 appears.",
          L1: "The first number counts the groups; the second is the size of each group.",
          L2: "There are four 3s.",
          L3: "___ groups of 3 = ___ \xD7 3.",
          L4: "2 + 2 + 2 has three 2s, so it matches 3 \xD7 2."
        },
        solutionSummary: "Four groups of 3 is written as 4 \xD7 3.",
        keyTakeaway: "Always count how many equal groups appear.",
        slpDimensions: ["representation_skills"],
        difficulty: D_EASY
      }
    ],
    independent: [
      {
        id: "p1_md_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "18 stickers are shared equally among 3 friends. How many stickers does each friend get?",
        contextLabel: "Equal sharing (within 20)",
        canonicalAnswer: "6",
        unit: "stickers",
        placeholder: "Stickers each",
        hints: {
          L0: "Every friend must end up with the same number of stickers.",
          L1: "Think: 3 equal groups make 18 altogether.",
          L2: "Deal out 1 sticker to each of the 3 friends until all 18 are gone.",
          L3: "3 \xD7 ___ = 18.",
          L4: "Sharing 12 stickers among 3 friends gives 4 each because 3 \xD7 4 = 12."
        },
        solutionSummary: "18 shared equally among 3 friends gives 6 stickers each (3 \xD7 6 = 18).",
        keyTakeaway: "Division checks which equal group size rebuilds the total.",
        slpDimensions: ["conceptual_understanding", "problem_interpretation"],
        difficulty: D_MED
      }
    ],
    transfer: {
      id: "p1_md_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A baker packs 16 tarts into boxes of 4. How many boxes does she fill?",
      contextLabel: "Equal grouping",
      canonicalAnswer: "4",
      unit: "boxes",
      placeholder: "Boxes filled",
      hints: {
        L0: "Notice we know the size of each box (4), not the number of boxes.",
        L1: "Count how many groups of 4 fit inside 16.",
        L2: "Subtract 4 at a time or skip-count by 4 until reaching 16.",
        L3: "4, 8, 12, 16 \u2192 ___ groups of 4.",
        L4: "Packing 12 tarts into boxes of 4 fills 3 boxes (4, 8, 12)."
      },
      solutionSummary: "4 + 4 + 4 + 4 = 16, so she fills 4 boxes.",
      keyTakeaway: "Grouping asks \u201Chow many equal boxes/bags can we make?\u201D",
      slpDimensions: ["transfer_of_learning", "problem_interpretation"],
      difficulty: D_MED
    },
    retention: {
      id: "p1_md_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "There are 7 pairs of socks. How many socks are there altogether?",
      contextLabel: "Doubles / groups of 2",
      canonicalAnswer: "14",
      unit: "socks",
      placeholder: "Total socks",
      hints: {
        L0: "Remember how many socks are in one pair.",
        L1: "One pair means 2 socks.",
        L2: "Count by 2s seven times.",
        L3: "7 \xD7 2 = ___.",
        L4: "5 pairs of socks make 5 \xD7 2 = 10 socks."
      },
      solutionSummary: "7 \xD7 2 = 14 socks altogether.",
      keyTakeaway: "A pair always means a group of 2.",
      slpDimensions: ["knowledge_retention", "conceptual_understanding"],
      difficulty: D_EASY
    },
    misconceptions: [
      { code: "add_groups_and_size", title: "Adds group count and group size", remediation: "Draw the groups physically and ask whether total items grew faster than simple addition." }
    ],
    parentHomeActivity: {
      title: "Fruit plate sharing",
      setting: "Snack time",
      steps: "Give your child 12 grapes and 3 small bowls to share equally, then ask how many grapes sit in each bowl."
    }
  }),
  // 3. P1 Measurement: Length (p. 32)
  buildSyllabusLesson({
    id: "p1_length_cm",
    code: "P1-ME-01",
    title: "Measuring Length in Centimetres (cm)",
    level: "P1",
    pathway: "Core",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Measurement",
    officialTopicId: "moe25_p1_meas_1",
    officialSyllabusRef: "P1 Length 1.1\u20131.4",
    officialPdfPage: 32,
    topic: "Length",
    subtopic: "Measuring in cm, abbreviation cm, comparing/ordering, drawing line segments",
    estimatedMinutes: 8,
    prerequisites: ["p1_numbers_100"],
    summary: "Line objects up at the 0 cm mark to measure accurately, compare lengths, and order from shortest to longest.",
    conceptSteps: [
      "Always align one end of the object with the 0 mark on the ruler \u2014 not the edge of the ruler plastic.",
      "We write centimetres using the short form cm (for example, 9 cm).",
      "If an object starts at a number other than 0 (say 2 cm) and ends at 7 cm, count the cm jumps between them: 7 \u2212 2 = 5 cm."
    ],
    knowledgeComponents: ["Zero-mark alignment", "Abbreviation cm", "Comparing and ordering lengths in cm"],
    skills: ["Read centimetre rulers accurately", "Find length from non-zero start", "Compare and order cm lengths"],
    observableCompetency: "Measure, compare, and order lengths in whole centimetres using a ruler correctly.",
    slpDimensions: ["conceptual_understanding", "representation_skills", "self_monitoring"],
    difficultyVector: D_EASY,
    visual: {
      type: "area_grid",
      caption: "Each grid square represents 1 cm. Count the squares along the top edge to read length in cm.",
      defaultA: 7,
      defaultB: 2,
      unit: "cm"
    },
    workedExample: {
      problem: "A crayon starts at the 3 cm mark and ends at the 11 cm mark on a ruler. How long is the crayon?",
      steps: [
        { title: "Note the starting mark", expression: "Start = 3 cm", explanation: "It does not start at 0 cm." },
        { title: "Note the ending mark", expression: "End = 11 cm", explanation: "The tip stops at 11 cm." },
        { title: "Subtract start from end", expression: "11 \u2212 3 = 8 cm", explanation: "There are 8 one-centimetre spaces between 3 and 11." }
      ],
      finalAnswer: "8 cm"
    },
    guided: [
      {
        id: "p1_len_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A paper clip starts at 0 cm and ends at 4 cm. A pencil starts at 0 cm and ends at 15 cm. How much longer is the pencil than the paper clip?",
        contextLabel: "Comparing lengths",
        canonicalAnswer: "11",
        unit: "cm",
        placeholder: "Difference in cm",
        hints: {
          L0: "Both objects start at 0 cm, so you can read their exact lengths.",
          L1: "\u201CHow much longer\u201D asks for the difference between the two lengths.",
          L2: "Subtract the shorter length from the longer length.",
          L3: "15 cm \u2212 4 cm = ___ cm.",
          L4: "If a pen is 12 cm and a rubber is 5 cm, the pen is 12 \u2212 5 = 7 cm longer."
        },
        solutionSummary: "15 cm \u2212 4 cm = 11 cm longer.",
        keyTakeaway: "Subtract the shorter length from the longer one to compare.",
        slpDimensions: ["problem_interpretation", "procedural_fluency"],
        difficulty: D_EASY
      },
      {
        id: "p1_len_g2",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "A toy car starts at the 2 cm mark and ends at the 9 cm mark. What is the length of the toy car?",
        contextLabel: "Non-zero ruler reading",
        canonicalAnswer: "b",
        options: [
          { id: "a", label: "9 cm", misconceptionCode: "reads_end_mark_only", misconceptionSummary: "Read the end mark without adjusting for the 2 cm start.", tutorNote: "The car did not start at 0 cm! Count the spaces from 2 to 9." },
          { id: "b", label: "7 cm", isCorrect: true, tutorNote: "From 2 cm to 9 cm is 9 \u2212 2 = 7 cm." },
          { id: "c", label: "11 cm", misconceptionCode: "adds_ruler_marks", misconceptionSummary: "Added start and end marks instead of subtracting.", tutorNote: "Measure the gap between the two marks, not their sum." }
        ],
        hints: {
          L0: "Look closely at where the back of the car is placed.",
          L1: "Length is the number of 1 cm spaces between start and end.",
          L2: "Subtract 2 from 9.",
          L3: "9 \u2212 2 = ___ cm.",
          L4: "From 1 cm to 6 cm is 6 \u2212 1 = 5 cm."
        },
        solutionSummary: "9 cm \u2212 2 cm = 7 cm.",
        keyTakeaway: "When not starting at 0, subtract the starting mark from the ending mark.",
        slpDimensions: ["self_monitoring", "conceptual_understanding"],
        difficulty: D_MED
      }
    ],
    independent: [
      {
        id: "p1_len_i1",
        purpose: "independent_check",
        interaction: "single_choice",
        prompt: "Three ribbons measure: Red 18 cm, Blue 9 cm, Green 14 cm. Which order is from SHORTEST to LONGEST?",
        contextLabel: "Ordering lengths",
        canonicalAnswer: "c",
        options: [
          { id: "a", label: "Red, Green, Blue", misconceptionCode: "reversed_order", misconceptionSummary: "Ordered longest to shortest instead of shortest to longest.", tutorNote: "Check the instruction: shortest first!" },
          { id: "b", label: "Blue, Red, Green", misconceptionCode: "comparison_error", misconceptionSummary: "Placed 18 cm before 14 cm.", tutorNote: "14 cm is shorter than 18 cm." },
          { id: "c", label: "Blue, Green, Red", isCorrect: true, tutorNote: "9 cm < 14 cm < 18 cm." }
        ],
        hints: {
          L0: "Find the smallest number first.",
          L1: "Compare 18, 9, and 14.",
          L2: "9 cm is shortest, followed by 14 cm.",
          L3: "Order: 9 cm, ___, 18 cm.",
          L4: "For 7 cm, 12 cm, 5 cm, shortest to longest is 5, 7, 12."
        },
        solutionSummary: "9 cm < 14 cm < 18 cm, so Blue, Green, Red.",
        keyTakeaway: "Double-check whether the question asks shortest-first or longest-first.",
        slpDimensions: ["logical_reasoning"],
        difficulty: D_EASY
      }
    ],
    transfer: {
      id: "p1_len_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A broken ruler starts at the 5 cm mark. Mei measures a ribbon that reaches the 17 cm mark. How long is the ribbon?",
      contextLabel: "Broken ruler puzzle",
      canonicalAnswer: "12",
      unit: "cm",
      placeholder: "Ribbon length",
      hints: {
        L0: "The 0 cm end of the ruler is missing, so start counting at 5 cm.",
        L1: "Find the distance between 5 cm and 17 cm.",
        L2: "Subtract the starting mark from the ending mark.",
        L3: "17 \u2212 5 = ___ cm.",
        L4: "On a ruler starting at 4 cm, reaching 10 cm means 10 \u2212 4 = 6 cm."
      },
      solutionSummary: "17 cm \u2212 5 cm = 12 cm.",
      keyTakeaway: "Even on a broken ruler, End \u2212 Start always gives exact length.",
      slpDimensions: ["transfer_of_learning", "problem_interpretation"],
      difficulty: D_MED
    },
    retention: {
      id: "p1_len_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "A straw is 13 cm long. Amir cuts off 5 cm. How long is the straw now?",
      contextLabel: "Length subtraction",
      canonicalAnswer: "8",
      unit: "cm",
      placeholder: "Remaining cm",
      hints: {
        L0: "Cutting off makes the straw shorter.",
        L1: "Subtract the piece removed from the original length.",
        L2: "Compute 13 minus 5.",
        L3: "13 \u2212 5 = ___ cm.",
        L4: "A 10 cm string with 3 cm cut off leaves 7 cm."
      },
      solutionSummary: "13 cm \u2212 5 cm = 8 cm left.",
      keyTakeaway: "Include the unit cm so everyone knows what you measured.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_EASY
    },
    misconceptions: [
      { code: "reads_end_mark_only", title: "Reads end mark ignoring start mark", remediation: "Highlight the start and end marks and physically count the jumps between them." }
    ],
    parentHomeActivity: {
      title: "Ruler treasure hunt",
      setting: "Living room",
      steps: "Find 3 small household items (spoon, eraser, toothbrush), line each up at the 0 cm mark, and order them from shortest to longest."
    }
  }),
  // 4. P1 Measurement: Time (p. 32)
  buildSyllabusLesson({
    id: "p1_time_5min",
    code: "P1-ME-02",
    title: "Telling Time to 5 Minutes, am & pm",
    level: "P1",
    pathway: "Core",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Measurement",
    officialTopicId: "moe25_p1_meas_2",
    officialSyllabusRef: "P1 Time 2.1\u20132.4",
    officialPdfPage: 32,
    topic: "Time",
    subtopic: "Telling time to 5 minutes, am/pm, h/min, 1 h and 30 min duration",
    estimatedMinutes: 8,
    prerequisites: ["p1_numbers_100"],
    summary: "Read clock hands to the nearest 5 minutes, distinguish am from pm, and find 1 hour or half-hour durations.",
    conceptSteps: [
      "The short hand shows the hour; the long hand counts minutes in jumps of 5 around the clock (1 \u2192 5 min, 6 \u2192 30 min, 9 \u2192 45 min).",
      "Use am for morning times (midnight to just before noon) and pm for afternoon and evening times (noon to just before midnight).",
      "One full hour is 60 min (written h and min); half an hour is 30 min."
    ],
    knowledgeComponents: ["Hour and minute hands", "Skip-counting by 5s for minutes", "am and pm", "1 h and half-hour durations"],
    skills: ["Read analog time to 5 minutes", "Choose am or pm accurately", "Add 1 hour or 30 minutes"],
    observableCompetency: "Tell time to 5 minutes using am/pm and state times 1 hour or 30 minutes later.",
    slpDimensions: ["representation_skills", "conceptual_understanding", "problem_interpretation"],
    difficultyVector: D_EASY,
    visual: {
      type: "angle_dial",
      caption: "Watch the sweep around the circle \u2014 a full turn is 60 minutes (1 h) and a half turn is 30 minutes.",
      defaultA: 90,
      defaultB: 1,
      unit: "\xB0"
    },
    workedExample: {
      problem: "Recess starts at 10:00 am and lasts half an hour. What time does recess end?",
      steps: [
        { title: "Convert half an hour", expression: "Half an hour = 30 min", explanation: "Half of 60 minutes is 30 minutes." },
        { title: "Add to start time", expression: "10:00 am + 30 min = 10:30 am", explanation: "The hour stays 10, minutes become 30." },
        { title: "Keep am/pm check", expression: "Still morning \u2192 am", explanation: "It has not passed 12:00 noon." }
      ],
      finalAnswer: "10:30 am"
    },
    guided: [
      {
        id: "p1_t_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "The long minute hand points directly to the 7 on a clock. How many minutes past the hour is it?",
        contextLabel: "Minute hand reading",
        canonicalAnswer: "35",
        unit: "min",
        placeholder: "Minutes",
        hints: {
          L0: "Each big number on the clock stands for 5 minutes.",
          L1: "Skip-count by 5 starting at 12 \u2192 1 (5), 2 (10), \u2026",
          L2: "Stop when you reach 7.",
          L3: "7 \xD7 5 = ___ minutes.",
          L4: "When the minute hand points to 4, that is 4 \xD7 5 = 20 minutes past."
        },
        solutionSummary: "7 \xD7 5 = 35 minutes past the hour.",
        keyTakeaway: "Multiply the number the minute hand points to by 5.",
        slpDimensions: ["representation_skills", "procedural_fluency"],
        difficulty: D_EASY
      },
      {
        id: "p1_t_g2",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "Daniel wakes up and eats breakfast at 7:15. Should he write am or pm?",
        contextLabel: "Using am and pm",
        canonicalAnswer: "a",
        options: [
          { id: "a", label: "7:15 am", isCorrect: true, tutorNote: "Breakfast in the morning happens between midnight and noon, so we write am." },
          { id: "b", label: "7:15 pm", misconceptionCode: "am_pm_swap", misconceptionSummary: "Confused evening pm with morning am.", tutorNote: "7:15 pm is in the evening around dinner time." }
        ],
        hints: {
          L0: "Think whether breakfast is in the morning or at night.",
          L1: "Morning times use am; afternoon/evening times use pm.",
          L2: "Waking up happens before 12 noon.",
          L3: "Choose 7:15 ___ (morning).",
          L4: "Going to bed at 9:00 is 9:00 pm; going to school at 7:00 is 7:00 am."
        },
        solutionSummary: "Morning breakfast is 7:15 am.",
        keyTakeaway: "am = morning before noon; pm = afternoon/evening after noon.",
        slpDimensions: ["problem_interpretation"],
        difficulty: D_EASY
      }
    ],
    independent: [
      {
        id: "p1_t_i1",
        purpose: "independent_check",
        interaction: "single_choice",
        prompt: "A cartoon starts at 4:20 pm and ends 1 h later. What time does it end?",
        contextLabel: "1-hour duration",
        canonicalAnswer: "c",
        options: [
          { id: "a", label: "4:21 pm", misconceptionCode: "added_to_minutes_not_hour", misconceptionSummary: "Added 1 to minutes instead of hours.", tutorNote: "1 h means 1 full hour, not 1 minute!" },
          { id: "b", label: "5:20 am", misconceptionCode: "am_pm_swap", misconceptionSummary: "Switched pm to am unnecessarily.", tutorNote: "Adding 1 hour to 4:20 pm stays in the afternoon." },
          { id: "c", label: "5:20 pm", isCorrect: true, tutorNote: "The hour increases from 4 to 5, keeping 20 minutes and pm." }
        ],
        hints: {
          L0: "Check what \u201C1 h\u201D stands for.",
          L1: "Adding 1 hour moves the hour number forward by 1.",
          L2: "Minutes (:20) stay unchanged.",
          L3: "4 \u2192 5, minutes stay :20, period stays ___.",
          L4: "1 h after 2:10 pm is 3:10 pm."
        },
        solutionSummary: "4:20 pm + 1 h = 5:20 pm.",
        keyTakeaway: "Adding 1 h changes the hour only and leaves the minutes alone.",
        slpDimensions: ["conceptual_understanding", "procedural_fluency"],
        difficulty: D_EASY
      }
    ],
    transfer: {
      id: "p1_t_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "Reading club starts at 2:00 pm and finishes at 2:30 pm. How many minutes long is reading club?",
      contextLabel: "Half-hour duration",
      canonicalAnswer: "30",
      unit: "min",
      placeholder: "Minutes",
      hints: {
        L0: "Look at how the minutes change from :00 to :30.",
        L1: "The hour is still 2, so just compare the minute numbers.",
        L2: "Find 30 \u2212 0.",
        L3: "That is half an hour = ___ min.",
        L4: "From 9:00 am to 9:30 am is 30 minutes."
      },
      solutionSummary: "2:00 pm to 2:30 pm is 30 minutes (half an hour).",
      keyTakeaway: "30 minutes is half an hour.",
      slpDimensions: ["transfer_of_learning"],
      difficulty: D_EASY
    },
    retention: {
      id: "p1_t_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "How many minutes are there in 1 full hour?",
      contextLabel: "Time fact recall",
      canonicalAnswer: "60",
      unit: "min",
      placeholder: "Minutes",
      hints: {
        L0: "Picture the minute hand making one complete loop around 12 numbers.",
        L1: "Each of the 12 numbers represents 5 minutes.",
        L2: "Compute 12 \xD7 5.",
        L3: "1 h = ___ min.",
        L4: "Half an hour is 30 min, so a full hour is double that."
      },
      solutionSummary: "1 hour = 60 minutes.",
      keyTakeaway: "Memorise 1 h = 60 min and half hour = 30 min.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_EASY
    },
    misconceptions: [
      { code: "added_to_minutes_not_hour", title: "Confuses h and min abbreviations", remediation: "Always read h aloud as \u201Chours\u201D and min as \u201Cminutes\u201D before adding." }
    ],
    parentHomeActivity: {
      title: "Clock check-ins",
      setting: "Daily routine",
      steps: "At dinner, bedtime, and breakfast, ask your child to read the clock to the nearest 5 minutes and say whether it is am or pm."
    }
  }),
  // 5. P1 Geometry: 2D Shapes (p. 32)
  buildSyllabusLesson({
    id: "p1_2d_shapes",
    code: "P1-GE-01",
    title: "2D Shapes: Naming & Combining Figures",
    level: "P1",
    pathway: "Core",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Geometry",
    officialTopicId: "moe25_p1_geo_1",
    officialSyllabusRef: "P1 2D Shapes 1.1\u20131.4",
    officialPdfPage: 32,
    topic: "2D Shapes",
    subtopic: "Rectangle, square, triangle, circle, half circle, quarter circle",
    estimatedMinutes: 7,
    prerequisites: [],
    summary: "Identify flat 2D shapes by sides and corners, and see how figures are built from smaller shapes.",
    conceptSteps: [
      "A square has 4 equal straight sides and 4 corners. A rectangle has 4 straight sides and 4 corners where opposite sides are equal.",
      "A triangle has 3 straight sides and 3 corners. A circle is round with 1 curved side and 0 corners.",
      "Cut a circle into 2 equal pieces to make half circles, or 4 equal pieces to make quarter circles."
    ],
    knowledgeComponents: ["6 core 2D shapes", "Straight vs curved sides", "Composing figures from 2D shapes"],
    skills: ["Classify 2D shapes by sides and corners", "Combine half/quarter circles into wholes"],
    observableCompetency: "Name, classify, and compose figures using rectangles, squares, triangles, circles, half circles, and quarter circles.",
    slpDimensions: ["representation_skills", "conceptual_understanding"],
    difficultyVector: D_EASY,
    visual: {
      type: "area_grid",
      caption: "Set length equal to breadth to build a square, or make them different to build a rectangle.",
      defaultA: 4,
      defaultB: 4,
      unit: "units"
    },
    workedExample: {
      problem: "How many quarter circles are needed to form 1 complete circle?",
      steps: [
        { title: "Meaning of quarter", expression: "1 quarter = 1 out of 4 equal parts", explanation: "Four equal slices fit into one whole circle." },
        { title: "Count slices", expression: "4 quarter circles = 1 circle", explanation: "Putting all 4 corners together at the centre rebuilds the circle." }
      ],
      finalAnswer: "4 quarter circles"
    },
    guided: [
      {
        id: "p1_2d_g1",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "Which shape has 3 straight sides and 3 corners?",
        contextLabel: "Shape properties",
        canonicalAnswer: "b",
        options: [
          { id: "a", label: "Square", misconceptionCode: "side_count_confusion", misconceptionSummary: "Confused 4 sides with 3 sides.", tutorNote: "A square has 4 equal straight sides." },
          { id: "b", label: "Triangle", isCorrect: true, tutorNote: "\u201CTri\u201D means three \u2014 3 straight sides and 3 corners." },
          { id: "c", label: "Half circle", misconceptionCode: "curved_vs_straight", misconceptionSummary: "Did not distinguish curved edge from straight edges.", tutorNote: "A half circle has 1 straight side and 1 curved side." }
        ],
        hints: {
          L0: "Count the sides carefully: straight or curved?",
          L1: "The word part \u201Ctri-\u201D means three.",
          L2: "Rule out shapes with curved sides or 4 sides.",
          L3: "Choose the 3-sided shape.",
          L4: "A rectangle has 4 straight sides; a triangle has 3."
        },
        solutionSummary: "A triangle has 3 straight sides and 3 corners.",
        keyTakeaway: "Count both straight sides and curved sides to classify shapes.",
        slpDimensions: ["conceptual_understanding", "representation_skills"],
        difficulty: D_EASY
      },
      {
        id: "p1_2d_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "How many straight sides does a half circle have?",
        contextLabel: "Half circle parts",
        canonicalAnswer: "1",
        unit: "side",
        placeholder: "Straight sides",
        hints: {
          L0: "Picture cutting a round pancake straight across the middle.",
          L1: "One edge is curved; the cut edge is straight.",
          L2: "Count ONLY the straight edge.",
          L3: "There is ___ straight edge.",
          L4: "A whole circle has 0 straight edges; cutting it creates 1 flat edge per half."
        },
        solutionSummary: "A half circle has 1 straight side and 1 curved side.",
        keyTakeaway: "Straight means flat like a ruler; curved means bent like a wheel.",
        slpDimensions: ["representation_skills"],
        difficulty: D_EASY
      }
    ],
    independent: [
      {
        id: "p1_2d_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "How many quarter circles are needed to make 2 whole circles?",
        contextLabel: "Combining shapes",
        canonicalAnswer: "8",
        unit: "quarter circles",
        placeholder: "Total pieces",
        hints: {
          L0: "First think how many quarter circles make 1 circle.",
          L1: "4 quarter circles make 1 full circle.",
          L2: "Now make 2 full circles.",
          L3: "4 + 4 = ___.",
          L4: "To make 2 circles from half circles takes 2 + 2 = 4 half circles."
        },
        solutionSummary: "4 quarter circles make 1 circle, so 2 circles need 4 + 4 = 8 quarter circles.",
        keyTakeaway: "Build one whole first, then add for multiple wholes.",
        slpDimensions: ["logical_reasoning", "representation_skills"],
        difficulty: D_MED
      }
    ],
    transfer: {
      id: "p1_2d_t1",
      purpose: "transfer",
      interaction: "single_choice",
      prompt: "Amir joins two identical squares side by side with no gap. What new shape does he make?",
      contextLabel: "Composing 2D figures",
      canonicalAnswer: "a",
      options: [
        { id: "a", label: "Rectangle", isCorrect: true, tutorNote: "The top and bottom sides become twice as long while left and right stay the same \u2014 a rectangle!" },
        { id: "b", label: "Triangle", misconceptionCode: "side_count_confusion", misconceptionSummary: "Thought joining 2 squares makes 3 sides.", tutorNote: "Count the outer edges: there are still 4 straight edges." },
        { id: "c", label: "Square", misconceptionCode: "ignores_side_length", misconceptionSummary: "Did not notice one pair of sides became longer.", tutorNote: "Now the width is longer than the height, so all 4 sides are no longer equal." }
      ],
      hints: {
        L0: "Draw two equal squares touching along one side.",
        L1: "Trace around the outside of the combined shape.",
        L2: "It has 4 straight sides, and opposite sides are equal \u2014 wait, are all 4 equal?",
        L3: "Two opposite sides are longer than the other two.",
        L4: "Joining two identical squares makes a longer 4-sided rectangle."
      },
      solutionSummary: "Opposite sides are equal and longer than the other pair, forming a rectangle.",
      keyTakeaway: "A rectangle can be made by putting two squares side by side.",
      slpDimensions: ["transfer_of_learning", "representation_skills"],
      difficulty: D_MED
    },
    retention: {
      id: "p1_2d_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "How many corners does a circle have?",
      contextLabel: "Shape recall",
      canonicalAnswer: "0",
      unit: "corners",
      placeholder: "Corners",
      hints: {
        L0: "Run your finger around a coin or ring.",
        L1: "Corners only happen where two sides meet sharply.",
        L2: "A circle is completely smooth and round.",
        L3: "Count = ___.",
        L4: "A triangle has 3 corners; a round circle has none."
      },
      solutionSummary: "A circle has 0 corners.",
      keyTakeaway: "A circle has 1 continuous curved side and 0 corners.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_EASY
    },
    misconceptions: [
      { code: "curved_vs_straight", title: "Calls curved edges straight sides", remediation: "Test edges against a flat ruler \u2014 if it bends away, it is curved." }
    ],
    parentHomeActivity: {
      title: "Paper shape collage",
      setting: "Craft corner",
      steps: "Cut squares, triangles, and circles from scrap paper, then cut a circle into halves and quarters to build a robot or house."
    }
  }),
  // 6. P1 Statistics: Picture Graphs (p. 32)
  buildSyllabusLesson({
    id: "p1_picture_graphs",
    code: "P1-ST-01",
    title: "Reading & Interpreting Picture Graphs",
    level: "P1",
    pathway: "Core",
    strand: "Data Analysis",
    moeStrand: "Statistics",
    moeSubStrand: "Data Representation and Interpretation",
    officialTopicId: "moe25_p1_stat_1",
    officialSyllabusRef: "P1 Picture Graphs 1.1",
    officialPdfPage: 32,
    topic: "Picture Graphs",
    subtopic: "Reading and comparing data where each picture represents 1 item",
    estimatedMinutes: 7,
    prerequisites: ["p1_numbers_100"],
    summary: "Count symbols in a picture graph to find totals, most/least, and simple differences.",
    conceptSteps: [
      "In a P1 picture graph, each picture stands for 1 real object.",
      "Check the title and row labels first so you know what each row counts.",
      "To find \u201Chow many more\u201D, match symbols one-to-one and count the extra pictures in the longer row."
    ],
    knowledgeComponents: ["Reading category labels", "One-to-one symbol counting", "Comparing most/least and differences"],
    skills: ["Count symbols accurately", "Find total across categories", "Compare two rows by subtraction"],
    observableCompetency: "Interpret P1 picture graphs to answer total, comparison, and most/least questions.",
    slpDimensions: ["representation_skills", "problem_interpretation", "logical_reasoning"],
    difficultyVector: D_EASY,
    visual: {
      type: "bar_model",
      caption: "Compare the shaded units against the whole bar just like comparing rows in a picture graph.",
      defaultA: 3,
      defaultB: 7,
      defaultC: 2,
      unit: "books"
    },
    workedExample: {
      problem: "A sticker graph shows: Stars = 6, Hearts = 4, Smiley faces = 8. How many more Smiley faces than Hearts?",
      steps: [
        { title: "Read the two rows", expression: "Smiley = 8, Hearts = 4", explanation: "Ignore Stars because the question does not ask about Stars." },
        { title: "Find the difference", expression: "8 \u2212 4 = 4", explanation: "There are 4 extra smiley faces." }
      ],
      finalAnswer: "4 more smiley faces"
    },
    guided: [
      {
        id: "p1_pg_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Favourite fruit graph (each picture = 1 child): Apples: 5, Bananas: 7, Pears: 3. How many children voted altogether?",
        contextLabel: "Graph total",
        canonicalAnswer: "15",
        unit: "children",
        placeholder: "Total children",
        hints: {
          L0: "\u201CAltogether\u201D means combine all three rows.",
          L1: "Read the three counts: 5, 7, and 3.",
          L2: "Make a 10 first: 7 + 3 = 10.",
          L3: "Now add 5 to 10.",
          L4: "If counts were 4, 6, and 2, the total is 4 + 6 + 2 = 12."
        },
        solutionSummary: "5 + 7 + 3 = 15 children altogether.",
        keyTakeaway: "Look for pairs that make 10 when adding three graph rows.",
        slpDimensions: ["representation_skills", "procedural_fluency"],
        difficulty: D_EASY
      },
      {
        id: "p1_pg_g2",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "Same graph \u2014 Apples: 5, Bananas: 7, Pears: 3. Which fruit is the LEAST popular?",
        contextLabel: "Least popular category",
        canonicalAnswer: "c",
        options: [
          { id: "a", label: "Apples", misconceptionCode: "misread_label", misconceptionSummary: "Picked middle count instead of smallest count.", tutorNote: "Apples has 5 votes \u2014 check which row has the fewest." },
          { id: "b", label: "Bananas", misconceptionCode: "most_vs_least", misconceptionSummary: "Confused \u201Cleast\u201D with \u201Cmost\u201D.", tutorNote: "Bananas has 7 votes, which is the MOST popular." },
          { id: "c", label: "Pears", isCorrect: true, tutorNote: "Pears has only 3 votes, the smallest count." }
        ],
        hints: {
          L0: "Check what \u201Cleast\u201D means: smallest or largest?",
          L1: "Compare 5, 7, and 3.",
          L2: "3 is the smallest number.",
          L3: "Which fruit has 3 votes?",
          L4: "In Cats: 4, Dogs: 6, Fish: 1, Fish is least with 1."
        },
        solutionSummary: "Pears has only 3 votes, so it is the least popular.",
        keyTakeaway: "Read \u201Cmost\u201D vs \u201Cleast\u201D carefully before choosing a row.",
        slpDimensions: ["problem_interpretation"],
        difficulty: D_EASY
      }
    ],
    independent: [
      {
        id: "p1_pg_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Books read graph (1 icon = 1 book): Lin: 9, Kumar: 4, Siti: 6. How many fewer books did Kumar read than Lin?",
        contextLabel: "Comparing two rows",
        canonicalAnswer: "5",
        unit: "books",
        placeholder: "Difference",
        hints: {
          L0: "Pick only the rows for Lin and Kumar.",
          L1: "\u201CHow many fewer\u201D asks for the difference.",
          L2: "Subtract Kumar\u2019s count (4) from Lin\u2019s count (9).",
          L3: "9 \u2212 4 = ___ books.",
          L4: "If A has 8 and B has 5, B has 8 \u2212 5 = 3 fewer."
        },
        solutionSummary: "9 \u2212 4 = 5 fewer books.",
        keyTakeaway: "Ignore rows the question does not ask about.",
        slpDimensions: ["problem_interpretation", "logical_reasoning"],
        difficulty: D_EASY
      }
    ],
    transfer: {
      id: "p1_pg_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "Pets graph: Cats: 4, Dogs: 6, Hamsters: 2. Next week, 3 more children get Cats. How many more Cats than Hamsters will there be?",
      contextLabel: "Updated picture graph",
      canonicalAnswer: "5",
      unit: "more",
      placeholder: "Difference",
      hints: {
        L0: "Update the Cats row first before comparing.",
        L1: "Cats starts at 4 and gains 3 more.",
        L2: "New Cats total is 4 + 3 = 7.",
        L3: "Compare 7 Cats with 2 Hamsters: 7 \u2212 2 = ___.",
        L4: "If 2 birds join 3 birds (making 5), comparing to 1 turtle gives 5 \u2212 1 = 4 more."
      },
      solutionSummary: "Cats becomes 4 + 3 = 7. Then 7 \u2212 2 = 5 more Cats than Hamsters.",
      keyTakeaway: "Update changing data first, then compare the updated counts.",
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      difficulty: D_MED
    },
    retention: {
      id: "p1_pg_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Toy blocks graph: Red: 8, Blue: 5. How many more Red blocks than Blue blocks?",
      contextLabel: "Difference recall",
      canonicalAnswer: "3",
      unit: "blocks",
      placeholder: "Difference",
      hints: {
        L0: "Subtract the smaller row from the bigger row.",
        L1: "8 minus 5 gives the extra red blocks.",
        L2: "Count up from 5 to 8.",
        L3: "8 \u2212 5 = ___.",
        L4: "6 vs 2 gives 6 \u2212 2 = 4 more."
      },
      solutionSummary: "8 \u2212 5 = 3 more Red blocks.",
      keyTakeaway: "Counting up from the smaller row checks subtraction quickly.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_EASY
    },
    misconceptions: [
      { code: "most_vs_least", title: "Swaps most and least", remediation: "Underline \u201Cmost\u201D (tallest row) or \u201Cleast\u201D (shortest row) before answering." }
    ],
    parentHomeActivity: {
      title: "Snack tally chart",
      setting: "Weekend kitchen",
      steps: "Draw a quick picture graph of grapes, crackers, and apple slices on a plate, and ask your child which has the most and how many more."
    }
  }),
  // 7. P2 Whole Numbers: Addition and Subtraction (p. 33)
  buildSyllabusLesson({
    id: "p2_add_sub_1000",
    code: "P2-WN-02",
    title: "3-Digit Addition & Subtraction Algorithms",
    level: "P2",
    pathway: "Core",
    strand: "Whole Numbers",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Whole Numbers",
    officialTopicId: "moe25_p2_wn_2",
    officialSyllabusRef: "P2 Whole Numbers 2.1\u20132.2",
    officialPdfPage: 33,
    topic: "Addition and Subtraction",
    subtopic: "Up to 3-digit algorithms with renaming and mental calculations",
    estimatedMinutes: 10,
    prerequisites: ["p1_add_sub_20", "p2_place_value_1000"],
    summary: "Add and subtract up to 3-digit numbers with careful place-value renaming and mental shortcuts.",
    conceptSteps: [
      "Always line up Hundreds, Tens, and Ones columns before adding or subtracting from right to left.",
      "In addition, rename 10 ones as 1 ten (or 10 tens as 1 hundred) and write it neatly above the next column.",
      "In subtraction, if the top digit is smaller than the bottom digit, regroup 1 ten into 10 ones before subtracting."
    ],
    knowledgeComponents: ["Column alignment (H, T, O)", "Renaming in addition", "Regrouping in subtraction", "Mental \xB1 ones/tens/hundreds"],
    skills: ["Add 3-digit numbers with renaming", "Subtract 3-digit numbers with regrouping", "Add/subtract hundreds mentally"],
    observableCompetency: "Compute 3-digit sums and differences accurately using vertical algorithms and mental strategies.",
    slpDimensions: ["procedural_fluency", "conceptual_understanding", "self_monitoring"],
    difficultyVector: D_MED,
    visual: {
      type: "place_value",
      caption: "Model hundreds, tens, and ones so you can see how 1 ten trades for 10 ones.",
      defaultA: 3,
      defaultB: 4,
      defaultC: 5,
      unit: "blocks"
    },
    workedExample: {
      problem: "Find 364 + 158.",
      steps: [
        { title: "Add ones", expression: "4 + 8 = 12 \u2192 write 2, carry 1 ten", explanation: "12 ones = 1 ten 2 ones." },
        { title: "Add tens", expression: "6 + 5 + 1 = 12 tens \u2192 write 2, carry 1 hundred", explanation: "12 tens = 1 hundred 2 tens." },
        { title: "Add hundreds", expression: "3 + 1 + 1 = 5 hundreds", explanation: "Combine to read 522." }
      ],
      finalAnswer: "522"
    },
    guided: [
      {
        id: "p2_as_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Calculate 247 + 300 mentally.",
        contextLabel: "Mental addition of hundreds",
        canonicalAnswer: "547",
        placeholder: "Sum",
        hints: {
          L0: "Notice only the hundreds place changes.",
          L1: "Add 3 hundreds to 2 hundreds.",
          L2: "Keep the 4 tens and 7 ones the same.",
          L3: "5 hundreds, 4 tens, 7 ones = ___.",
          L4: "165 + 200 changes 1 hundred to 3 hundreds \u2192 365."
        },
        solutionSummary: "247 + 300 = 547.",
        keyTakeaway: "Adding 300 changes only the hundreds digit.",
        slpDimensions: ["procedural_fluency", "conceptual_understanding"],
        difficulty: D_EASY
      },
      {
        id: "p2_as_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Find 412 \u2212 135.",
        contextLabel: "Subtraction with regrouping",
        canonicalAnswer: "277",
        placeholder: "Difference",
        hints: {
          L0: "Start in the ones place: can you take 5 from 2?",
          L1: "Regroup 1 ten from 1 ten leaving 0 tens, making 12 ones.",
          L2: "12 \u2212 5 = 7 ones. Next regroup 1 hundred so 10 tens \u2212 3 tens = 7 tens.",
          L3: "Finally subtract hundreds: 3 \u2212 1 = ___.",
          L4: "For 312 \u2212 124: ones 12\u22124=8, tens 10\u22122=8, hundreds 2\u22121=1 \u2192 188."
        },
        solutionSummary: "412 \u2212 135 = 277. Check: 277 + 135 = 412.",
        keyTakeaway: "Check subtraction by adding the answer back to the smaller number.",
        slpDimensions: ["procedural_fluency", "self_monitoring"],
        difficulty: D_MED
      }
    ],
    independent: [
      {
        id: "p2_as_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "A school library has 286 English books and 149 Chinese books. How many books are there altogether?",
        contextLabel: "3-digit addition word problem",
        canonicalAnswer: "435",
        unit: "books",
        placeholder: "Total books",
        hints: {
          L0: "Combine both counts using addition.",
          L1: "Add ones: 6 + 9 = 15 (write 5, carry 1 ten).",
          L2: "Add tens: 8 + 4 + 1 = 13 (write 3, carry 1 hundred).",
          L3: "Add hundreds: 2 + 1 + 1 = ___.",
          L4: "176 + 138: ones 14, tens 11, hundreds 3 \u2192 314."
        },
        solutionSummary: "286 + 149 = 435 books altogether.",
        keyTakeaway: "Do not forget the carried ten or hundred!",
        slpDimensions: ["problem_interpretation", "procedural_fluency"],
        difficulty: D_MED
      }
    ],
    transfer: {
      id: "p2_as_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A shop started with 500 pencils. It sold 128 in the morning and 95 in the afternoon. How many pencils are left?",
      contextLabel: "Two-step subtraction",
      canonicalAnswer: "277",
      unit: "pencils",
      placeholder: "Leftover pencils",
      hints: {
        L0: "First find how many pencils were sold in total.",
        L1: "Add 128 + 95 (tip: 95 is 5 less than 100).",
        L2: "Total sold = 223. Now subtract from 500.",
        L3: "500 \u2212 223 = ___.",
        L4: "If 500 started and 150 + 50 = 200 were sold, 300 remain."
      },
      solutionSummary: "Sold 128 + 95 = 223. Remaining: 500 \u2212 223 = 277 pencils.",
      keyTakeaway: "Combining what was sold first reduces tricky zero-regrouping steps.",
      slpDimensions: ["multi_step_problem_solving", "strategy_selection"],
      difficulty: { ...D_MED, steps: 2 }
    },
    retention: {
      id: "p2_as_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Find 630 \u2212 200 mentally.",
      contextLabel: "Mental hundreds subtraction",
      canonicalAnswer: "430",
      placeholder: "Difference",
      hints: {
        L0: "Subtract only in the hundreds place.",
        L1: "6 hundreds minus 2 hundreds.",
        L2: "Keep the 30 intact.",
        L3: "4 hundreds and 30 = ___.",
        L4: "750 \u2212 300 = 450."
      },
      solutionSummary: "630 \u2212 200 = 430.",
      keyTakeaway: "Subtracting multiples of 100 leaves tens and ones untouched.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_EASY
    },
    misconceptions: [
      { code: "flip_subtraction", title: "Subtracts smaller digit from larger regardless of row", remediation: "Use base-ten blocks to show you cannot take 5 from 2 without trading 1 ten." }
    ],
    parentHomeActivity: {
      title: "Grocery receipt rounding & sum",
      setting: "Supermarket",
      steps: "Pick two prices rounded to whole dollars or cents under 500\xA2 and check who computes the difference mentally first."
    }
  }),
  // 8. P2 Whole Numbers: Multiplication and Division (p. 33)
  buildSyllabusLesson({
    id: "p2_mult_div_tables",
    code: "P2-WN-03",
    title: "Multiplication Tables of 2, 3, 4, 5 & 10",
    level: "P2",
    pathway: "Core",
    strand: "Whole Numbers",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Whole Numbers",
    officialTopicId: "moe25_p2_wn_3",
    officialSyllabusRef: "P2 Whole Numbers 3.1\u20133.5",
    officialPdfPage: 33,
    topic: "Multiplication and Division",
    subtopic: "Tables of 2, 3, 4, 5, 10, \xF7 symbol, inverse fact families",
    estimatedMinutes: 9,
    prerequisites: ["p1_mult_div_intro"],
    summary: "Build fluency with the 2, 3, 4, 5, and 10 times tables and link \xD7 and \xF7 as opposite operations.",
    conceptSteps: [
      "Multiplication and division belong to the same fact family: if 4 \xD7 5 = 20, then 5 \xD7 4 = 20, 20 \xF7 4 = 5, and 20 \xF7 5 = 4.",
      "To multiply by 4 quickly, double the number and double it again.",
      "Use \xF7 to show equal sharing or grouping, and check your answer by multiplying back."
    ],
    knowledgeComponents: ["Tables of 2, 3, 4, 5, 10", "Division symbol \xF7", "Inverse relationship \xD7 \u2194 \xF7"],
    skills: ["Recall multiplication facts", "Solve \xF7 using matching \xD7 fact", "Write 4 facts in a family"],
    observableCompetency: "Multiply and divide fluently within the 2, 3, 4, 5, and 10 multiplication tables.",
    slpDimensions: ["knowledge_retrieval", "procedural_fluency", "conceptual_understanding"],
    difficultyVector: D_MED,
    visual: {
      type: "area_grid",
      caption: "Rows \xD7 columns gives the total; total \xF7 rows gives columns.",
      defaultA: 7,
      defaultB: 4,
      unit: "squares"
    },
    workedExample: {
      problem: "A teacher shares 27 markers equally among 3 tables. Find 27 \xF7 3.",
      steps: [
        { title: "Flip to multiplication", expression: "3 \xD7 ___ = 27", explanation: "Think of the 3 times table." },
        { title: "Use known fact", expression: "3 \xD7 9 = 27", explanation: "Nine groups of 3 make 27." },
        { title: "Write division result", expression: "27 \xF7 3 = 9", explanation: "Each table gets 9 markers." }
      ],
      finalAnswer: "9 markers"
    },
    guided: [
      {
        id: "p2_mdt_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "What is 8 \xD7 4?",
        contextLabel: "4 times table",
        canonicalAnswer: "32",
        placeholder: "Product",
        hints: {
          L0: "Use doubling: multiplying by 4 is double, then double again.",
          L1: "Double 8 first.",
          L2: "8 + 8 = 16.",
          L3: "Now double 16: 16 + 16 = ___.",
          L4: "For 6 \xD7 4: double 6 is 12, double 12 is 24."
        },
        solutionSummary: "8 \xD7 4 = 32 (double 8 is 16, double 16 is 32).",
        keyTakeaway: "Double-double solves any \xD7 4 fact reliably.",
        slpDimensions: ["procedural_fluency", "strategy_selection"],
        difficulty: D_EASY
      },
      {
        id: "p2_mdt_g2",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "Which division fact belongs to the same family as 5 \xD7 9 = 45?",
        contextLabel: "Fact family link",
        canonicalAnswer: "b",
        options: [
          { id: "a", label: "45 \xF7 9 = 6", misconceptionCode: "wrong_fact", misconceptionSummary: "Mismatched quotient with known product.", tutorNote: "Check back: 9 \xD7 6 = 54, not 45." },
          { id: "b", label: "45 \xF7 5 = 9", isCorrect: true, tutorNote: "Because 5 \xD7 9 = 45, dividing 45 by 5 returns 9." },
          { id: "c", label: "9 \xF7 5 = 45", misconceptionCode: "reversed_dividend", misconceptionSummary: "Put the smaller number before the \xF7 sign.", tutorNote: "Start a whole-number division fact with the total (45)." }
        ],
        hints: {
          L0: "Division starts with the largest number (the whole).",
          L1: "Use only the three numbers 5, 9, and 45.",
          L2: "Test by multiplying the quotient and divisor.",
          L3: "45 \xF7 5 = ___.",
          L4: "For 3 \xD7 7 = 21, the matching facts are 21 \xF7 3 = 7 and 21 \xF7 7 = 3."
        },
        solutionSummary: "45 \xF7 5 = 9 uses the exact same three numbers as 5 \xD7 9 = 45.",
        keyTakeaway: "Check every division answer by multiplying back.",
        slpDimensions: ["conceptual_understanding", "logical_reasoning"],
        difficulty: D_EASY
      }
    ],
    independent: [
      {
        id: "p2_mdt_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "70 pencils are packed into boxes of 10. How many boxes are filled?",
        contextLabel: "10 times table division",
        canonicalAnswer: "7",
        unit: "boxes",
        placeholder: "Number of boxes",
        hints: {
          L0: "Count by tens until reaching 70.",
          L1: "Think: how many tens make 70?",
          L2: "___ \xD7 10 = 70.",
          L3: "70 \xF7 10 = ___.",
          L4: "50 \xF7 10 = 5 because 5 \xD7 10 = 50."
        },
        solutionSummary: "70 \xF7 10 = 7 boxes.",
        keyTakeaway: "Dividing a multiple of 10 by 10 tells how many tens are inside.",
        slpDimensions: ["knowledge_retrieval", "procedural_fluency"],
        difficulty: D_EASY
      }
    ],
    transfer: {
      id: "p2_mdt_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "Chairs are arranged in rows of 4. There are 24 chairs in total. If 2 more rows are added, how many chairs are there altogether?",
      contextLabel: "Two-step rows problem",
      canonicalAnswer: "32",
      unit: "chairs",
      placeholder: "Total chairs",
      hints: {
        L0: "Find how many chairs are in the 2 new rows.",
        L1: "Each row holds 4 chairs.",
        L2: "2 \xD7 4 = 8 new chairs.",
        L3: "Add the new chairs to 24: 24 + 8 = ___.",
        L4: "If 20 chairs have 1 new row of 4 added, the total is 24 chairs."
      },
      solutionSummary: "2 \xD7 4 = 8 new chairs. 24 + 8 = 32 chairs altogether.",
      keyTakeaway: "Sometimes adding the extra group directly saves a division step!",
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      difficulty: { ...D_MED, steps: 2 }
    },
    retention: {
      id: "p2_mdt_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Find 35 \xF7 5.",
      contextLabel: "5 times table recall",
      canonicalAnswer: "7",
      placeholder: "Quotient",
      hints: {
        L0: "Count by 5s to reach 35.",
        L1: "Think: 5 \xD7 ___ = 35.",
        L2: "5, 10, 15, 20, 25, 30, 35.",
        L3: "Count how many 5s you said.",
        L4: "30 \xF7 5 = 6 because 5 \xD7 6 = 30."
      },
      solutionSummary: "35 \xF7 5 = 7.",
      keyTakeaway: "Skip-counting by 5s gives instant division checks.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_EASY
    },
    misconceptions: [
      { code: "reversed_dividend", title: "Writes smaller number first in division", remediation: "Always read \xF7 as \u201Cshared from a total of ___\u201D." }
    ],
    parentHomeActivity: {
      title: "Fact-family triangle cards",
      setting: "Study desk",
      steps: "Write 20 at the top of a paper triangle, 4 and 5 at the bottom, cover one corner, and ask your child to state the missing \xD7 or \xF7 fact."
    }
  }),
  // 9. P2 Fractions: Addition and Subtraction of like fractions (p. 33)
  buildSyllabusLesson({
    id: "p2_like_fractions_add_sub",
    code: "P2-FR-02",
    title: "Adding & Subtracting Like Fractions",
    level: "P2",
    pathway: "Core",
    strand: "Fractions & Decimals",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Fractions",
    officialTopicId: "moe25_p2_frac_2",
    officialSyllabusRef: "P2 Fractions 2.1",
    officialPdfPage: 33,
    topic: "Addition and Subtraction",
    subtopic: "Like fractions within one whole, denominators up to 12",
    estimatedMinutes: 8,
    prerequisites: ["p2_fraction_parts"],
    summary: "Add and subtract fractions with the same denominator while keeping the equal-part size unchanged.",
    conceptSteps: [
      "Like fractions share the exact same denominator \u2014 every slice is the same size.",
      "Add or subtract ONLY the numerators (how many slices). Keep the denominator the same!",
      "A full whole has numerator equal to denominator (e.g. 8/8 = 1 whole)."
    ],
    knowledgeComponents: ["Same-denominator addition", "Same-denominator subtraction", "Fraction equal to 1 whole"],
    skills: ["Add like fractions within 1", "Subtract a fraction from 1 whole", "Keep denominator unchanged"],
    observableCompetency: "Add and subtract like fractions within one whole with denominators up to 12.",
    slpDimensions: ["conceptual_understanding", "representation_skills", "procedural_fluency"],
    difficultyVector: D_MED,
    visual: {
      type: "fraction_strips",
      caption: "All parts have the same size. Shade extra parts to see why the denominator never adds together.",
      defaultA: 3,
      defaultB: 8,
      defaultC: 8
    },
    workedExample: {
      problem: "A pizza is cut into 8 equal slices. Wei eats 2/8 and Nora eats 3/8. What fraction of the pizza is eaten?",
      steps: [
        { title: "Check denominators", expression: "Both are eighths (/8)", explanation: "The slice size is the same." },
        { title: "Add numerators only", expression: "2/8 + 3/8 = 5/8", explanation: "2 slices + 3 slices = 5 slices out of 8." }
      ],
      finalAnswer: "5/8 of the pizza"
    },
    guided: [
      {
        id: "p2_lf_g1",
        purpose: "guided_practice",
        interaction: "fraction_input",
        prompt: "Calculate 2/7 + 3/7.",
        contextLabel: "Adding like fractions",
        canonicalAnswer: "5/7",
        placeholder: "e.g. 5/7",
        hints: {
          L0: "Are the slice sizes (denominators) the same?",
          L1: "Add ONLY the top numbers; keep the bottom number 7.",
          L2: "2 sevenths + 3 sevenths.",
          L3: "(2 + 3)/7 = ___/7.",
          L4: "1/6 + 4/6 = 5/6 because 1 + 4 = 5 sixths."
        },
        solutionSummary: "2/7 + 3/7 = 5/7.",
        keyTakeaway: "Never add the denominators of like fractions.",
        slpDimensions: ["conceptual_understanding", "procedural_fluency"],
        difficulty: D_EASY
      },
      {
        id: "p2_lf_g2",
        purpose: "guided_practice",
        interaction: "fraction_input",
        prompt: "Find 9/10 \u2212 4/10.",
        contextLabel: "Subtracting like fractions",
        canonicalAnswer: "5/10",
        acceptedEquivalents: ["1/2"],
        placeholder: "e.g. 5/10",
        hints: {
          L0: "Both fractions are tenths.",
          L1: "Subtract the top numbers only.",
          L2: "Keep 10 as the denominator.",
          L3: "(9 \u2212 4)/10 = ___/10.",
          L4: "7/9 \u2212 2/9 = 5/9."
        },
        solutionSummary: "9/10 \u2212 4/10 = 5/10 (which equals 1/2).",
        keyTakeaway: "The denominator names the piece size; subtracting pieces keeps the size.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_EASY
      }
    ],
    independent: [
      {
        id: "p2_lf_i1",
        purpose: "independent_check",
        interaction: "fraction_input",
        prompt: "Ben had 1 whole waffle. He ate 3/8 of it. What fraction of the waffle is left?",
        contextLabel: "Subtracting from 1 whole",
        canonicalAnswer: "5/8",
        placeholder: "Fraction left",
        hints: {
          L0: "Rewrite 1 whole as eighths.",
          L1: "1 whole = 8/8.",
          L2: "Subtract 3/8 from 8/8.",
          L3: "8/8 \u2212 3/8 = ___/8.",
          L4: "From 1 whole, eating 2/5 leaves 5/5 \u2212 2/5 = 3/5."
        },
        solutionSummary: "1 \u2212 3/8 = 8/8 \u2212 3/8 = 5/8.",
        keyTakeaway: "Write 1 whole as n/n to match the denominator.",
        slpDimensions: ["conceptual_understanding", "problem_interpretation"],
        difficulty: D_MED
      }
    ],
    transfer: {
      id: "p2_lf_t1",
      purpose: "transfer",
      interaction: "fraction_input",
      prompt: "A ribbon is cut into 12 equal strips. Mia uses 4/12 and Ken uses 5/12. What fraction of the ribbon is STILL UNUSED?",
      contextLabel: "Two-step fraction remainder",
      canonicalAnswer: "3/12",
      acceptedEquivalents: ["1/4"],
      placeholder: "Unused fraction",
      hints: {
        L0: "First find how much ribbon was used altogether.",
        L1: "Add 4/12 + 5/12.",
        L2: "9/12 was used out of 12/12.",
        L3: "12/12 \u2212 9/12 = ___/12.",
        L4: "If 2/9 + 3/9 = 5/9 is used, 9/9 \u2212 5/9 = 4/9 stays unused."
      },
      solutionSummary: "Used = 9/12. Unused = 12/12 \u2212 9/12 = 3/12 (or 1/4).",
      keyTakeaway: "Read carefully whether the question asks for \u201Cused\u201D or \u201Cleft\u201D.",
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      difficulty: { ...D_MED, steps: 2 }
    },
    retention: {
      id: "p2_lf_r1",
      purpose: "retention_check",
      interaction: "fraction_input",
      prompt: "What fraction must be added to 5/9 to make 1 whole?",
      contextLabel: "Complement to 1",
      canonicalAnswer: "4/9",
      placeholder: "Missing fraction",
      hints: {
        L0: "Think what 1 whole equals in ninths.",
        L1: "1 whole = 9/9.",
        L2: "Find the missing top number: 5 + ___ = 9.",
        L3: "Write ___/9.",
        L4: "3/7 + 4/7 = 7/7 = 1 whole."
      },
      solutionSummary: "5/9 + 4/9 = 9/9 = 1 whole.",
      keyTakeaway: "Fractions making 1 whole have numerators summing to the denominator.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_EASY
    },
    misconceptions: [
      { code: "adds_denominators", title: "Adds both numerators and denominators", remediation: "Show with paper strips that 1/4 + 1/4 makes 2/4 (bigger), never 2/8 (smaller)." }
    ],
    parentHomeActivity: {
      title: "Chocolate bar fraction sum",
      setting: "Snack time",
      steps: "Use a segmented chocolate bar (e.g. 8 or 10 squares) and ask your child to state the fraction eaten and fraction left as each person takes a piece."
    }
  }),
  // 10. P2 Measurement: Length, Mass and Volume (p. 34)
  buildSyllabusLesson({
    id: "p2_length_mass_vol",
    code: "P2-ME-01",
    title: "Length (m), Mass (kg/g) & Volume (\u2113)",
    level: "P2",
    pathway: "Core",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Measurement",
    officialTopicId: "moe25_p2_meas_1",
    officialSyllabusRef: "P2 Length, Mass and Volume 1.1\u20131.3",
    officialPdfPage: 34,
    topic: "Length, Mass and Volume",
    subtopic: "Units m, kg, g, \u2113 and comparing/ordering measures",
    estimatedMinutes: 8,
    prerequisites: ["p1_length_cm", "p2_add_sub_1000"],
    summary: "Choose the right metric unit (m, cm, kg, g, \u2113) and compare masses, lengths, and liquid volumes.",
    conceptSteps: [
      "Use metres (m) for long lengths like rooms and trees; use cm for small objects like pencils.",
      "Use kilograms (kg) for heavy items like a school bag; use grams (g) for light items like a biscuit or key.",
      "Use litres (\u2113) to measure how much liquid a jug, pail, or fish tank holds."
    ],
    knowledgeComponents: ["Choosing appropriate units m/cm/kg/g/\u2113", "Comparing like-unit measures", "Simple word problems with units"],
    skills: ["Select sensible metric unit", "Order masses/lengths/volumes", "Add/subtract identical units"],
    observableCompetency: "Select appropriate units (m, g, kg, \u2113) and solve comparison problems within the same unit.",
    slpDimensions: ["conceptual_understanding", "problem_interpretation", "self_monitoring"],
    difficultyVector: D_EASY,
    visual: {
      type: "bar_model",
      caption: "Compare equal unit blocks for mass (g/kg) or volume (\u2113) just like a weighing bar model.",
      defaultA: 4,
      defaultB: 6,
      defaultC: 5,
      unit: "g"
    },
    workedExample: {
      problem: "A watermelon weighs 4 kg. A bunch of grapes weighs 1 kg. How much heavier is the watermelon?",
      steps: [
        { title: "Check both units match", expression: "Both are in kg", explanation: "Same unit allows direct subtraction." },
        { title: "Subtract lighter from heavier", expression: "4 kg \u2212 1 kg = 3 kg", explanation: "The watermelon is 3 kg heavier." }
      ],
      finalAnswer: "3 kg"
    },
    guided: [
      {
        id: "p2_lmv_g1",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "Which unit is MOST suitable to measure the mass of a paperclip?",
        contextLabel: "Choosing metric units",
        canonicalAnswer: "a",
        options: [
          { id: "a", label: "g (grams)", isCorrect: true, tutorNote: "A paperclip is very light, about 1 g." },
          { id: "b", label: "kg (kilograms)", misconceptionCode: "wrong_unit_scale", misconceptionSummary: "Picked kg for a very light object.", tutorNote: "1 kg is about the mass of a big bag of sugar \u2014 way heavier than a paperclip!" },
          { id: "c", label: "\u2113 (litres)", misconceptionCode: "volume_vs_mass", misconceptionSummary: "Picked a liquid volume unit for mass.", tutorNote: "Litres measure liquid volume, not mass." }
        ],
        hints: {
          L0: "Is the question asking about length, mass, or liquid?",
          L1: "A paperclip is very light \u2014 lighter than an apple.",
          L2: "Small masses are measured in grams (g).",
          L3: "Choose between g and kg.",
          L4: "A rice sack uses kg; a single coin uses g."
        },
        solutionSummary: "Grams (g) are best for very light objects like a paperclip.",
        keyTakeaway: "Match the unit to BOTH what you measure and how big it is.",
        slpDimensions: ["conceptual_understanding", "self_monitoring"],
        difficulty: D_EASY
      },
      {
        id: "p2_lmv_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A bucket holds 14 \u2113 of water. Mei pours out 6 \u2113 to water plants. How many litres remain?",
        contextLabel: "Liquid volume subtraction",
        canonicalAnswer: "8",
        unit: "\u2113",
        placeholder: "Litres left",
        hints: {
          L0: "Both measurements are already in litres (\u2113).",
          L1: "Pouring out removes liquid.",
          L2: "Subtract 6 from 14.",
          L3: "14 \u2212 6 = ___ \u2113.",
          L4: "If 12 \u2113 has 5 \u2113 poured out, 7 \u2113 stays."
        },
        solutionSummary: "14 \u2113 \u2212 6 \u2113 = 8 \u2113 remain.",
        keyTakeaway: "Check units match before subtracting.",
        slpDimensions: ["problem_interpretation", "procedural_fluency"],
        difficulty: D_EASY
      }
    ],
    independent: [
      {
        id: "p2_lmv_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Bag A has a mass of 350 g. Bag B is 120 g heavier than Bag A. What is the mass of Bag B?",
        contextLabel: "Mass comparison",
        canonicalAnswer: "470",
        unit: "g",
        placeholder: "Mass in g",
        hints: {
          L0: "Notice which bag is heavier: Bag B.",
          L1: "\u201CHeavier than\u201D tells us to add 120 g to Bag A.",
          L2: "Compute 350 + 120.",
          L3: "300+100=400, 50+20=70 \u2192 ___ g.",
          L4: "If X is 200 g and Y is 50 g heavier, Y is 250 g."
        },
        solutionSummary: "350 g + 120 g = 470 g.",
        keyTakeaway: "Underline \u201Cheavier\u201D or \u201Clighter\u201D to pick + or \u2212.",
        slpDimensions: ["problem_interpretation", "procedural_fluency"],
        difficulty: D_MED
      }
    ],
    transfer: {
      id: "p2_lmv_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A painter needs 25 \u2113 of paint. He buys 4 tins of 5 \u2113 each. How many MORE litres does he still need?",
      contextLabel: "Volume with multiplication",
      canonicalAnswer: "5",
      unit: "\u2113",
      placeholder: "More litres needed",
      hints: {
        L0: "First find how much paint he already bought.",
        L1: "4 tins \xD7 5 \u2113 each.",
        L2: "He already has 20 \u2113.",
        L3: "Compare to the 25 \u2113 needed: 25 \u2212 20 = ___.",
        L4: "Buying 3 tins of 5 \u2113 (15 \u2113) when needing 18 \u2113 leaves 3 \u2113 still needed."
      },
      solutionSummary: "4 \xD7 5 = 20 \u2113 bought. 25 \u2212 20 = 5 \u2113 still needed.",
      keyTakeaway: "Find what you have first, then subtract from the target.",
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      difficulty: { ...D_MED, steps: 2 }
    },
    retention: {
      id: "p2_lmv_r1",
      purpose: "retention_check",
      interaction: "single_choice",
      prompt: "Which is best measured in metres (m)?",
      contextLabel: "Unit recall",
      canonicalAnswer: "b",
      options: [
        { id: "a", label: "Length of an eraser", misconceptionCode: "wrong_unit_scale", misconceptionSummary: "Used m for a small object.", tutorNote: "An eraser is only a few cm long." },
        { id: "b", label: "Length of a classroom", isCorrect: true, tutorNote: "A classroom is several metres long." },
        { id: "c", label: "Mass of an orange", misconceptionCode: "volume_vs_mass", misconceptionSummary: "Used a length unit for mass.", tutorNote: "Mass uses g or kg, not metres." }
      ],
      hints: {
        L0: "Eliminate anything asking about weight/mass.",
        L1: "One metre is about the length of a large adult step.",
        L2: "Pick the object much longer than a ruler.",
        L3: "Classroom vs eraser.",
        L4: "A bus length uses metres; a stamp uses cm."
      },
      solutionSummary: "The length of a classroom is best measured in metres (m).",
      keyTakeaway: "A metre is about the height of a door handle from the floor.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_EASY
    },
    misconceptions: [
      { code: "wrong_unit_scale", title: "Picks kg/m for tiny objects or g/cm for huge ones", remediation: "Compare everyday anchors: 1 g \u2248 paperclip, 1 kg \u2248 sugar pack, 1 m \u2248 doorway width." }
    ],
    parentHomeActivity: {
      title: "Pantry unit labels",
      setting: "Kitchen cupboard",
      steps: "Read labels on cereal boxes (g), rice bags (kg), and milk cartons (\u2113) and sort them into heavy/light or liquid/solid."
    }
  }),
  // 11. P2 Measurement: Time (p. 34)
  buildSyllabusLesson({
    id: "p2_time_convert",
    code: "P2-ME-02",
    title: "Time to the Minute & Converting h/min",
    level: "P2",
    pathway: "Core",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Measurement",
    officialTopicId: "moe25_p2_meas_2",
    officialSyllabusRef: "P2 Time 2.1\u20132.3",
    officialPdfPage: 34,
    topic: "Time",
    subtopic: "Telling time to 1 minute, converting h and min \u2194 minutes only",
    estimatedMinutes: 8,
    prerequisites: ["p1_time_5min"],
    summary: "Tell time to the exact minute and convert cleanly between hours + minutes and minutes only.",
    conceptSteps: [
      "Between any two big clock numbers there are 5 tiny ticks, each standing for 1 minute.",
      "To convert hours and minutes to minutes only: multiply hours by 60, then add the extra minutes.",
      "To convert minutes to hours and minutes: pull out groups of 60 minutes (each 60 min = 1 h)."
    ],
    knowledgeComponents: ["Minute-tick reading", "Converting h & min \u2192 min", "Converting min \u2192 h & min"],
    skills: ["Multiply hours by 60", "Split minutes into 60s and remainder"],
    observableCompetency: "Convert accurately between hours/minutes and minutes only in everyday contexts.",
    slpDimensions: ["procedural_fluency", "conceptual_understanding", "problem_interpretation"],
    difficultyVector: D_MED,
    visual: {
      type: "number_bond",
      caption: "Split total minutes into a block of 60 (1 hour) and leftover minutes.",
      defaultA: 60,
      defaultB: 25,
      defaultC: 85,
      labelA: "1 hour (60 min)",
      unit: "min"
    },
    workedExample: {
      problem: "Convert 1 h 35 min into minutes.",
      steps: [
        { title: "Convert hours", expression: "1 h = 60 min", explanation: "One hour contains 60 minutes." },
        { title: "Add remaining minutes", expression: "60 + 35 = 95 min", explanation: "Combine to get total minutes." }
      ],
      finalAnswer: "95 min"
    },
    guided: [
      {
        id: "p2_tc_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A movie lasts 1 h 45 min. How many minutes is that altogether?",
        contextLabel: "h & min to min",
        canonicalAnswer: "105",
        unit: "min",
        placeholder: "Total minutes",
        hints: {
          L0: "Remember 1 hour is NOT 100 minutes!",
          L1: "1 h = 60 min.",
          L2: "Add 60 and 45.",
          L3: "60 + 40 = 100, then + 5 = ___.",
          L4: "1 h 20 min = 60 + 20 = 80 min."
        },
        solutionSummary: "60 + 45 = 105 minutes.",
        keyTakeaway: "Always use 60 minutes per hour, never 100.",
        slpDimensions: ["conceptual_understanding", "procedural_fluency"],
        difficulty: D_EASY
      },
      {
        id: "p2_tc_g2",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "Convert 130 min into hours and minutes.",
        contextLabel: "min to h & min",
        canonicalAnswer: "c",
        options: [
          { id: "a", label: "1 h 30 min", misconceptionCode: "base_100_time", misconceptionSummary: "Treated 100 min as 1 h.", tutorNote: "1 h is 60 min, so 1 h 30 min is only 90 min!" },
          { id: "b", label: "2 h 30 min", misconceptionCode: "time_remainder_error", misconceptionSummary: "Took 100 min for 2 hours instead of 120 min.", tutorNote: "2 h = 120 min; 120 + 30 = 150 min." },
          { id: "c", label: "2 h 10 min", isCorrect: true, tutorNote: "2 \xD7 60 = 120 min, leaving 130 \u2212 120 = 10 min." }
        ],
        hints: {
          L0: "How many full groups of 60 fit inside 130?",
          L1: "1 h = 60 min; 2 h = 120 min.",
          L2: "Subtract 120 from 130 to get leftover minutes.",
          L3: "2 h ___ min.",
          L4: "75 min = 60 + 15 = 1 h 15 min."
        },
        solutionSummary: "130 = 120 + 10 = 2 h 10 min.",
        keyTakeaway: "Know 1 h = 60, 2 h = 120, 3 h = 180.",
        slpDimensions: ["procedural_fluency", "self_monitoring"],
        difficulty: D_MED
      }
    ],
    independent: [
      {
        id: "p2_tc_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "How many minutes are in 2 h 15 min?",
        contextLabel: "Converting 2 hours + minutes",
        canonicalAnswer: "135",
        unit: "min",
        placeholder: "Minutes",
        hints: {
          L0: "Convert 2 hours first.",
          L1: "2 \xD7 60 = 120 min.",
          L2: "Add the extra 15 minutes.",
          L3: "120 + 15 = ___.",
          L4: "2 h 10 min = 120 + 10 = 130 min."
        },
        solutionSummary: "120 + 15 = 135 minutes.",
        keyTakeaway: "Multiply hours by 60, then add leftover minutes.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_MED
      }
    ],
    transfer: {
      id: "p2_tc_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "Ravi practised piano for 40 min. Siti practised for 1 h 10 min. How many minutes MORE did Siti practise than Ravi?",
      contextLabel: "Comparing mixed time units",
      canonicalAnswer: "30",
      unit: "min",
      placeholder: "Difference in min",
      hints: {
        L0: "Convert Siti\u2019s time to minutes so both match.",
        L1: "1 h 10 min = 60 + 10 = 70 min.",
        L2: "Compare 70 min and 40 min.",
        L3: "70 \u2212 40 = ___ min.",
        L4: "Compare 1 h 5 min (65 min) and 50 min \u2192 15 min difference."
      },
      solutionSummary: "Siti: 70 min. Difference: 70 \u2212 40 = 30 minutes.",
      keyTakeaway: "Convert to the same unit (minutes) before comparing.",
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      difficulty: { ...D_MED, steps: 2 }
    },
    retention: {
      id: "p2_tc_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "The minute hand is 3 tiny ticks past the number 4. How many minutes past the hour is it?",
      contextLabel: "Time to the exact minute",
      canonicalAnswer: "23",
      unit: "min",
      placeholder: "Minutes",
      hints: {
        L0: "Find what number 4 stands for in minutes first.",
        L1: "4 \xD7 5 = 20 minutes.",
        L2: "Add 3 tiny 1-minute ticks.",
        L3: "20 + 3 = ___.",
        L4: "2 ticks past the 6 is 30 + 2 = 32 minutes."
      },
      solutionSummary: "4 \u2192 20 min, plus 3 ticks = 23 minutes past the hour.",
      keyTakeaway: "Jump by 5s to the nearest big number, then count by 1s.",
      slpDimensions: ["knowledge_retention", "representation_skills"],
      difficulty: D_EASY
    },
    misconceptions: [
      { code: "base_100_time", title: "Uses 100 minutes per hour instead of 60", remediation: "Always draw a 60-minute bond bar before converting hours and minutes." }
    ],
    parentHomeActivity: {
      title: "Car or MRT trip timer",
      setting: "Commute",
      steps: "Read a trip duration like 85 min on a transit app and ask your child to say it in hours and minutes."
    }
  }),
  // 12. P2 Geometry: 2D Shape Patterns (p. 34)
  buildSyllabusLesson({
    id: "p2_2d_patterns",
    code: "P2-GE-01",
    title: "2D Shape Patterns by Size, Shape & Orientation",
    level: "P2",
    pathway: "Core",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Geometry",
    officialTopicId: "moe25_p2_geo_1",
    officialSyllabusRef: "P2 2D Shapes 1.1",
    officialPdfPage: 34,
    topic: "2D Shapes",
    subtopic: "Completing patterns by size, shape, colour, or orientation",
    estimatedMinutes: 7,
    prerequisites: ["p1_2d_shapes"],
    summary: "Find the repeating core unit in a 2D pattern when size, shape, colour, or turn changes.",
    conceptSteps: [
      "A repeating pattern always has a core unit that repeats over and over again.",
      "Check all 4 attributes: shape, size, colour, and orientation (which way it faces or points).",
      "Spot where the core restarts to predict the next shape cleanly."
    ],
    knowledgeComponents: ["Repeating pattern core", "4 attributes: size/shape/colour/orientation"],
    skills: ["Identify the repeating unit", "Predict the next attribute in sequence"],
    observableCompetency: "Complete 2D shape patterns changing along one or two attributes.",
    slpDimensions: ["logical_reasoning", "representation_skills"],
    difficultyVector: D_EASY,
    visual: {
      type: "angle_dial",
      caption: "Turn the dial by 90\xB0 steps to see how orientation changes even when shape and size stay identical.",
      defaultA: 90,
      defaultB: 1,
      unit: "\xB0"
    },
    workedExample: {
      problem: "Pattern: Big Circle, Small Square, Big Circle, Small Square, ___. What comes next?",
      steps: [
        { title: "Find repeating core", expression: "[Big Circle, Small Square]", explanation: "These two items repeat together." },
        { title: "Extend the pattern", expression: "Next = Big Circle", explanation: "After Small Square, the core starts again." }
      ],
      finalAnswer: "Big Circle"
    },
    guided: [
      {
        id: "p2_pat_g1",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "Look at the pattern: \u25B2(red), \u25B2(red), \u25CF(blue), \u25B2(red), \u25B2(red), \u25CF(blue), ___. What comes next?",
        contextLabel: "Core unit pattern",
        canonicalAnswer: "a",
        options: [
          { id: "a", label: "\u25B2(red)", isCorrect: true, tutorNote: "The repeating unit is [\u25B2red, \u25B2red, \u25CFblue], so \u25B2red starts the next copy." },
          { id: "b", label: "\u25CF(blue)", misconceptionCode: "ignored_core_length", misconceptionSummary: "Alternated directly instead of noticing the pair of red triangles.", tutorNote: "Look closely \u2014 there are TWO red triangles before each blue circle." },
          { id: "c", label: "\u25B2(blue)", misconceptionCode: "mixed_attributes", misconceptionSummary: "Mixed the shape of item 1 with the colour of item 3.", tutorNote: "Triangles in this pattern are always red." }
        ],
        hints: {
          L0: "Group the shapes where the sequence repeats.",
          L1: "The core has 3 shapes: two red triangles, one blue circle.",
          L2: "We just finished a blue circle.",
          L3: "Start the core over again.",
          L4: "In [\u2605, \u2605, \u25A0], after \u25A0 comes \u2605."
        },
        solutionSummary: "Core is [\u25B2red, \u25B2red, \u25CFblue], so \u25B2(red) comes next.",
        keyTakeaway: "Bracket the repeating unit before guessing the next piece.",
        slpDimensions: ["logical_reasoning", "representation_skills"],
        difficulty: D_EASY
      },
      {
        id: "p2_pat_g2",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "An arrow turns clockwise each step: \u2191, \u2192, \u2193, \u2190, \u2191, ___. Which way does it point next?",
        contextLabel: "Orientation pattern",
        canonicalAnswer: "b",
        options: [
          { id: "a", label: "\u2193", misconceptionCode: "skipped_orientation_step", misconceptionSummary: "Skipped one quarter-turn.", tutorNote: "Go one quarter-turn clockwise from \u2191." },
          { id: "b", label: "\u2192", isCorrect: true, tutorNote: "Clockwise from \u2191 is \u2192 (right)." },
          { id: "c", label: "\u2190", misconceptionCode: "wrong_turn_direction", misconceptionSummary: "Turned anti-clockwise instead of clockwise.", tutorNote: "Check the first two steps: \u2191 goes to \u2192." }
        ],
        hints: {
          L0: "Trace the arrow like clock hands.",
          L1: "Up \u2192 Right \u2192 Down \u2192 Left repeats.",
          L2: "Look at what came directly after \u2191 the first time.",
          L3: "After \u2191 comes ___.",
          L4: "In [N, E, S, W, N, ___], E comes right after N."
        },
        solutionSummary: "Clockwise quarter-turns go \u2191, \u2192, \u2193, \u2190, so \u2192 follows \u2191.",
        keyTakeaway: "Orientation patterns rotate a shape without changing its size or name.",
        slpDimensions: ["logical_reasoning"],
        difficulty: D_EASY
      }
    ],
    independent: [
      {
        id: "p2_pat_i1",
        purpose: "independent_check",
        interaction: "single_choice",
        prompt: "A row has 2 attributes changing: Small \u25A0, Medium \u25A0, Big \u25A0, Small \u25A0, Medium \u25A0, ___. What is missing?",
        contextLabel: "Size pattern",
        canonicalAnswer: "c",
        options: [
          { id: "a", label: "Small \u25A0", misconceptionCode: "restarted_early", misconceptionSummary: "Skipped the third size in the cycle.", tutorNote: "Each cycle has Small, Medium, and Big." },
          { id: "b", label: "Medium \u25A0", misconceptionCode: "restarted_early", misconceptionSummary: "Repeated the previous item.", tutorNote: "Size grows bigger on the 3rd item." },
          { id: "c", label: "Big \u25A0", isCorrect: true, tutorNote: "The 3-step cycle is Small, Medium, Big." }
        ],
        hints: {
          L0: "The shape stays \u25A0; only size changes.",
          L1: "List the sizes in order.",
          L2: "Small \u2192 Medium \u2192 Big.",
          L3: "After Medium comes ___.",
          L4: "In [S, M, L, S, M, ___], L completes the group."
        },
        solutionSummary: "The cycle is Small, Medium, Big, so Big \u25A0 comes next.",
        keyTakeaway: "Track each changing attribute separately.",
        slpDimensions: ["logical_reasoning"],
        difficulty: D_EASY
      }
    ],
    transfer: {
      id: "p2_pat_t1",
      purpose: "transfer",
      interaction: "single_choice",
      prompt: "A pattern repeats [Small \u25CF, Big \u25B2, Small \u25A0] over and over. What will the 7th shape be?",
      contextLabel: "Predicting position in pattern",
      canonicalAnswer: "a",
      options: [
        { id: "a", label: "Small \u25CF", isCorrect: true, tutorNote: "Positions 1, 4, 7 all start a fresh group of 3 \u2192 Small \u25CF." },
        { id: "b", label: "Big \u25B2", misconceptionCode: "off_by_one_position", misconceptionSummary: "Counted to position 8 instead of 7.", tutorNote: "Count 1-2-3, 4-5-6, 7!" },
        { id: "c", label: "Small \u25A0", misconceptionCode: "off_by_one_position", misconceptionSummary: "Picked the end of group 2 (position 6).", tutorNote: "6 is the end of the 2nd group, so 7 starts the 3rd." }
      ],
      hints: {
        L0: "Number the pattern 1, 2, 3, then repeat 4, 5, 6, 7.",
        L1: "Two full groups of 3 use 6 shapes.",
        L2: "Shape 7 starts the third group.",
        L3: "What is the 1st shape in the core?",
        L4: "With a core of 3, positions 1, 4, and 7 always match."
      },
      solutionSummary: "Two groups take 6 places, so position 7 starts again at Small \u25CF.",
      keyTakeaway: "Count groups of the core length to jump to later positions.",
      slpDimensions: ["transfer_of_learning", "logical_reasoning"],
      difficulty: D_MED
    },
    retention: {
      id: "p2_pat_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "A pattern core has 4 shapes: [\u25CF, \u25A0, \u25B2, \u2605]. How many shapes appear in 3 full repeats?",
      contextLabel: "Core repeat count",
      canonicalAnswer: "12",
      unit: "shapes",
      placeholder: "Total shapes",
      hints: {
        L0: "Multiply the core length by the number of repeats.",
        L1: "1 repeat = 4 shapes.",
        L2: "3 repeats = 4 + 4 + 4.",
        L3: "3 \xD7 4 = ___.",
        L4: "3 repeats of a 2-shape core make 6 shapes."
      },
      solutionSummary: "3 \xD7 4 = 12 shapes.",
      keyTakeaway: "Groups \xD7 core length = total items.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_EASY
    },
    misconceptions: [
      { code: "wrong_turn_direction", title: "Confuses clockwise with anti-clockwise", remediation: "Compare turns against an analog wall clock (12 \u2192 3 \u2192 6 \u2192 9)." }
    ],
    parentHomeActivity: {
      title: "Cutlery table pattern",
      setting: "Dinner table",
      steps: "Create a spoon/fork orientation pattern (up, right, down, left) and challenge your child to spot the next two turns."
    }
  }),
  // 13. P2 Geometry: 3D Shapes (p. 34)
  buildSyllabusLesson({
    id: "p2_3d_shapes",
    code: "P2-GE-02",
    title: "3D Solids: Cube, Cuboid, Cone, Cylinder & Sphere",
    level: "P2",
    pathway: "Core",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Geometry",
    officialTopicId: "moe25_p2_geo_2",
    officialSyllabusRef: "P2 3D Shapes 2.1",
    officialPdfPage: 34,
    topic: "3D Shapes",
    subtopic: "Identifying, naming, describing, and classifying 5 solids",
    estimatedMinutes: 7,
    prerequisites: ["p1_2d_shapes"],
    summary: "Classify everyday 3D objects by flat faces and curved surfaces across cubes, cuboids, cones, cylinders, and spheres.",
    conceptSteps: [
      "A cube has 6 equal flat square faces. A cuboid has 6 flat rectangular (or square) faces.",
      "A cylinder has 2 flat circular faces and 1 curved surface, so it rolls on its side and stacks on its flat ends.",
      "A cone has 1 flat circular face and 1 curved surface. A sphere has 0 flat faces and 1 curved surface."
    ],
    knowledgeComponents: ["5 core 3D solids", "Flat faces vs curved surfaces", "Rolling vs stacking properties"],
    skills: ["Name 3D solids from descriptions", "Count flat faces on common solids"],
    observableCompetency: "Identify, name, and classify cubes, cuboids, cones, cylinders, and spheres.",
    slpDimensions: ["conceptual_understanding", "representation_skills"],
    difficultyVector: D_EASY,
    visual: {
      type: "area_grid",
      caption: "Imagine one flat face of a cuboid or cube \u2014 equal sides make a square face of a cube.",
      defaultA: 4,
      defaultB: 4,
      unit: "units"
    },
    workedExample: {
      problem: "Which 3D solid has 2 flat circular faces and 1 curved surface?",
      steps: [
        { title: "Check for circular faces", expression: "Cylinder (2) vs Cone (1) vs Sphere (0)", explanation: "Cubes and cuboids have no circles." },
        { title: "Match count", expression: "2 flat circles \u2192 Cylinder", explanation: "Like a tin can or drink bottle." }
      ],
      finalAnswer: "Cylinder"
    },
    guided: [
      {
        id: "p2_3d_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "How many flat square faces does a cube have?",
        contextLabel: "Counting faces",
        canonicalAnswer: "6",
        unit: "faces",
        placeholder: "Number of faces",
        hints: {
          L0: "Think of a dice cube numbered 1 to 6.",
          L1: "Count top, bottom, front, back, left, and right.",
          L2: "2 + 2 + 2 opposite pairs.",
          L3: "A cube has ___ equal flat faces.",
          L4: "A standard cuboid box also has 6 flat faces."
        },
        solutionSummary: "A cube has 6 flat square faces.",
        keyTakeaway: "Every number 1\u20136 on a die sits on one of its 6 faces.",
        slpDimensions: ["representation_skills", "knowledge_retrieval"],
        difficulty: D_EASY
      },
      {
        id: "p2_3d_g2",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "Which object is shaped like a CONE?",
        contextLabel: "Real-world classification",
        canonicalAnswer: "b",
        options: [
          { id: "a", label: "Milo tin", misconceptionCode: "cylinder_vs_cone", misconceptionSummary: "Confused a tin (cylinder) with a cone.", tutorNote: "A Milo tin has 2 flat circular ends \u2014 that is a cylinder." },
          { id: "b", label: "Party hat", isCorrect: true, tutorNote: "A party hat has 1 circular base and tapers to a point \u2014 a cone!" },
          { id: "c", label: "Basketball", misconceptionCode: "sphere_confusion", misconceptionSummary: "Confused a round ball (sphere) with a cone.", tutorNote: "A basketball has no flat face \u2014 it is a sphere." }
        ],
        hints: {
          L0: "A cone has 1 flat circular bottom and 1 pointed top.",
          L1: "Does a Milo tin taper to a point?",
          L2: "Compare a party hat with a round ball.",
          L3: "Choose the shape with 1 flat circle.",
          L4: "An ice-cream cone has the same shape as a party hat."
        },
        solutionSummary: "A party hat is a cone (1 flat circle, 1 curved surface).",
        keyTakeaway: "Cone = 1 circle + point; cylinder = 2 circles.",
        slpDimensions: ["conceptual_understanding"],
        difficulty: D_EASY
      }
    ],
    independent: [
      {
        id: "p2_3d_i1",
        purpose: "independent_check",
        interaction: "single_choice",
        prompt: "A solid rolls in any direction AND cannot stack flat on top of another. Which solid is it?",
        contextLabel: "Sorting by property",
        canonicalAnswer: "c",
        options: [
          { id: "a", label: "Cylinder", misconceptionCode: "cylinder_stacks", misconceptionSummary: "Forgot a cylinder can stand and stack on its flat circular ends.", tutorNote: "Two soup cans stack nicely on top of each other!" },
          { id: "b", label: "Cuboid", misconceptionCode: "flat_cannot_roll", misconceptionSummary: "Picked a flat-faced solid that slides instead of rolling.", tutorNote: "A cuboid only slides; it has no curved surface." },
          { id: "c", label: "Sphere", isCorrect: true, tutorNote: "A sphere has 0 flat faces and only a curved surface." }
        ],
        hints: {
          L0: "Only solids with a curved surface can roll.",
          L1: "To NOT stack flat, it must have 0 flat faces.",
          L2: "Rule out cylinder and cone (they have flat bottoms).",
          L3: "Pick the completely round solid.",
          L4: "A marble or football is a sphere."
        },
        solutionSummary: "A sphere has only a curved surface, so it rolls everywhere and cannot stack.",
        keyTakeaway: "Flat faces allow stacking; curved surfaces allow rolling.",
        slpDimensions: ["logical_reasoning", "conceptual_understanding"],
        difficulty: D_EASY
      }
    ],
    transfer: {
      id: "p2_3d_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "Ravi stacks 2 identical cylinders on top of each other. How many circular faces are hidden where they touch in the middle?",
      contextLabel: "Visualising hidden faces",
      canonicalAnswer: "2",
      unit: "faces",
      placeholder: "Hidden faces",
      hints: {
        L0: "Look only at the flat joint where the top and bottom cans meet.",
        L1: "The bottom can\u2019s top circle touches the top can\u2019s bottom circle.",
        L2: "How many circular faces are pressed together?",
        L3: "1 on the lower can + 1 on the upper can = ___.",
        L4: "Two books stacked hide 2 faces touching each other."
      },
      solutionSummary: "1 face from each cylinder touches the other, hiding 2 circular faces.",
      keyTakeaway: "Whenever two flat faces touch, both faces disappear from the outside.",
      slpDimensions: ["transfer_of_learning", "representation_skills"],
      difficulty: D_MED
    },
    retention: {
      id: "p2_3d_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "How many flat faces does a cylinder have?",
      contextLabel: "3D face recall",
      canonicalAnswer: "2",
      unit: "faces",
      placeholder: "Flat faces",
      hints: {
        L0: "Picture a tin can \u2014 count the top lid and bottom base.",
        L1: "Do not count the curved wrapper around the middle.",
        L2: "Only flat circular ends count.",
        L3: "Top + bottom = ___.",
        L4: "A cone has 1 flat face; a cylinder has 2."
      },
      solutionSummary: "A cylinder has 2 flat circular faces.",
      keyTakeaway: "Distinguish flat faces from curved surfaces.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_EASY
    },
    misconceptions: [
      { code: "cylinder_vs_cone", title: "Confuses cones and cylinders", remediation: "Put a party hat next to a soup can and count flat circular ends." }
    ],
    parentHomeActivity: {
      title: "Grocery box sorting",
      setting: "Kitchen",
      steps: "Sort pantry items into 5 groups: cubes (dice/box), cuboids (cereal), cylinders (cans), spheres (orange), and cones (funnel/hat)."
    }
  }),
  // 14. P2 Statistics: Picture Graphs with Scales (p. 34)
  buildSyllabusLesson({
    id: "p2_picture_graphs_scaled",
    code: "P2-ST-01",
    title: "Picture Graphs with Scales (Key \u2260 1)",
    level: "P2",
    pathway: "Core",
    strand: "Data Analysis",
    moeStrand: "Statistics",
    moeSubStrand: "Data Representation and Interpretation",
    officialTopicId: "moe25_p2_stat_1",
    officialSyllabusRef: "P2 Picture Graphs with Scales 1.1",
    officialPdfPage: 34,
    topic: "Picture Graphs with Scales",
    subtopic: "Reading keys where each symbol represents 2, 3, 4, 5, or 10 items",
    estimatedMinutes: 8,
    prerequisites: ["p1_picture_graphs", "p2_mult_div_tables"],
    summary: "Always read the graph key first, then multiply the symbol count by the scale value.",
    conceptSteps: [
      "A scaled picture graph saves space by letting 1 picture stand for more than 1 item (for example, each \u2605 = 5 stickers).",
      "Always read the KEY at the bottom before counting! Never assume 1 symbol = 1 item.",
      "To compare two rows quickly, subtract the symbol counts first and multiply the difference by the key value."
    ],
    knowledgeComponents: ["Reading graph key/scale", "Multiplying symbol counts by scale", "Scaled difference comparisons"],
    skills: ["Compute row totals from key", "Compare scaled rows efficiently"],
    observableCompetency: "Interpret scaled picture graphs accurately using multiplication and subtraction.",
    slpDimensions: ["representation_skills", "problem_interpretation", "procedural_fluency"],
    difficultyVector: D_MED,
    visual: {
      type: "bar_model",
      caption: "Each block stands for the scale value (just like 1 icon in a scaled graph).",
      defaultA: 4,
      defaultB: 6,
      defaultC: 5,
      unit: "books"
    },
    workedExample: {
      problem: "Key: 1 \u2605 = 5 points. Team A has 4 \u2605 and Team B has 7 \u2605. How many more points does Team B have?",
      steps: [
        { title: "Read symbol difference", expression: "7 \u2212 4 = 3 \u2605", explanation: "Team B has 3 extra stars." },
        { title: "Multiply by key value", expression: "3 \xD7 5 = 15 points", explanation: "Each extra star is worth 5 points." }
      ],
      finalAnswer: "15 more points"
    },
    guided: [
      {
        id: "p2_pgs_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Books read graph (Key: 1 book icon = 4 books). Mei has 5 icons. How many books did Mei read?",
        contextLabel: "Applying the key",
        canonicalAnswer: "20",
        unit: "books",
        placeholder: "Total books",
        hints: {
          L0: "Check the key \u2014 each icon is NOT 1 book!",
          L1: "Each icon stands for 4 books.",
          L2: "Compute 5 groups of 4.",
          L3: "5 \xD7 4 = ___.",
          L4: "If 1 icon = 3 books, 4 icons mean 4 \xD7 3 = 12 books."
        },
        solutionSummary: "5 icons \xD7 4 books each = 20 books.",
        keyTakeaway: "Multiply icon count by the key number every time.",
        slpDimensions: ["representation_skills", "procedural_fluency"],
        difficulty: D_EASY
      },
      {
        id: "p2_pgs_g2",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "Key: 1 \u25CF = 10 marbles. Ali has 3 \u25CF. How many marbles does Ali have?",
        contextLabel: "Scale of 10",
        canonicalAnswer: "b",
        options: [
          { id: "a", label: "3 marbles", misconceptionCode: "ignored_scale_key", misconceptionSummary: "Counted icons as 1 each instead of 10.", tutorNote: "Look at the key: each \u25CF equals 10 marbles!" },
          { id: "b", label: "30 marbles", isCorrect: true, tutorNote: "3 \xD7 10 = 30 marbles." },
          { id: "c", label: "13 marbles", misconceptionCode: "added_key_instead_of_mult", misconceptionSummary: "Added 3 + 10 instead of multiplying.", tutorNote: "Each dot is a group of 10: 10 + 10 + 10." }
        ],
        hints: {
          L0: "Read the key first: 1 \u25CF = 10.",
          L1: "Each dot gives ten marbles.",
          L2: "Count 10, 20, 30.",
          L3: "3 \xD7 10 = ___.",
          L4: "If 1 \u25CF = 5, 4 \u25CF means 4 \xD7 5 = 20."
        },
        solutionSummary: "3 \xD7 10 = 30 marbles.",
        keyTakeaway: "Never ignore the graph key.",
        slpDimensions: ["self_monitoring", "representation_skills"],
        difficulty: D_EASY
      }
    ],
    independent: [
      {
        id: "p2_pgs_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Sticker graph (Key: 1 \u25B2 = 3 stickers). Class 2A has 6 \u25B2, Class 2B has 4 \u25B2. How many stickers altogether?",
        contextLabel: "Total across rows",
        canonicalAnswer: "30",
        unit: "stickers",
        placeholder: "Total stickers",
        hints: {
          L0: "Find total icons first, or convert each row first.",
          L1: "Total icons = 6 + 4 = 10 \u25B2.",
          L2: "Multiply 10 icons by 3 stickers each.",
          L3: "10 \xD7 3 = ___.",
          L4: "With key = 2, 3 icons + 2 icons = 5 \xD7 2 = 10."
        },
        solutionSummary: "(6 + 4) \xD7 3 = 10 \xD7 3 = 30 stickers altogether.",
        keyTakeaway: "Adding icons first and multiplying once saves work!",
        slpDimensions: ["strategy_selection", "multi_step_problem_solving"],
        difficulty: D_MED
      }
    ],
    transfer: {
      id: "p2_pgs_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "Key: 1 \u263A = 2 children. If 14 children chose Swimming, how many \u263A icons should you draw?",
      contextLabel: "Reverse scaling (building graph)",
      canonicalAnswer: "7",
      unit: "icons",
      placeholder: "Icons to draw",
      hints: {
        L0: "Now you know the total and need to find the number of icons.",
        L1: "Each icon stands for 2 children.",
        L2: "Divide 14 by 2.",
        L3: "___ \xD7 2 = 14.",
        L4: "With key = 2, 10 children need 10 \xF7 2 = 5 icons."
      },
      solutionSummary: "14 \xF7 2 = 7 icons.",
      keyTakeaway: "Total \xF7 key value tells how many symbols to draw.",
      slpDimensions: ["transfer_of_learning", "representation_skills"],
      difficulty: D_MED
    },
    retention: {
      id: "p2_pgs_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Key: 1 \u2605 = 5 stamps. Sara has 8 \u2605 and Tom has 5 \u2605. How many more stamps does Sara have?",
      contextLabel: "Scaled difference recall",
      canonicalAnswer: "15",
      unit: "stamps",
      placeholder: "Difference",
      hints: {
        L0: "Count the extra stars Sara has.",
        L1: "8 \u2212 5 = 3 extra stars.",
        L2: "Multiply 3 extra stars by 5.",
        L3: "3 \xD7 5 = ___.",
        L4: "2 extra icons at 5 each = 10 more."
      },
      solutionSummary: "(8 \u2212 5) \xD7 5 = 15 more stamps.",
      keyTakeaway: "Difference in icons \xD7 key = difference in real items.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_EASY
    },
    misconceptions: [
      { code: "ignored_scale_key", title: "Counts icons as 1 each, ignoring the key", remediation: "Always circle and say the key aloud before reading any row." }
    ],
    parentHomeActivity: {
      title: "Lego tower scale graph",
      setting: "Play mat",
      steps: "Agree that 1 Lego brick equals 2 points, build towers for family games, and ask your child to compute total points and lead."
    }
  })
];

// server/data/syllabusBatches/p3.ts
var D_P3 = {
  numberComplexity: 2,
  steps: 1,
  abstraction: 2,
  representation: 2,
  contextFamiliarity: 1,
  reasoningDemand: 2,
  languageLoad: 2,
  scaffolding: 2,
  transferDemand: 1
};
var BATCH_P3_LESSONS = [
  // 1. P3 Whole Numbers: Numbers up to 10 000 (p. 35)
  buildSyllabusLesson({
    id: "p3_numbers_10000",
    code: "P3-WN-01",
    title: "Numbers up to 10 000: Place Value & Patterns",
    level: "P3",
    pathway: "Core",
    strand: "Whole Numbers",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Whole Numbers",
    officialTopicId: "moe25_p3_wn_1",
    officialSyllabusRef: "P3 Whole Numbers 1.1\u20131.5",
    officialPdfPage: 35,
    topic: "Numbers up to 10 000",
    subtopic: "Thousands place value, reading/writing, comparing, and sequences",
    estimatedMinutes: 9,
    prerequisites: ["p2_place_value_1000"],
    summary: "Extend place value to thousands (Th, H, T, O) to read, compare, and continue number patterns up to 10 000.",
    conceptSteps: [
      "10 hundreds regroup into 1 thousand (1000). A 4-digit number has thousands, hundreds, tens, and ones.",
      "The value of a digit depends on its column: in 4 725, the 7 stands for 700, not 7.",
      "Compare 4-digit numbers from the leftmost column (thousands) to the right."
    ],
    knowledgeComponents: ["Thousands place value", "Expanded form up to 10 000", "Comparing/ordering 4-digit numbers", "Number sequences"],
    skills: ["Identify digit value", "Compare 4-digit numbers", "Find missing term in sequence"],
    observableCompetency: "Read, write, value, compare, and extend patterns with numbers up to 10 000.",
    slpDimensions: ["conceptual_understanding", "representation_skills", "logical_reasoning"],
    difficultyVector: D_P3,
    visual: {
      type: "place_value",
      caption: "Explore hundreds, tens, and ones \u2014 remember 10 hundreds build 1 thousand.",
      defaultA: 4,
      defaultB: 7,
      defaultC: 2,
      unit: "blocks"
    },
    workedExample: {
      problem: "In the number 6 084, what is the value of the digit 8, and which number is 200 more?",
      steps: [
        { title: "Locate column", expression: "8 is in the tens place", explanation: "Th=6, H=0, T=8, O=4." },
        { title: "State value", expression: "8 tens = 80", explanation: "Zero holds the hundreds place." },
        { title: "Add 200", expression: "6 084 + 200 = 6 284", explanation: "Hundreds digit increases from 0 to 2." }
      ],
      finalAnswer: "80; 6 284"
    },
    guided: [
      {
        id: "p3_n10k_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "What is the value of the digit 7 in 5 739?",
        contextLabel: "Digit value",
        canonicalAnswer: "700",
        placeholder: "Value of 7",
        hints: {
          L0: "Check which place-value column holds the 7.",
          L1: "From right to left: ones (9), tens (3), hundreds (7), thousands (5).",
          L2: "7 hundreds means 7 \xD7 100.",
          L3: "Write 700, 70, or 7?",
          L4: "In 3 412, the digit 4 is in the hundreds place, so its value is 400."
        },
        solutionSummary: "7 is in the hundreds place, so its value is 700.",
        keyTakeaway: "Place gives the column name; value gives the amount it stands for.",
        slpDimensions: ["conceptual_understanding"],
        difficulty: D_P3
      },
      {
        id: "p3_n10k_g2",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "Which number is GREATER than 4 095?",
        contextLabel: "Comparing 4-digit numbers",
        canonicalAnswer: "c",
        options: [
          { id: "a", label: "3 999", misconceptionCode: "compare_right_digits", misconceptionSummary: "Saw three 9s and ignored 3 < 4 in thousands.", tutorNote: "Thousands first! 3 thousands is less than 4 thousands." },
          { id: "b", label: "4 059", misconceptionCode: "swapped_tens_ones", misconceptionSummary: "Swapped tens and ones digits.", tutorNote: "4 059 has 5 tens while 4 095 has 9 tens." },
          { id: "c", label: "4 102", isCorrect: true, tutorNote: "Both have 4 thousands, and 1 hundred > 0 hundreds." }
        ],
        hints: {
          L0: "Compare thousands first, then hundreds, then tens.",
          L1: "Eliminate any number with fewer than 4 thousands.",
          L2: "Compare 4 059 and 4 102 with 4 095.",
          L3: "Look at the hundreds digit of 4 102.",
          L4: "5 100 > 5 099 because 1 hundred beats 0 hundreds."
        },
        solutionSummary: "4 102 has 1 hundred vs 0 hundreds in 4 095, so 4 102 is greater.",
        keyTakeaway: "Zero holds empty places and matters when comparing left to right.",
        slpDimensions: ["logical_reasoning"],
        difficulty: D_P3
      }
    ],
    independent: [
      {
        id: "p3_n10k_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Find the missing number in the pattern: 2 350, 2 550, 2 750, ___, 3 150.",
        contextLabel: "4-digit pattern",
        canonicalAnswer: "2950",
        placeholder: "Missing number",
        hints: {
          L0: "Find the jump from 2 350 to 2 550.",
          L1: "Each step increases by 200.",
          L2: "Add 200 to 2 750.",
          L3: "2 750 + 200 = ___.",
          L4: "Check by adding 200 again: 2 950 + 200 = 3 150."
        },
        solutionSummary: "Each term increases by 200: 2 750 + 200 = 2 950.",
        keyTakeaway: "Check the rule against the number after the blank too.",
        slpDimensions: ["logical_reasoning", "procedural_fluency"],
        difficulty: D_P3
      }
    ],
    transfer: {
      id: "p3_n10k_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "Form the SMALLEST 4-digit even number using all digits 5, 0, 2, 8 once each.",
      contextLabel: "Digit arrangement puzzle",
      canonicalAnswer: "2058",
      placeholder: "4-digit number",
      hints: {
        L0: "A 4-digit number cannot start with 0!",
        L1: "Start with the smallest non-zero digit: 2.",
        L2: "Use 0 in the hundreds place to keep the number as small as possible.",
        L3: "Place the remaining digits (5 and 8) so the last digit is even.",
        L4: "With 4, 0, 1, 7, smallest even is 1074 (1 first, then 0, then 7, ending with even 4)."
      },
      solutionSummary: "Start with 2, then 0, then 5, and end with even digit 8 \u2192 2 058.",
      keyTakeaway: "Smallest non-zero digit first, then 0, and reserve an even digit for the end.",
      slpDimensions: ["transfer_of_learning", "logical_reasoning"],
      difficulty: { ...D_P3, reasoningDemand: 3 }
    },
    retention: {
      id: "p3_n10k_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Write the numeral for: three thousand, forty-six.",
      contextLabel: "Word to numeral",
      canonicalAnswer: "3046",
      placeholder: "Numeral",
      hints: {
        L0: "Notice there are no hundreds mentioned.",
        L1: "Put 0 as a placeholder in the hundreds place.",
        L2: "3 thousands, 0 hundreds, 4 tens, 6 ones.",
        L3: "Write 3 _ 4 6.",
        L4: "Two thousand, fifteen is 2 015."
      },
      solutionSummary: "Three thousand, forty-six = 3 046.",
      keyTakeaway: "Always write 0 for any missing place-value word.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P3
    },
    misconceptions: [
      { code: "omits_zero_placeholder", title: "Drops zero placeholder (writes 346 for 3 046)", remediation: "Fill a 4-column Th H T O chart before writing the final numeral." }
    ],
    parentHomeActivity: {
      title: "Car plate place values",
      setting: "Outdoors walk",
      steps: "Pick a 4-digit number from a unit or signage board and ask for the value of each digit and 100 more/less."
    }
  }),
  // 2. P3 Whole Numbers: Addition and Subtraction (up to 4 digits) (p. 35)
  buildSyllabusLesson({
    id: "p3_add_sub_4digit",
    code: "P3-WN-02",
    title: "4-Digit Addition, Subtraction & Mental 2-Digit Ops",
    level: "P3",
    pathway: "Core",
    strand: "Whole Numbers",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Whole Numbers",
    officialTopicId: "moe25_p3_wn_2",
    officialSyllabusRef: "P3 Whole Numbers 2.1\u20132.2",
    officialPdfPage: 35,
    topic: "Addition and Subtraction",
    subtopic: "Up to 4-digit algorithms and mental \xB1 of two 2-digit numbers",
    estimatedMinutes: 10,
    prerequisites: ["p2_add_sub_1000", "p3_numbers_10000"],
    summary: "Add and subtract 4-digit numbers reliably across zeros and use mental compensation for two 2-digit numbers.",
    conceptSteps: [
      "Extend right-to-left column algorithms to thousands (Th, H, T, O).",
      "Subtracting across zeros? Trade 1 thousand \u2192 9 hundreds, 9 tens, 10 ones (or count up from the smaller number).",
      "For mental math like 48 + 29, add 30 and subtract 1: 48 + 30 \u2212 1 = 77."
    ],
    knowledgeComponents: ["4-digit vertical algorithms", "Regrouping across zero", "Mental compensation for 2-digit \xB1"],
    skills: ["Subtract across zeros accurately", "Apply compensate-and-adjust mentally"],
    observableCompetency: "Compute 4-digit sums/differences and mental two-digit sums/differences.",
    slpDimensions: ["procedural_fluency", "strategy_selection", "self_monitoring"],
    difficultyVector: D_P3,
    visual: {
      type: "bar_model",
      caption: "Draw a comparison bar to see whether to add or subtract when solving word problems.",
      defaultA: 3,
      defaultB: 7,
      defaultC: 20,
      unit: "tickets"
    },
    workedExample: {
      problem: "Find 4 000 \u2212 1 265.",
      steps: [
        { title: "Trade 4 000 cleanly", expression: "3 999 \u2212 1 264", explanation: "Subtracting 1 from both numbers keeps the exact same difference without messy zeros!" },
        { title: "Subtract each column", expression: "3\u22121=2, 9\u22122=7, 9\u22126=3, 9\u22124=5", explanation: "Zero regrouping needed." },
        { title: "Verify by adding back", expression: "2 735 + 1 265 = 4 000", explanation: "Exact match!" }
      ],
      finalAnswer: "2 735"
    },
    guided: [
      {
        id: "p3_as4_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Use a mental shortcut to compute 56 + 39.",
        contextLabel: "Mental compensation",
        canonicalAnswer: "95",
        placeholder: "Sum",
        hints: {
          L0: "39 is very close to a friendly tens number.",
          L1: "39 = 40 \u2212 1.",
          L2: "Add 40 to 56 first.",
          L3: "96 \u2212 1 = ___.",
          L4: "For 47 + 29: 47 + 30 = 77, then 77 \u2212 1 = 76."
        },
        solutionSummary: "56 + 40 \u2212 1 = 96 \u2212 1 = 95.",
        keyTakeaway: "Adding 1 less than a ten (9, 19, 29, 39) is faster by adding the ten and subtracting 1.",
        slpDimensions: ["strategy_selection", "procedural_fluency"],
        difficulty: D_P3
      },
      {
        id: "p3_as4_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Find 3 000 \u2212 1 482.",
        contextLabel: "Subtracting across zeros",
        canonicalAnswer: "1518",
        placeholder: "Difference",
        hints: {
          L0: "Try the subtract-1 trick on both numbers to avoid zeros.",
          L1: "3 000 \u2212 1 = 2 999; 1 482 \u2212 1 = 1 481.",
          L2: "Subtract 1 481 from 2 999 column by column.",
          L3: "2\u22121=1, 9\u22124=5, 9\u22128=1, 9\u22121=___.",
          L4: "2 000 \u2212 635 = 1 999 \u2212 634 = 1 365."
        },
        solutionSummary: "3 000 \u2212 1 482 = 1 518 (check: 1 518 + 1 482 = 3 000).",
        keyTakeaway: "Shift both numbers down by 1 to eliminate zero borrowing!",
        slpDimensions: ["strategy_selection", "self_monitoring"],
        difficulty: { ...D_P3, numberComplexity: 3 }
      }
    ],
    independent: [
      {
        id: "p3_as4_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "A concert sold 2 648 tickets on Saturday and 1 875 tickets on Sunday. How many tickets were sold over both days?",
        contextLabel: "4-digit addition",
        canonicalAnswer: "4523",
        unit: "tickets",
        placeholder: "Total tickets",
        hints: {
          L0: "Add ones, tens, hundreds, then thousands.",
          L1: "Ones: 8+5=13 (write 3, carry 1). Tens: 4+7+1=12 (write 2, carry 1).",
          L2: "Hundreds: 6+8+1=15 (write 5, carry 1).",
          L3: "Thousands: 2+1+1=___.",
          L4: "1 567 + 1 654 = 3 221."
        },
        solutionSummary: "2 648 + 1 875 = 4 523 tickets.",
        keyTakeaway: "Estimate first (2 600 + 1 900 \u2248 4 500) to catch silly errors.",
        slpDimensions: ["procedural_fluency", "self_monitoring"],
        difficulty: { ...D_P3, numberComplexity: 3 }
      }
    ],
    transfer: {
      id: "p3_as4_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "Town A has 4 210 residents. Town A has 685 more residents than Town B. What is the TOTAL population of both towns?",
      contextLabel: "Comparison bar word problem",
      canonicalAnswer: "7735",
      unit: "residents",
      placeholder: "Combined total",
      hints: {
        L0: "Read carefully: Town A is BIGGER than Town B.",
        L1: "Find Town B first: 4 210 \u2212 685.",
        L2: "Town B = 3 525 residents.",
        L3: "Now add Town A and Town B: 4 210 + 3 525 = ___.",
        L4: "If A = 1 000 and A has 200 more than B, B = 800, total = 1 800."
      },
      solutionSummary: "Town B = 4 210 \u2212 685 = 3 525. Total = 4 210 + 3 525 = 7 735 residents.",
      keyTakeaway: "Do not confuse \u201CA has 685 more\u201D with adding 685 to find B!",
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      difficulty: { ...D_P3, steps: 2, reasoningDemand: 3 }
    },
    retention: {
      id: "p3_as4_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Find 84 \u2212 39 mentally.",
      contextLabel: "Mental subtraction",
      canonicalAnswer: "45",
      placeholder: "Difference",
      hints: {
        L0: "Subtract 40, then add back 1 (because you took 1 too many).",
        L1: "84 \u2212 40 = 44.",
        L2: "Add 1 back.",
        L3: "44 + 1 = ___.",
        L4: "72 \u2212 29 = 72 \u2212 30 + 1 = 43."
      },
      solutionSummary: "84 \u2212 40 + 1 = 45.",
      keyTakeaway: "Subtracting 39 takes 1 less than 40, so give 1 back.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P3
    },
    misconceptions: [
      { code: "over_compensated_wrong_sign", title: "Subtracts 1 instead of adding back when subtracting 39", remediation: "Check with a number line jump left by 40 and step right by 1." }
    ],
    parentHomeActivity: {
      title: "Friendly tens mental sprint",
      setting: "Dinner table",
      steps: "Take turns calling out sums/differences ending in 9 (e.g. 64 + 19, 82 \u2212 29) and explain the shortcut aloud."
    }
  }),
  // 3. P3 Whole Numbers: Multiplication and Division (6, 7, 8, 9, remainders, 3×1) (p. 35)
  buildSyllabusLesson({
    id: "p3_mult_div_6789",
    code: "P3-WN-03",
    title: "Tables of 6\u20139, Remainders & 3-Digit \xD7/\xF7 1-Digit",
    level: "P3",
    pathway: "Core",
    strand: "Whole Numbers",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Whole Numbers",
    officialTopicId: "moe25_p3_wn_3",
    officialSyllabusRef: "P3 Whole Numbers 3.1\u20133.5",
    officialPdfPage: 35,
    topic: "Multiplication and Division",
    subtopic: "Tables of 6, 7, 8, 9; division with remainder; up to 3-digit by 1-digit",
    estimatedMinutes: 10,
    prerequisites: ["p2_mult_div_tables"],
    summary: "Master tables of 6\u20139, interpret remainders sensibly, and compute 3-digit \xD7 or \xF7 1-digit algorithms.",
    conceptSteps: [
      "A remainder is what is left over when items cannot be divided equally. It must ALWAYS be smaller than the divisor.",
      "To multiply a 3-digit number by 1 digit, split by place value: 234 \xD7 3 = (200\xD73) + (30\xD73) + (4\xD73).",
      "In story problems about buses, boxes, or boats, check whether a remainder needs 1 EXTRA group or should be left behind."
    ],
    knowledgeComponents: ["Tables of 6, 7, 8, 9", "Remainder < divisor rule", "3-digit \xD7/\xF7 1-digit algorithm"],
    skills: ["Compute quotient and remainder", "Multiply 3-digit by 1-digit", "Interpret remainder in context"],
    observableCompetency: "Multiply and divide up to 3 digits by 1 digit and interpret remainders in word problems.",
    slpDimensions: ["procedural_fluency", "conceptual_understanding", "problem_interpretation"],
    difficultyVector: { ...D_P3, numberComplexity: 3 },
    visual: {
      type: "area_grid",
      caption: "Break multiplication facts into friendly rows and columns to see 6, 7, 8, and 9 times tables.",
      defaultA: 8,
      defaultB: 7,
      unit: "units"
    },
    workedExample: {
      problem: "A van holds 6 passengers. How many vans are needed to carry 26 students?",
      steps: [
        { title: "Divide total by van capacity", expression: "26 \xF7 6 = 4 R 2", explanation: "4 vans carry 24 students with 2 left over." },
        { title: "Interpret remainder", expression: "2 students still need a ride!", explanation: "They cannot be left behind." },
        { title: "Round up to next van", expression: "4 + 1 = 5 vans", explanation: "5 vans are needed in total." }
      ],
      finalAnswer: "5 vans"
    },
    guided: [
      {
        id: "p3_md69_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "What is 145 \xD7 4?",
        contextLabel: "3-digit \xD7 1-digit",
        canonicalAnswer: "580",
        placeholder: "Product",
        hints: {
          L0: "Multiply hundreds, tens, and ones separately.",
          L1: "100 \xD7 4 = 400; 40 \xD7 4 = 160.",
          L2: "5 \xD7 4 = 20.",
          L3: "Add 400 + 160 + 20 = ___.",
          L4: "125 \xD7 4 = 400 + 80 + 20 = 500."
        },
        solutionSummary: "400 + 160 + 20 = 580.",
        keyTakeaway: "Breaking by place value makes 3-digit multiplication transparent and checkable.",
        slpDimensions: ["procedural_fluency"],
        difficulty: { ...D_P3, numberComplexity: 3 }
      },
      {
        id: "p3_md69_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Find the remainder when 53 is divided by 7.",
        contextLabel: "Division with remainder",
        canonicalAnswer: "4",
        placeholder: "Remainder",
        hints: {
          L0: "Find the largest multiple of 7 that does not go past 53.",
          L1: "7 \xD7 7 = 49; 7 \xD7 8 = 56 (too big!).",
          L2: "Subtract 49 from 53.",
          L3: "53 \u2212 49 = ___.",
          L4: "For 45 \xF7 6: 6 \xD7 7 = 42, so remainder is 45 \u2212 42 = 3."
        },
        solutionSummary: "53 = (7 \xD7 7) + 4, so the remainder is 4 (less than 7).",
        keyTakeaway: "Always check: remainder must be smaller than the divisor.",
        slpDimensions: ["conceptual_understanding", "procedural_fluency"],
        difficulty: D_P3
      }
    ],
    independent: [
      {
        id: "p3_md69_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Find 372 \xF7 6.",
        contextLabel: "3-digit \xF7 1-digit",
        canonicalAnswer: "62",
        placeholder: "Quotient",
        hints: {
          L0: "Break 372 into friendly multiples of 6.",
          L1: "360 \xF7 6 = 60.",
          L2: "How much of 372 is left? 372 \u2212 360 = 12.",
          L3: "12 \xF7 6 = 2 \u2192 add 60 + 2 = ___.",
          L4: "248 \xF7 4 = (240 \xF7 4) + (8 \xF7 4) = 60 + 2 = 62."
        },
        solutionSummary: "(360 + 12) \xF7 6 = 60 + 2 = 62.",
        keyTakeaway: "Check by multiplying back: 62 \xD7 6 = 372.",
        slpDimensions: ["procedural_fluency", "self_monitoring"],
        difficulty: { ...D_P3, numberComplexity: 3 }
      }
    ],
    transfer: {
      id: "p3_md69_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "Eggs are sold in cartons of 8. A baker needs 50 eggs. What is the MINIMUM number of cartons she must buy?",
      contextLabel: "Interpreting remainder",
      canonicalAnswer: "7",
      unit: "cartons",
      placeholder: "Minimum cartons",
      hints: {
        L0: "Divide 50 by 8 first.",
        L1: "8 \xD7 6 = 48 eggs (2 eggs short!).",
        L2: "6 cartons are not enough to reach 50 eggs.",
        L3: "She needs 1 extra carton: 6 + 1 = ___.",
        L4: "For 20 apples in bags of 6: 3 bags give 18, so 4 bags are needed."
      },
      solutionSummary: "50 \xF7 8 = 6 R 2. She must buy 7 cartons (56 eggs) to have enough.",
      keyTakeaway: "Never ignore a remainder when the question requires \u201Cenough for all\u201D.",
      slpDimensions: ["transfer_of_learning", "problem_interpretation"],
      difficulty: { ...D_P3, reasoningDemand: 3 }
    },
    retention: {
      id: "p3_md69_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "What is 9 \xD7 8?",
      contextLabel: "Times table recall",
      canonicalAnswer: "72",
      placeholder: "Product",
      hints: {
        L0: "Think: 10 \xD7 8 minus one 8.",
        L1: "80 \u2212 8.",
        L2: "Notice digits of \xD7 9 facts sum to 9.",
        L3: "80 \u2212 8 = ___.",
        L4: "9 \xD7 7 = 70 \u2212 7 = 63."
      },
      solutionSummary: "9 \xD7 8 = 72.",
      keyTakeaway: "9 \xD7 n is always 10n \u2212 n.",
      slpDimensions: ["knowledge_retention", "knowledge_retrieval"],
      difficulty: D_P3
    },
    misconceptions: [
      { code: "drops_remainder_when_needed", title: "Drops remainder in \u201Chow many containers needed\u201D problems", remediation: "Ask: \u201CWhat happens to the leftover 2 people or eggs?\u201D" }
    ],
    parentHomeActivity: {
      title: "9-times finger check",
      setting: "Car ride",
      steps: "Practise 6, 7, 8, and 9 times tables by relating them to 10\xD7 or 5\xD7 (e.g. 7\xD76 = 5\xD76 + 2\xD76)."
    }
  }),
  // 4. P3 Fractions: Addition and Subtraction (related fractions) (p. 35)
  buildSyllabusLesson({
    id: "p3_related_fractions_add_sub",
    code: "P3-FR-02",
    title: "Adding & Subtracting Two Related Fractions",
    level: "P3",
    pathway: "Core",
    strand: "Fractions & Decimals",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Fractions",
    officialTopicId: "moe25_p3_frac_2",
    officialSyllabusRef: "P3 Fractions 2.1",
    officialPdfPage: 35,
    topic: "Addition and Subtraction",
    subtopic: "Two related fractions within 1 whole, denominators \u2264 12",
    estimatedMinutes: 9,
    prerequisites: ["p2_like_fractions_add_sub", "p3_equiv_fractions"],
    summary: "Rename one related fraction into an equivalent fraction so both share the same denominator before adding or subtracting.",
    conceptSteps: [
      "Related denominators divide evenly into each other (for example, 3 and 6, or 4 and 8, or 5 and 10).",
      "Convert the fraction with the smaller denominator by multiplying top AND bottom by the same number.",
      "Once both denominators match, add or subtract only the numerators."
    ],
    knowledgeComponents: ["Spotting related denominators", "Equivalent renaming", "Adding/subtracting within 1 whole"],
    skills: ["Convert smaller denominator to match larger", "Add/subtract related fractions", "Simplify final result when helpful"],
    observableCompetency: "Add and subtract two related fractions within one whole with denominators not exceeding 12.",
    slpDimensions: ["conceptual_understanding", "procedural_fluency", "representation_skills"],
    difficultyVector: D_P3,
    visual: {
      type: "fraction_strips",
      caption: "Align Strip A and Strip B to see how halves/thirds/quarters match exact sixths, eighths, or twelfths.",
      defaultA: 1,
      defaultB: 3,
      defaultC: 6
    },
    workedExample: {
      problem: "Find 1/4 + 3/8.",
      steps: [
        { title: "Rename 1/4 to eighths", expression: "1/4 = (1\xD72)/(4\xD72) = 2/8", explanation: "Multiply top and bottom by 2 so both have denominator 8." },
        { title: "Add numerators", expression: "2/8 + 3/8 = 5/8", explanation: "Slice sizes now match." }
      ],
      finalAnswer: "5/8"
    },
    guided: [
      {
        id: "p3_rf_g1",
        purpose: "guided_practice",
        interaction: "fraction_input",
        prompt: "Calculate 1/3 + 2/9.",
        contextLabel: "Related denominators (3 and 9)",
        canonicalAnswer: "5/9",
        placeholder: "e.g. 5/9",
        hints: {
          L0: "3 fits into 9 three times.",
          L1: "Convert 1/3 to ninths by multiplying top and bottom by 3.",
          L2: "1/3 = 3/9.",
          L3: "3/9 + 2/9 = ___/9.",
          L4: "1/2 + 1/6 = 3/6 + 1/6 = 4/6 = 2/3."
        },
        solutionSummary: "1/3 = 3/9, so 3/9 + 2/9 = 5/9.",
        keyTakeaway: "Rename ONLY the fraction with the smaller denominator.",
        slpDimensions: ["conceptual_understanding", "procedural_fluency"],
        difficulty: D_P3
      },
      {
        id: "p3_rf_g2",
        purpose: "guided_practice",
        interaction: "fraction_input",
        prompt: "Find 7/10 \u2212 2/5.",
        contextLabel: "Subtracting related fractions",
        canonicalAnswer: "3/10",
        placeholder: "e.g. 3/10",
        hints: {
          L0: "Change fifths into tenths first.",
          L1: "Multiply numerator and denominator of 2/5 by 2.",
          L2: "2/5 = 4/10.",
          L3: "7/10 \u2212 4/10 = ___/10.",
          L4: "5/8 \u2212 1/4 = 5/8 \u2212 2/8 = 3/8."
        },
        solutionSummary: "2/5 = 4/10, so 7/10 \u2212 4/10 = 3/10.",
        keyTakeaway: "Do not subtract across different denominators!",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P3
      }
    ],
    independent: [
      {
        id: "p3_rf_i1",
        purpose: "independent_check",
        interaction: "fraction_input",
        prompt: "Lin drank 1/2 of a bottle of milk. Later she drank 1/6 of the bottle. What fraction of the bottle did she drink in total?",
        contextLabel: "Context fraction sum",
        canonicalAnswer: "2/3",
        acceptedEquivalents: ["4/6"],
        placeholder: "Simplest fraction",
        hints: {
          L0: "Rename 1/2 into sixths.",
          L1: "1/2 = 3/6.",
          L2: "Add 3/6 + 1/6 = 4/6.",
          L3: "Simplify 4/6 by dividing top and bottom by 2.",
          L4: "1/2 + 1/4 = 2/4 + 1/4 = 3/4."
        },
        solutionSummary: "1/2 + 1/6 = 3/6 + 1/6 = 4/6 = 2/3.",
        keyTakeaway: "Always check if your final fraction can be simplified.",
        slpDimensions: ["problem_interpretation", "procedural_fluency"],
        difficulty: D_P3
      }
    ],
    transfer: {
      id: "p3_rf_t1",
      purpose: "transfer",
      interaction: "fraction_input",
      prompt: "A garden plot has 1/4 planted with roses and 3/12 with lilies. What fraction of the plot is EMPTY?",
      contextLabel: "Two-step empty fraction",
      canonicalAnswer: "1/2",
      acceptedEquivalents: ["6/12", "2/4"],
      placeholder: "Empty fraction",
      hints: {
        L0: "Rename 1/4 into twelfths first.",
        L1: "1/4 = 3/12.",
        L2: "Planted total = 3/12 + 3/12 = 6/12.",
        L3: "Empty = 12/12 \u2212 6/12 = ___/12.",
        L4: "6/12 simplifies to 1/2."
      },
      solutionSummary: "Planted = 3/12 + 3/12 = 6/12 = 1/2. Empty = 1 \u2212 1/2 = 1/2.",
      keyTakeaway: "Subtract the combined planted fraction from 1 whole.",
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      difficulty: { ...D_P3, steps: 2 }
    },
    retention: {
      id: "p3_rf_r1",
      purpose: "retention_check",
      interaction: "fraction_input",
      prompt: "Find 3/4 \u2212 1/8.",
      contextLabel: "Related fraction recall",
      canonicalAnswer: "5/8",
      placeholder: "e.g. 5/8",
      hints: {
        L0: "Convert 3/4 to eighths.",
        L1: "Multiply top and bottom of 3/4 by 2.",
        L2: "3/4 = 6/8.",
        L3: "6/8 \u2212 1/8 = ___/8.",
        L4: "1/2 \u2212 1/8 = 4/8 \u2212 1/8 = 3/8."
      },
      solutionSummary: "6/8 \u2212 1/8 = 5/8.",
      keyTakeaway: "Keep a mental list of quick equivalents: 1/2=2/4=4/8, 1/4=2/8, 3/4=6/8.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P3
    },
    misconceptions: [
      { code: "adds_denominators", title: "Adds numerator + numerator and denominator + denominator", remediation: "Always make fraction strips match in piece size before adding." }
    ],
    parentHomeActivity: {
      title: "Measuring cup fractions",
      setting: "Baking",
      steps: "Pour 1/4 cup and 1/2 cup of water into a jug and check the level reaches 3/4 cup."
    }
  }),
  // 5. P3 Money: Adding and Subtracting in Decimal Notation (p. 35)
  buildSyllabusLesson({
    id: "p3_money_add_sub",
    code: "P3-MO-01",
    title: "Adding & Subtracting Money in Decimal Notation",
    level: "P3",
    pathway: "Core",
    strand: "Whole Numbers",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Money",
    officialTopicId: "moe25_p3_money_1",
    officialSyllabusRef: "P3 Money 1.1",
    officialPdfPage: 35,
    topic: "Money",
    subtopic: "Adding and subtracting dollars and cents in decimal notation",
    estimatedMinutes: 8,
    prerequisites: ["p2_money_decimals", "p3_add_sub_4digit"],
    summary: "Line up the decimal dot carefully when adding prices or making change in Singapore dollars and cents.",
    conceptSteps: [
      "Always stack dollars directly under dollars, the dot (.) under the dot, and cents under cents.",
      "Alternative shortcut: convert everything to cents (e.g. $4.50 = 450\xA2), add or subtract, then place the dot 2 digits from the right.",
      "To check change received, add the item cost + change back to confirm it equals the note you paid."
    ],
    knowledgeComponents: ["Decimal point alignment", "Dollars & cents regrouping", "Change verification"],
    skills: ["Add decimal prices accurately", "Subtract to find change from $10/$20/$50"],
    observableCompetency: "Add and subtract amounts of money written in decimal notation without losing place value.",
    slpDimensions: ["procedural_fluency", "self_monitoring", "problem_interpretation"],
    difficultyVector: D_P3,
    visual: {
      type: "number_bond",
      caption: "Making change is a part-whole bond: Price + Change = Amount Paid.",
      defaultA: 6,
      defaultB: 4,
      defaultC: 10,
      labelA: "Item cost ($)",
      unit: "dollars"
    },
    workedExample: {
      problem: "Kai buys a book for $6.45 and pays with a $10 note. How much change should he get?",
      steps: [
        { title: "Convert to cents", expression: "$10.00 = 1000\xA2, $6.45 = 645\xA2", explanation: "Working in cents keeps decimal dots aligned." },
        { title: "Count up to $7.00 then $10.00", expression: "55\xA2 + $3.00 = $3.55", explanation: "$6.45 + $0.55 = $7.00; $7.00 + $3.00 = $10.00." }
      ],
      finalAnswer: "$3.55"
    },
    guided: [
      {
        id: "p3_mon_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A pencil case costs $7.85 and a highlighter costs $1.60. What is the total cost in dollars?",
        contextLabel: "Adding decimal prices",
        canonicalAnswer: "9.45",
        unit: "$",
        placeholder: "e.g. 9.45",
        hints: {
          L0: "Add cents first, then dollars.",
          L1: "85\xA2 + 60\xA2 = 145\xA2 = $1.45.",
          L2: "Add the dollars: $7 + $1 = $8.",
          L3: "$8 + $1.45 = $___.",
          L4: "$3.70 + $2.50 = $5 + $1.20 = $6.20."
        },
        solutionSummary: "$7.85 + $1.60 = $9.45.",
        keyTakeaway: "Whenever cents reach 100\xA2, regroup it into $1.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P3
      },
      {
        id: "p3_mon_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Mei pays $20.00 for a lunch set costing $13.35. How much change does she receive?",
        contextLabel: "Making change",
        canonicalAnswer: "6.65",
        unit: "$",
        placeholder: "e.g. 6.65",
        hints: {
          L0: "Try counting up from $13.35 to $14.00 first!",
          L1: "$13.35 + $0.65 = $14.00.",
          L2: "Now count up from $14.00 to $20.00.",
          L3: "$6.00 + $0.65 = $___.",
          L4: "Change from $10 for $4.25 is $0.75 + $5.00 = $5.75."
        },
        solutionSummary: "$20.00 \u2212 $13.35 = $6.65.",
        keyTakeaway: "Counting up to the next whole dollar eliminates borrowing mistakes.",
        slpDimensions: ["strategy_selection", "self_monitoring"],
        difficulty: D_P3
      }
    ],
    independent: [
      {
        id: "p3_mon_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Ravi has $15.40. He wants to buy a toy costing $22.00. How much MORE money does he need?",
        contextLabel: "Finding shortfall",
        canonicalAnswer: "6.60",
        acceptedEquivalents: ["6.6"],
        unit: "$",
        placeholder: "e.g. 6.60",
        hints: {
          L0: "Subtract what Ravi has from the toy price.",
          L1: "$15.40 + $0.60 = $16.00.",
          L2: "$16.00 to $22.00 is $6.00.",
          L3: "$6.00 + $0.60 = $___.",
          L4: "With $12.50 toward $18.00, shortfall is $5.50."
        },
        solutionSummary: "$22.00 \u2212 $15.40 = $6.60.",
        keyTakeaway: "Always write money with two decimal places (e.g. $6.60, not $6.6).",
        slpDimensions: ["problem_interpretation", "procedural_fluency"],
        difficulty: D_P3
      }
    ],
    transfer: {
      id: "p3_mon_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "Siti buys 2 notebooks at $2.75 each and pays with a $10 note. How much change should she get?",
      contextLabel: "Two-step shopping",
      canonicalAnswer: "4.50",
      acceptedEquivalents: ["4.5"],
      unit: "$",
      placeholder: "e.g. 4.50",
      hints: {
        L0: "Find the cost of 2 notebooks first.",
        L1: "$2.75 + $2.75 = $5.50.",
        L2: "Subtract $5.50 from $10.00.",
        L3: "$10.00 \u2212 $5.50 = $___.",
        L4: "2 pens at $1.50 = $3.00; change from $10 = $7.00."
      },
      solutionSummary: "2 \xD7 $2.75 = $5.50. Change = $10.00 \u2212 $5.50 = $4.50.",
      keyTakeaway: "Total cost first, then subtract from amount paid.",
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      difficulty: { ...D_P3, steps: 2 }
    },
    retention: {
      id: "p3_mon_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Find $4.80 + $3.20.",
      contextLabel: "Money sum recall",
      canonicalAnswer: "8",
      acceptedEquivalents: ["8.00", "8.0"],
      unit: "$",
      placeholder: "e.g. 8.00",
      hints: {
        L0: "Combine 80\xA2 and 20\xA2 first.",
        L1: "80\xA2 + 20\xA2 = 100\xA2 = $1.00.",
        L2: "Add $4 + $3 = $7.",
        L3: "$7 + $1 = $___.",
        L4: "$2.70 + $1.30 = $3 + $1 = $4.00."
      },
      solutionSummary: "$4.80 + $3.20 = $8.00.",
      keyTakeaway: "Spotting cents that make 100\xA2 speeds up mental checkout.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P3
    },
    misconceptions: [
      { code: "unaligned_money_dots", title: "Adds $1.5 to $2.05 as $2.20", remediation: "Always write money with two cent digits ($1.50) before lining up dots." }
    ],
    parentHomeActivity: {
      title: "Hawker centre cashier check",
      setting: "Mealtime",
      steps: "Have your child estimate total order cost and verify exact change from a $10 note mentally."
    }
  }),
  // 6. P3 Measurement: Length, Mass and Volume (km/m, m/cm, kg/g, l/ml) (p. 36)
  buildSyllabusLesson({
    id: "p3_compound_units",
    code: "P3-ME-01",
    title: "Compound Units: km/m, m/cm, kg/g & \u2113/ml",
    level: "P3",
    pathway: "Core",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Measurement",
    officialTopicId: "moe25_p3_meas_1",
    officialSyllabusRef: "P3 Length, Mass and Volume 1.1\u20131.3",
    officialPdfPage: 36,
    topic: "Length, Mass and Volume",
    subtopic: "Converting compound units using \xD7/\xF7 100 or 1 000",
    estimatedMinutes: 9,
    prerequisites: ["p2_length_mass_vol"],
    summary: "Convert smoothly between compound units (km & m, m & cm, kg & g, \u2113 & ml) and their smaller units.",
    conceptSteps: [
      "Remember \u201Ccenti-\u201D = 100 (1 m = 100 cm).",
      "Remember \u201Ckilo-\u201D and \u201Cmilli-\u201D = 1 000 (1 km = 1 000 m, 1 kg = 1 000 g, 1 \u2113 = 1 000 ml).",
      "Watch zeros closely: 2 kg 50 g = 2 050 g (NOT 250 g and NOT 2 500 g!)."
    ],
    knowledgeComponents: ["1 m = 100 cm", "1 km = 1 000 m", "1 kg = 1 000 g", "1 \u2113 = 1 000 ml"],
    skills: ["Convert compound units to smaller unit", "Convert smaller unit back to compound"],
    observableCompetency: "Convert accurately between compound metric units and single smaller units.",
    slpDimensions: ["conceptual_understanding", "procedural_fluency", "self_monitoring"],
    difficultyVector: D_P3,
    visual: {
      type: "place_value",
      caption: "Kilo- and milli- work in groups of 1 000; always fill 3 digits for the smaller unit (e.g. 050 g).",
      defaultA: 2,
      defaultB: 0,
      defaultC: 5,
      unit: "units"
    },
    workedExample: {
      problem: "Convert 3 km 45 m into metres.",
      steps: [
        { title: "Convert km to m", expression: "3 km = 3 \xD7 1 000 = 3 000 m", explanation: "1 km equals 1 000 m." },
        { title: "Add remaining metres", expression: "3 000 + 45 = 3 045 m", explanation: "Keep 0 in the hundreds place!" }
      ],
      finalAnswer: "3 045 m"
    },
    guided: [
      {
        id: "p3_cu_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Convert 2 kg 80 g into grams.",
        contextLabel: "kg & g \u2192 g",
        canonicalAnswer: "2080",
        unit: "g",
        placeholder: "Grams",
        hints: {
          L0: "1 kg equals 1 000 g.",
          L1: "2 kg = 2 000 g.",
          L2: "Add 80 g to 2 000 g.",
          L3: "Remember the zero placeholder: 2 _ 8 0.",
          L4: "1 kg 30 g = 1 000 + 30 = 1 030 g."
        },
        solutionSummary: "2 kg 80 g = 2 000 + 80 = 2 080 g.",
        keyTakeaway: "Always keep 3 digits after the thousands place for g, m, and ml.",
        slpDimensions: ["procedural_fluency", "self_monitoring"],
        difficulty: D_P3
      },
      {
        id: "p3_cu_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Convert 4 m 6 cm into centimetres.",
        contextLabel: "m & cm \u2192 cm",
        canonicalAnswer: "406",
        unit: "cm",
        placeholder: "cm",
        hints: {
          L0: "How many centimetres are in 1 metre?",
          L1: "1 m = 100 cm, so 4 m = 400 cm.",
          L2: "Add 6 cm.",
          L3: "400 + 6 = ___ cm.",
          L4: "2 m 5 cm = 205 cm (not 25 cm!)."
        },
        solutionSummary: "4 m 6 cm = 400 + 6 = 406 cm.",
        keyTakeaway: "Use 2 digits after the hundreds place for cm inside metres.",
        slpDimensions: ["conceptual_understanding", "procedural_fluency"],
        difficulty: D_P3
      }
    ],
    independent: [
      {
        id: "p3_cu_i1",
        purpose: "independent_check",
        interaction: "single_choice",
        prompt: "Convert 1 520 ml into litres and millilitres.",
        contextLabel: "ml \u2192 \u2113 & ml",
        canonicalAnswer: "b",
        options: [
          { id: "a", label: "15 \u2113 20 ml", misconceptionCode: "div_100_instead_1000", misconceptionSummary: "Used 100 ml = 1 \u2113 instead of 1 000 ml = 1 \u2113.", tutorNote: "There are 1 000 ml in 1 \u2113, not 100!" },
          { id: "b", label: "1 \u2113 520 ml", isCorrect: true, tutorNote: "1 520 = 1 000 + 520 = 1 \u2113 520 ml." },
          { id: "c", label: "1 \u2113 52 ml", misconceptionCode: "dropped_zero", misconceptionSummary: "Dropped the trailing zero from 520 ml.", tutorNote: "Keep the full 520 ml." }
        ],
        hints: {
          L0: "Split 1 520 into thousands and the rest.",
          L1: "1 000 ml = 1 \u2113.",
          L2: "520 ml stays in millilitres.",
          L3: "1 \u2113 ___ ml.",
          L4: "2 350 ml = 2 \u2113 350 ml."
        },
        solutionSummary: "1 520 ml = 1 \u2113 520 ml.",
        keyTakeaway: "The thousands digit tells full litres; the last 3 digits tell ml.",
        slpDimensions: ["representation_skills", "procedural_fluency"],
        difficulty: D_P3
      }
    ],
    transfer: {
      id: "p3_cu_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A jug holds 1 \u2113 200 ml of juice. Ken pours out 450 ml. How many ml of juice are left?",
      contextLabel: "Mixed unit subtraction",
      canonicalAnswer: "750",
      unit: "ml",
      placeholder: "Remaining ml",
      hints: {
        L0: "Convert the jug volume into millilitres first.",
        L1: "1 \u2113 200 ml = 1 200 ml.",
        L2: "Subtract 450 from 1 200.",
        L3: "1 200 \u2212 450 = ___ ml.",
        L4: "1 \u2113 (1 000 ml) minus 300 ml leaves 700 ml."
      },
      solutionSummary: "1 200 \u2212 450 = 750 ml.",
      keyTakeaway: "Convert to the smaller unit first for error-free subtraction.",
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      difficulty: { ...D_P3, steps: 2 }
    },
    retention: {
      id: "p3_cu_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "How many metres are in 5 km?",
      contextLabel: "Metric factor recall",
      canonicalAnswer: "5000",
      unit: "m",
      placeholder: "Metres",
      hints: {
        L0: "\u201Ckilo\u201D always means one thousand.",
        L1: "1 km = 1 000 m.",
        L2: "Multiply 5 by 1 000.",
        L3: "5 \xD7 1 000 = ___.",
        L4: "3 km = 3 000 m."
      },
      solutionSummary: "5 km = 5 000 m.",
      keyTakeaway: "kilo = 1 000, centi = 1/100, milli = 1/1 000.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P3
    },
    misconceptions: [
      { code: "div_100_instead_1000", title: "Confuses \xD7100 (m\u2194cm) with \xD71 000 (kg/km/\u2113)", remediation: "Write a 2-row anchor chart separating 100 (cm) from 1 000 (m, g, ml)." }
    ],
    parentHomeActivity: {
      title: "Water bottle math",
      setting: "Sports bag",
      steps: "Look at a 1.5 \u2113 or 500 ml bottle and ask how many 250 ml cups fill it."
    }
  }),
  // 7. P3 Geometry: Angles (concepts, right/smaller/greater than right angle) (p. 36)
  buildSyllabusLesson({
    id: "p3_angles_right",
    code: "P3-GE-01",
    title: "Angles & Right-Angle Comparisons",
    level: "P3",
    pathway: "Core",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Geometry",
    officialTopicId: "moe25_p3_geo_1",
    officialSyllabusRef: "P3 Angles 1.1\u20131.2",
    officialPdfPage: 36,
    topic: "Angles",
    subtopic: "Concept of angle; right angle, smaller/greater than a right angle",
    estimatedMinutes: 7,
    prerequisites: ["p1_2d_shapes"],
    summary: "Spot angles where two straight lines meet and compare them against the square corner of a right angle.",
    conceptSteps: [
      "An angle is formed when two straight lines meet at a point (called a vertex). The opening size \u2014 NOT the line length \u2014 determines the angle size.",
      "A right angle looks like the exact square corner of a sheet of paper or a book (90\xB0).",
      "An angle smaller than a right angle is sharper (acute); an angle greater than a right angle opens wider (obtuse)."
    ],
    knowledgeComponents: ["Concept of angle opening", "Right angle corner test", "Comparing smaller/greater than right angle"],
    skills: ["Use paper corner to test right angles", "Classify angles relative to a right angle"],
    observableCompetency: "Identify angles in 2D figures and classify them as right, smaller than a right angle, or greater than a right angle.",
    slpDimensions: ["conceptual_understanding", "representation_skills", "logical_reasoning"],
    difficultyVector: D_P3,
    visual: {
      type: "angle_dial",
      caption: "Sweep the angle dial past 90\xB0 to compare smaller-than-right, right, and greater-than-right openings.",
      defaultA: 90,
      defaultB: 1,
      unit: "\xB0"
    },
    workedExample: {
      problem: "How many right angles are inside a rectangle?",
      steps: [
        { title: "Check each corner with a paper edge", expression: "4 corners tested", explanation: "Top-left, top-right, bottom-left, bottom-right all fit squarely." },
        { title: "Count matches", expression: "4 right angles", explanation: "Every corner of a rectangle or square is a right angle." }
      ],
      finalAnswer: "4 right angles"
    },
    guided: [
      {
        id: "p3_ang_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "How many angles does a triangle have?",
        contextLabel: "Counting inside angles",
        canonicalAnswer: "3",
        unit: "angles",
        placeholder: "Number of angles",
        hints: {
          L0: "Count every sharp corner where two sides meet.",
          L1: "A triangle has 3 straight sides.",
          L2: "Each vertex makes 1 inside angle.",
          L3: "Count = ___.",
          L4: "A square has 4 inside angles; a triangle has 3."
        },
        solutionSummary: "A triangle has 3 inside angles.",
        keyTakeaway: "In closed straight-sided shapes, number of sides = number of inside angles.",
        slpDimensions: ["representation_skills"],
        difficulty: D_P3
      },
      {
        id: "p3_ang_g2",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "At 3:00 on an analog clock, what kind of angle is between the hour and minute hands?",
        contextLabel: "Clock corner comparison",
        canonicalAnswer: "b",
        options: [
          { id: "a", label: "Smaller than a right angle", misconceptionCode: "underestimated_90", misconceptionSummary: "Thought 3:00 was sharper than a square corner.", tutorNote: "At 3:00 one hand points straight up (12) and one points straight right (3) \u2014 an exact L-corner!" },
          { id: "b", label: "A right angle", isCorrect: true, tutorNote: "12 and 3 form a square corner (quarter turn)." },
          { id: "c", label: "Greater than a right angle", misconceptionCode: "overestimated_90", misconceptionSummary: "Thought 3:00 opened wider than a square corner.", tutorNote: "4:00 is greater than a right angle; 3:00 is exactly right." }
        ],
        hints: {
          L0: "Picture the hands at 12 and 3.",
          L1: "Compare the L-shape against the corner of a book.",
          L2: "They match perfectly.",
          L3: "A quarter-turn is a ___ angle.",
          L4: "2:00 is smaller than a right angle; 3:00 is a right angle."
        },
        solutionSummary: "At 3:00, the hands form a square corner \u2014 a right angle.",
        keyTakeaway: "Both 3:00 and 9:00 show crisp right angles.",
        slpDimensions: ["conceptual_understanding", "representation_skills"],
        difficulty: D_P3
      }
    ],
    independent: [
      {
        id: "p3_ang_i1",
        purpose: "independent_check",
        interaction: "single_choice",
        prompt: "True or false: Making the two arms of an angle longer makes the angle size bigger.",
        contextLabel: "Angle invariance concept",
        canonicalAnswer: "b",
        options: [
          { id: "a", label: "True \u2014 longer lines make a bigger angle", misconceptionCode: "arm_length_equals_angle", misconceptionSummary: "Confused line length with turn opening.", tutorNote: "Think of opening scissors wide vs long: the gap size (turn) stays the same!" },
          { id: "b", label: "False \u2014 only the amount of turn/opening changes angle size", isCorrect: true, tutorNote: "Line length never changes the opening between the lines." }
        ],
        hints: {
          L0: "Imagine drawing a right-angle corner on a small sticky note vs a giant wall.",
          L1: "Does the corner stop being a square corner when lines grow longer?",
          L2: "Only widening or closing the hinge changes the angle.",
          L3: "Choose False.",
          L4: "A small book corner and a door frame corner are both right angles."
        },
        solutionSummary: "False \u2014 angle size measures the opening/turn, not line length.",
        keyTakeaway: "Longer arms do NOT make a larger angle.",
        slpDimensions: ["conceptual_understanding", "logical_reasoning"],
        difficulty: D_P3
      }
    ],
    transfer: {
      id: "p3_ang_t1",
      purpose: "transfer",
      interaction: "single_choice",
      prompt: "Look at the clock at 5:00. The angle between the hour and minute hands is:",
      contextLabel: "Wide angle on clock",
      canonicalAnswer: "c",
      options: [
        { id: "a", label: "Smaller than a right angle", misconceptionCode: "underestimated_90", misconceptionSummary: "Missed that 5:00 opens wider than 3:00.", tutorNote: "At 3:00 it is already a right angle; 5:00 swings even wider." },
        { id: "b", label: "Exactly a right angle", misconceptionCode: "confused_3_and_5", misconceptionSummary: "Confused 5:00 with 3:00.", tutorNote: "Only 3:00 and 9:00 make right angles on the hour." },
        { id: "c", label: "Greater than a right angle", isCorrect: true, tutorNote: "From 12 past 3 to 5 opens wider than a square corner." }
      ],
      hints: {
        L0: "Compare 5:00 against 3:00 (which is a right angle).",
        L1: "The hour hand moved past 3 to 5.",
        L2: "So the opening is wider than a square corner.",
        L3: "Greater than a right angle.",
        L4: "1:00 is smaller than right; 4:00 and 5:00 are greater than right."
      },
      solutionSummary: "5:00 opens wider than 3:00, so it is greater than a right angle.",
      keyTakeaway: "Always use a right-angle corner (3:00 or paper corner) as your benchmark.",
      slpDimensions: ["transfer_of_learning"],
      difficulty: D_P3
    },
    retention: {
      id: "p3_ang_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "How many right angles does a square have?",
      contextLabel: "Right-angle recall",
      canonicalAnswer: "4",
      unit: "right angles",
      placeholder: "Count",
      hints: {
        L0: "Check each corner of a square.",
        L1: "Every corner is an exact L-shape.",
        L2: "Count all four corners.",
        L3: "___ right angles.",
        L4: "A rectangle also has 4 right angles."
      },
      solutionSummary: "A square has 4 right angles.",
      keyTakeaway: "Square and rectangle corners are always right angles.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P3
    },
    misconceptions: [
      { code: "arm_length_equals_angle", title: "Assumes longer arms mean a larger angle", remediation: "Compare a tiny paper square corner on top of a huge wall corner to show exact match." }
    ],
    parentHomeActivity: {
      title: "Right-angle corner detective",
      setting: "Living room",
      steps: "Fold a scrap paper corner neatly and test 5 objects (window, open book, roof picture, scissors) as right, smaller, or greater."
    }
  }),
  // 8. P3 Geometry: Perpendicular and Parallel Lines (p. 36)
  buildSyllabusLesson({
    id: "p3_perp_parallel",
    code: "P3-GE-02",
    title: "Perpendicular & Parallel Lines",
    level: "P3",
    pathway: "Core",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Geometry",
    officialTopicId: "moe25_p3_geo_2",
    officialSyllabusRef: "P3 Perpendicular and Parallel Lines 2.1\u20132.2",
    officialPdfPage: 36,
    topic: "Perpendicular and Parallel Lines",
    subtopic: "Identifying and drawing perpendicular (\u22A5) and parallel (//) lines",
    estimatedMinutes: 8,
    prerequisites: ["p3_angles_right"],
    summary: "Spot lines that meet at right angles (perpendicular) and lines that stay the same distance apart forever (parallel).",
    conceptSteps: [
      "Perpendicular lines (\u22A5) meet or cross to form a right angle (like the corner of a + sign or the letter T).",
      "Parallel lines (//) always stay the same distance apart and never meet, even if extended forever (like MRT tracks or opposite sides of a ruler).",
      "A slanted line is NOT parallel to a horizontal line \u2014 if you extend them, they will eventually cross!"
    ],
    knowledgeComponents: ["Perpendicular right-angle meeting", "Parallel equal-distance rule", "Symbols \u22A5 and //"],
    skills: ["Test perpendicularity with set-square/corner", "Check parallel spacing across grid squares"],
    observableCompetency: "Identify perpendicular and parallel pairs of lines in figures and grids.",
    slpDimensions: ["conceptual_understanding", "representation_skills", "logical_reasoning"],
    difficultyVector: D_P3,
    visual: {
      type: "area_grid",
      caption: "Horizontal and vertical grid lines meet perpendicularly (\u22A5); opposite rows or columns stay parallel (//).",
      defaultA: 6,
      defaultB: 4,
      unit: "units"
    },
    workedExample: {
      problem: "In a rectangle ABCD, how many pairs of parallel sides are there?",
      steps: [
        { title: "Check opposite horizontal sides", expression: "Top // Bottom (1st pair)", explanation: "Same distance apart everywhere." },
        { title: "Check opposite vertical sides", expression: "Left // Right (2nd pair)", explanation: "Never meet if extended." }
      ],
      finalAnswer: "2 pairs of parallel sides"
    },
    guided: [
      {
        id: "p3_pp_g1",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "Which pair of everyday objects BEST shows PARALLEL lines?",
        contextLabel: "Real-world parallel lines",
        canonicalAnswer: "a",
        options: [
          { id: "a", label: "Two rails of a straight train track", isCorrect: true, tutorNote: "Train rails stay the exact same distance apart and never meet." },
          { id: "b", label: "Hands of a clock at 3:00", misconceptionCode: "confused_perp_parallel", misconceptionSummary: "Picked perpendicular lines instead of parallel.", tutorNote: "Clock hands at 3:00 meet at a right angle \u2014 they are PERPENDICULAR." },
          { id: "c", label: "Two sides of a triangle", misconceptionCode: "slanted_meet", misconceptionSummary: "Ignored that triangle sides meet at a corner.", tutorNote: "Every pair of triangle sides meets at a vertex." }
        ],
        hints: {
          L0: "Parallel lines never touch, even if you extend them.",
          L1: "Do clock hands at 3:00 meet?",
          L2: "Do straight train rails ever cross?",
          L3: "Choose the equal-gap pair.",
          L4: "Opposite edges of a notebook are parallel."
        },
        solutionSummary: "Straight train track rails stay equal distance apart \u2014 parallel.",
        keyTakeaway: "Parallel = never meet (like the two l\u2019s in \u201Cparallel\u201D).",
        slpDimensions: ["conceptual_understanding"],
        difficulty: D_P3
      },
      {
        id: "p3_pp_g2",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "What angle do two PERPENDICULAR lines form where they meet?",
        contextLabel: "Perpendicular definition",
        canonicalAnswer: "b",
        options: [
          { id: "a", label: "Smaller than a right angle", misconceptionCode: "perp_angle_error", misconceptionSummary: "Thought perpendicular lines meet sharply.", tutorNote: "Perpendicular lines always make a crisp square corner." },
          { id: "b", label: "A right angle (90\xB0)", isCorrect: true, tutorNote: "Meeting at a right angle is the exact definition of perpendicular." },
          { id: "c", label: "They never meet", misconceptionCode: "confused_perp_parallel", misconceptionSummary: "Gave the parallel definition instead.", tutorNote: "Lines that never meet are parallel, not perpendicular." }
        ],
        hints: {
          L0: "Think of the corner of a square or letter L.",
          L1: "Check the symbol \u22A5 \u2014 notice the upright line on the flat line.",
          L2: "A set-square tests for a square corner.",
          L3: "A right angle.",
          L4: "The floor and wall of a room meet at a right angle (perpendicular)."
        },
        solutionSummary: "Perpendicular lines meet at a right angle (90\xB0).",
        keyTakeaway: "Perpendicular = meet at a right angle (\u22A5).",
        slpDimensions: ["conceptual_understanding", "representation_skills"],
        difficulty: D_P3
      }
    ],
    independent: [
      {
        id: "p3_pp_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "How many pairs of perpendicular sides are at the corners of a single rectangle?",
        contextLabel: "Perpendicular pairs in rectangle",
        canonicalAnswer: "4",
        unit: "pairs",
        placeholder: "Pairs",
        hints: {
          L0: "Each right-angle corner joins two perpendicular sides.",
          L1: "Count how many right-angle corners a rectangle has.",
          L2: "Top-left, top-right, bottom-left, bottom-right.",
          L3: "4 corners \u2192 ___ pairs.",
          L4: "An L-shape has 1 perpendicular pair; a rectangle has 4 corners."
        },
        solutionSummary: "A rectangle has 4 right-angle corners, giving 4 pairs of perpendicular sides.",
        keyTakeaway: "Check each corner independently with a paper corner or set-square.",
        slpDimensions: ["representation_skills", "logical_reasoning"],
        difficulty: D_P3
      }
    ],
    transfer: {
      id: "p3_pp_t1",
      purpose: "transfer",
      interaction: "single_choice",
      prompt: "Line A is perpendicular to Line C. Line B is ALSO perpendicular to Line C. How are Line A and Line B related?",
      contextLabel: "Connecting \u22A5 and //",
      canonicalAnswer: "a",
      options: [
        { id: "a", label: "Line A and Line B are parallel to each other", isCorrect: true, tutorNote: "Like rungs on a ladder or fence posts standing upright on flat ground \u2014 they never meet!" },
        { id: "b", label: "Line A and Line B are perpendicular to each other", misconceptionCode: "confused_perp_parallel", misconceptionSummary: "Mixed up standing upright lines on the same base.", tutorNote: "Draw a flat Line C with two upright posts A and B \u2014 do A and B cross?" },
        { id: "c", label: "They form a triangle with C", misconceptionCode: "slanted_meet", misconceptionSummary: "Forgot both meet C at 90\xB0.", tutorNote: "Both go straight up from C at 90\xB0, staying equally spaced." }
      ],
      hints: {
        L0: "Draw flat ground (Line C).",
        L1: "Draw two straight lampposts (A and B) standing vertically on it.",
        L2: "Do the lampposts lean toward each other?",
        L3: "They stay equal distance apart \u2014 ___.",
        L4: "Ladder rungs are all perpendicular to the left rail and parallel to each other."
      },
      solutionSummary: "Two lines perpendicular to the same straight line are parallel to each other.",
      keyTakeaway: "Sketch a quick picture \u2014 geometry relationships pop right out!",
      slpDimensions: ["transfer_of_learning", "logical_reasoning"],
      difficulty: { ...D_P3, reasoningDemand: 3 }
    },
    retention: {
      id: "p3_pp_r1",
      purpose: "retention_check",
      interaction: "single_choice",
      prompt: "Which capital letter contains a pair of parallel lines?",
      contextLabel: "Letters geometry",
      canonicalAnswer: "b",
      options: [
        { id: "a", label: "V", misconceptionCode: "slanted_meet", misconceptionSummary: "Sides of V meet at the bottom.", tutorNote: "The two strokes of V meet at a point." },
        { id: "b", label: "H", isCorrect: true, tutorNote: "The two vertical bars of H are parallel (and perpendicular to the middle bar!)." },
        { id: "c", label: "T", misconceptionCode: "confused_perp_parallel", misconceptionSummary: "T has perpendicular lines, not parallel.", tutorNote: "The strokes of T cross at right angles (\u22A5)." }
      ],
      hints: {
        L0: "Look for two strokes that run side by side without meeting.",
        L1: "Check H, V, and T.",
        L2: "H has two upright bars facing each other.",
        L3: "Choose H.",
        L4: "E and F also contain horizontal parallel strokes."
      },
      solutionSummary: "H has two parallel vertical strokes.",
      keyTakeaway: "H even shows both concepts: vertical // vertical, and bar \u22A5 uprights.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P3
    },
    misconceptions: [
      { code: "confused_perp_parallel", title: "Swaps perpendicular and parallel labels", remediation: "Memory hook: the two l\u2019s in paraLLel never meet; the T in perpendiculaR meets at a right angle." }
    ],
    parentHomeActivity: {
      title: "HDB window grille hunt",
      setting: "Home",
      steps: "Spot parallel window bars and perpendicular frame corners in your living room."
    }
  }),
  // 9. P3 Statistics: Bar Graphs with Axis Scales (p. 36)
  buildSyllabusLesson({
    id: "p3_bar_graphs",
    code: "P3-ST-01",
    title: "Bar Graphs with Different Axis Scales",
    level: "P3",
    pathway: "Core",
    strand: "Data Analysis",
    moeStrand: "Statistics",
    moeSubStrand: "Data Representation and Interpretation",
    officialTopicId: "moe25_p3_stat_1",
    officialSyllabusRef: "P3 Bar Graphs 1.1\u20131.2",
    officialPdfPage: 36,
    topic: "Bar Graphs",
    subtopic: "Reading/interpreting bar graphs with varying axis intervals",
    estimatedMinutes: 8,
    prerequisites: ["p2_picture_graphs_scaled"],
    summary: "Read the scale interval between grid lines on a bar graph accurately \u2014 including values halfway between ticks.",
    conceptSteps: [
      "Before reading any bar, check the step size (interval) along the numbered axis: is each grid line +2, +5, +10, or +20?",
      "If a bar stops exactly halfway between two labelled grid lines (for example, between 20 and 30), its value is halfway (25).",
      "Always read the exact numbers for each bar before adding or comparing."
    ],
    knowledgeComponents: ["Determining axis interval", "Half-interval interpolation", "Comparing bar graph totals/differences"],
    skills: ["Compute unlabeled tick values", "Read bars accurately across scales"],
    observableCompetency: "Read and compare data from bar graphs using different axis scales.",
    slpDimensions: ["representation_skills", "problem_interpretation", "self_monitoring"],
    difficultyVector: D_P3,
    visual: {
      type: "bar_model",
      caption: "Treat each unit segment as one axis grid interval (e.g. 5 or 10 units per tick).",
      defaultA: 4,
      defaultB: 8,
      defaultC: 10,
      unit: "visitors"
    },
    workedExample: {
      problem: "A bar graph axis is marked 0, 20, 40, 60 with 1 unlabeled tick halfway between each pair. A bar stops at the tick between 20 and 40. What is its value?",
      steps: [
        { title: "Find main interval", expression: "40 \u2212 20 = 20", explanation: "Each big gap represents 20." },
        { title: "Halve for midpoint", expression: "20 \xF7 2 = 10", explanation: "Each small step is 10." },
        { title: "Add to lower label", expression: "20 + 10 = 30", explanation: "The tick halfway between 20 and 40 is 30." }
      ],
      finalAnswer: "30"
    },
    guided: [
      {
        id: "p3_bg_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A bar graph axis goes 0, 10, 20, 30, 40 with one unlabelled tick halfway between each pair. What value is halfway between 10 and 20?",
        contextLabel: "Reading halfway tick",
        canonicalAnswer: "15",
        placeholder: "Value",
        hints: {
          L0: "Find the gap between 10 and 20.",
          L1: "Gap = 10; half of 10 = 5.",
          L2: "Add 5 to 10.",
          L3: "10 + 5 = ___.",
          L4: "Halfway between 30 and 40 is 35."
        },
        solutionSummary: "Halfway between 10 and 20 is 15.",
        keyTakeaway: "Divide the big gap by the number of small spaces inside it.",
        slpDimensions: ["representation_skills"],
        difficulty: D_P3
      },
      {
        id: "p3_bg_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Bar graph of library loans (in tens): Mon: 40, Tue: 25, Wed: 55, Thu: 30. How many MORE books were loaned on Wed than Tue?",
        contextLabel: "Comparing scaled bars",
        canonicalAnswer: "30",
        unit: "books",
        placeholder: "Difference",
        hints: {
          L0: "Pick only Wed and Tue.",
          L1: "Wed = 55, Tue = 25.",
          L2: "Subtract 25 from 55.",
          L3: "55 \u2212 25 = ___.",
          L4: "If Mon=40 and Thu=30, difference is 10."
        },
        solutionSummary: "55 \u2212 25 = 30 more books.",
        keyTakeaway: "Double-check you read the exact value of each requested bar.",
        slpDimensions: ["problem_interpretation", "procedural_fluency"],
        difficulty: D_P3
      }
    ],
    independent: [
      {
        id: "p3_bg_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "A vertical axis is labelled 0, 50, 100, 150 with 5 equal small spaces between 0 and 50. What is the value of EACH small grid line?",
        contextLabel: "Scale subdivision",
        canonicalAnswer: "10",
        placeholder: "Value per step",
        hints: {
          L0: "Count the spaces between 0 and 50: 5 equal spaces.",
          L1: "Split 50 equally into 5 parts.",
          L2: "50 \xF7 5.",
          L3: "Check: 10, 20, 30, 40, 50!",
          L4: "If 4 equal spaces span 0 to 20, each space is 20 \xF7 4 = 5."
        },
        solutionSummary: "50 \xF7 5 = 10 per small grid line.",
        keyTakeaway: "Always divide the labelled gap by the number of equal spaces (not lines!).",
        slpDimensions: ["representation_skills", "conceptual_understanding"],
        difficulty: D_P3
      }
    ],
    transfer: {
      id: "p3_bg_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "Tickets sold bar graph: Fri = 120, Sat = 180, Sun = 150. The total goal for the weekend is 500 tickets. How many more tickets are needed?",
      contextLabel: "Multi-step bar graph goal",
      canonicalAnswer: "50",
      unit: "tickets",
      placeholder: "Tickets needed",
      hints: {
        L0: "Sum Fri, Sat, and Sun first.",
        L1: "120 + 180 = 300.",
        L2: "300 + 150 = 450 tickets sold.",
        L3: "500 \u2212 450 = ___.",
        L4: "Pairing 120 + 180 makes a tidy 300!"
      },
      solutionSummary: "Total sold = 120 + 180 + 150 = 450. Shortfall = 500 \u2212 450 = 50 tickets.",
      keyTakeaway: "Pair friendly numbers that make hundreds when summing bars.",
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      difficulty: { ...D_P3, steps: 2 }
    },
    retention: {
      id: "p3_bg_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "On a bar graph axis jumping by 4s (0, 4, 8, 12, \u2026), what is the 6th labelled number after 0?",
      contextLabel: "Axis interval recall",
      canonicalAnswer: "24",
      placeholder: "Value",
      hints: {
        L0: "Count jumps of 4 six times.",
        L1: "4, 8, 12, 16, 20, 24.",
        L2: "6 \xD7 4.",
        L3: "6 \xD7 4 = ___.",
        L4: "The 5th step of 4 is 20."
      },
      solutionSummary: "6 \xD7 4 = 24.",
      keyTakeaway: "Every axis tick marks a constant multiple of the scale interval.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P3
    },
    misconceptions: [
      { code: "counts_lines_not_spaces", title: "Assumes every small grid line = 1", remediation: "Always compute gap \xF7 number of spaces before reading bars." }
    ],
    parentHomeActivity: {
      title: "Electricity bill bar chart",
      setting: "Home mail",
      steps: "Look at the monthly usage bar chart on a Singapore utility bill and ask which month was highest and the approximate difference."
    }
  })
];

// server/data/syllabusBatches/p4.ts
var D_P4 = {
  numberComplexity: 2,
  steps: 2,
  abstraction: 2,
  representation: 2,
  contextFamiliarity: 2,
  reasoningDemand: 2,
  languageLoad: 2,
  scaffolding: 2,
  transferDemand: 2
};
var BATCH_P4_LESSONS = [
  // 1. P4 Whole Numbers: Numbers up to 100 000 (p. 37)
  buildSyllabusLesson({
    id: "p4_numbers_100k",
    code: "P4-WN-01",
    title: "Numbers up to 100 000 & Rounding (\u2248)",
    level: "P4",
    pathway: "Core",
    strand: "Whole Numbers",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Whole Numbers",
    officialTopicId: "moe25_p4_wn_1",
    officialSyllabusRef: "P4 Whole Numbers 1.1\u20131.6",
    officialPdfPage: 37,
    topic: "Numbers up to 100 000",
    subtopic: "Ten thousands place value, rounding to nearest 10/100/1 000, use of \u2248",
    estimatedMinutes: 9,
    prerequisites: ["p3_numbers_10000"],
    summary: "Master 5-digit place value up to 100 000 and round numbers accurately using the approximation symbol \u2248.",
    conceptSteps: [
      "A 5-digit number adds the Ten Thousands (TTh) place to the left of Thousands.",
      "To round to a place (nearest 10, 100, or 1 000), look ONLY at the digit directly to its right.",
      "If that neighbour digit is 0\u20134, round down (keep place digit). If 5\u20139, round up (add 1 to place digit). Replace all digits to the right with 0s."
    ],
    knowledgeComponents: ["Ten thousands place value", "Rounding rule (0\u20134 down, 5\u20139 up)", "Symbol \u2248 meaning"],
    skills: ["Read/write 5-digit numbers", "Round to nearest 10, 100, and 1 000"],
    observableCompetency: "Value digits up to 100 000 and round accurately using \u2248.",
    slpDimensions: ["conceptual_understanding", "procedural_fluency", "self_monitoring"],
    difficultyVector: D_P4,
    visual: {
      type: "place_value",
      caption: "Use column thinking for digits right to left \u2014 rounding only inspects one column to the right.",
      defaultA: 6,
      defaultB: 4,
      defaultC: 8,
      unit: "units"
    },
    workedExample: {
      problem: "Round 47 520 to the nearest 1 000.",
      steps: [
        { title: "Underline target place", expression: "4[7] 520 (thousands = 7)", explanation: "We want whole thousands." },
        { title: "Inspect right neighbour", expression: "Hundreds digit = 5", explanation: "5 rounds UP." },
        { title: "Round and zero trailing digits", expression: "47 520 \u2248 48 000", explanation: "Use \u2248 for approximately equal." }
      ],
      finalAnswer: "48 000"
    },
    guided: [
      {
        id: "p4_n100k_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Round 34 648 to the nearest 100.",
        contextLabel: "Rounding to nearest 100",
        canonicalAnswer: "34600",
        placeholder: "Nearest 100",
        hints: {
          L0: "Look at the hundreds digit (6) and the digit right next to it (4).",
          L1: "Because the tens digit is 4 (less than 5), round down.",
          L2: "Keep the hundreds digit as 6.",
          L3: "Replace tens and ones with 0s: 34 6__.",
          L4: "12 349 rounded to nearest 100 is 12 300 because 4 < 5."
        },
        solutionSummary: "Tens digit is 4 (<5), so 34 648 \u2248 34 600.",
        keyTakeaway: "Do NOT cascade round from the 8 into the 4 \u2014 inspect only the tens digit!",
        slpDimensions: ["procedural_fluency", "self_monitoring"],
        difficulty: D_P4
      },
      {
        id: "p4_n100k_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "In 82 405, what is the value of the digit 8?",
        contextLabel: "Ten thousands value",
        canonicalAnswer: "80000",
        placeholder: "Value of 8",
        hints: {
          L0: "Count how many digits sit to the right of 8.",
          L1: "There are 4 digits after 8 (2, 4, 0, 5).",
          L2: "8 is in the ten thousands place.",
          L3: "8 \xD7 10 000 = ___.",
          L4: "In 53 100, the digit 5 stands for 50 000."
        },
        solutionSummary: "8 is in the ten thousands place, so its value is 80 000.",
        keyTakeaway: "Check the exact number of zeros: ten thousands has 4 zeros.",
        slpDimensions: ["conceptual_understanding"],
        difficulty: D_P4
      }
    ],
    independent: [
      {
        id: "p4_n100k_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Round 69 780 to the nearest 1 000.",
        contextLabel: "Carry-over rounding",
        canonicalAnswer: "70000",
        placeholder: "Nearest 1 000",
        hints: {
          L0: "Look at the hundreds digit: 7.",
          L1: "7 \u2265 5, so add 1 to the thousands digit (9).",
          L2: "69 thousands + 1 thousand = 70 thousands.",
          L3: "Write 70 followed by 3 zeros.",
          L4: "29 600 \u2248 30 000 when rounded to the nearest 1 000."
        },
        solutionSummary: "69 + 1 = 70 thousands, so 69 780 \u2248 70 000.",
        keyTakeaway: "Adding 1 to 9 carries over cleanly into the ten thousands place.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P4
      }
    ],
    transfer: {
      id: "p4_n100k_t1",
      purpose: "transfer",
      interaction: "single_choice",
      prompt: "A stadium crowd rounded to the nearest 1 000 is 25 000. Which could be the GREATEST actual crowd?",
      contextLabel: "Reverse rounding bounds",
      canonicalAnswer: "b",
      options: [
        { id: "a", label: "25 500", misconceptionCode: "midpoint_rounds_up", misconceptionSummary: "Thought 25 500 rounds down to 25 000.", tutorNote: "Careful! 25 500 has a 5 in the hundreds place, so it rounds UP to 26 000!" },
        { id: "b", label: "25 499", isCorrect: true, tutorNote: "25 499 is the largest integer that still rounds down to 25 000." },
        { id: "c", label: "24 999", misconceptionCode: "too_small_bound", misconceptionSummary: "Found a number below 25 000 instead of the greatest.", tutorNote: "25 400 is larger than 24 999 and still rounds to 25 000." }
      ],
      hints: {
        L0: "Test each choice by rounding it to the nearest 1 000.",
        L1: "25 500 rounds UP to 26 000.",
        L2: "What whole number sits just 1 below 25 500?",
        L3: "25 500 \u2212 1 = ___.",
        L4: "Greatest whole number rounding to 4 000 is 4 499."
      },
      solutionSummary: "25 499 rounds to 25 000, while 25 500 already rounds to 26 000.",
      keyTakeaway: "For nearest 1 000, range is \u2212500 up to +499.",
      slpDimensions: ["transfer_of_learning", "logical_reasoning"],
      difficulty: { ...D_P4, reasoningDemand: 3 }
    },
    retention: {
      id: "p4_n100k_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Round 8 465 to the nearest 10.",
      contextLabel: "Rounding recall",
      canonicalAnswer: "8470",
      placeholder: "Nearest 10",
      hints: {
        L0: "Look at the ones digit (5).",
        L1: "5 rounds UP.",
        L2: "6 tens becomes 7 tens.",
        L3: "8 4__.",
        L4: "1 235 rounded to nearest 10 is 1 240."
      },
      solutionSummary: "Ones digit is 5 \u2192 round up to 8 470.",
      keyTakeaway: "5 always rounds up in primary school mathematics.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P4
    },
    misconceptions: [
      { code: "midpoint_rounds_up", title: "Believes 25 500 rounds to 25 000", remediation: "Always test the boundary by rounding it forward directly." }
    ],
    parentHomeActivity: {
      title: "HDB resale price rounding",
      setting: "News reading",
      steps: "Round real numbers under 100 000 (like concert tickets or marathon runners) to the nearest 100 and 1 000."
    }
  }),
  // 2. P4 Whole Numbers: Four Operations (4×1, 3×2, 4÷1) (p. 37)
  buildSyllabusLesson({
    id: "p4_four_ops_wn",
    code: "P4-WN-03",
    title: "Multi-Digit Multiplication & Long Division",
    level: "P4",
    pathway: "Core",
    strand: "Whole Numbers",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Whole Numbers",
    officialTopicId: "moe25_p4_wn_3",
    officialSyllabusRef: "P4 Whole Numbers 3.1\u20133.2",
    officialPdfPage: 37,
    topic: "Four Operations",
    subtopic: "4-digit \xD7 1-digit, 3-digit \xD7 2-digit, and 4-digit \xF7 1-digit",
    estimatedMinutes: 10,
    prerequisites: ["p3_mult_div_6789", "p4_numbers_100k"],
    summary: "Multiply 3-digit by 2-digit numbers using partial products and divide 4-digit numbers cleanly by 1-digit divisors.",
    conceptSteps: [
      "When multiplying by a 2-digit number (like \xD7 24), multiply by the ones (\xD7 4) AND by the tens (\xD7 20 \u2014 remember the placeholder 0!), then add.",
      "Estimate first (e.g. 215 \xD7 24 \u2248 200 \xD7 25 = 5 000) to catch dropped placeholder zeros.",
      "For 4-digit \xF7 1-digit, work left to right and bring down one digit at a time; write 0 in the quotient when a digit is smaller than the divisor."
    ],
    knowledgeComponents: ["2-digit multiplication placeholder zero", "Partial products", "4-digit \xF7 1-digit with zero in quotient"],
    skills: ["Multiply 3-digit \xD7 2-digit", "Divide 4-digit \xF7 1-digit accurately"],
    observableCompetency: "Execute multi-digit multiplication and division algorithms and verify reasonableness.",
    slpDimensions: ["procedural_fluency", "self_monitoring", "strategy_selection"],
    difficultyVector: { ...D_P4, numberComplexity: 3 },
    visual: {
      type: "area_grid",
      caption: "Area models split multiplication into smaller rectangles whose areas sum to the final product.",
      defaultA: 8,
      defaultB: 6,
      unit: "units"
    },
    workedExample: {
      problem: "Calculate 124 \xD7 23.",
      steps: [
        { title: "Multiply by ones (3)", expression: "124 \xD7 3 = 372", explanation: "First partial product." },
        { title: "Multiply by tens (20)", expression: "124 \xD7 20 = 2 480", explanation: "Place 0 in ones column first!" },
        { title: "Sum partial products", expression: "372 + 2 480 = 2 852", explanation: "Estimate check: 120 \xD7 25 = 3 000 \u2248 2 852." }
      ],
      finalAnswer: "2 852"
    },
    guided: [
      {
        id: "p4_fo_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Find 213 \xD7 14.",
        contextLabel: "3-digit \xD7 2-digit",
        canonicalAnswer: "2982",
        placeholder: "Product",
        hints: {
          L0: "Split 14 into 10 + 4.",
          L1: "213 \xD7 10 = 2 130.",
          L2: "213 \xD7 4 = 852.",
          L3: "Add 2 130 + 852 = ___.",
          L4: "112 \xD7 13 = 1 120 + 336 = 1 456."
        },
        solutionSummary: "2 130 + 852 = 2 982.",
        keyTakeaway: "Never forget the 0 when multiplying by the tens digit!",
        slpDimensions: ["procedural_fluency"],
        difficulty: { ...D_P4, numberComplexity: 3 }
      },
      {
        id: "p4_fo_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Divide 4 216 by 4.",
        contextLabel: "Zero in the quotient",
        canonicalAnswer: "1054",
        placeholder: "Quotient",
        hints: {
          L0: "Split 4 216 cleanly: 4 000 + 216.",
          L1: "4 000 \xF7 4 = 1 000.",
          L2: "216 \xF7 4 = (200 \xF7 4) + (16 \xF7 4) = 54.",
          L3: "1 000 + 54 = ___.",
          L4: "3 150 \xF7 3 = 1 000 + 50 = 1 050 (not 150!)."
        },
        solutionSummary: "4 216 \xF7 4 = 1 054 (check: 1 054 \xD7 4 = 4 216).",
        keyTakeaway: "Always write 0 in the quotient when a place value cannot divide.",
        slpDimensions: ["procedural_fluency", "self_monitoring"],
        difficulty: { ...D_P4, numberComplexity: 3 }
      }
    ],
    independent: [
      {
        id: "p4_fo_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "A warehouse packs 24 bottles into each crate. How many bottles are in 135 crates?",
        contextLabel: "Multi-digit word problem",
        canonicalAnswer: "3240",
        unit: "bottles",
        placeholder: "Total bottles",
        hints: {
          L0: "Compute 135 \xD7 24.",
          L1: "135 \xD7 20 = 2 700.",
          L2: "135 \xD7 4 = 540.",
          L3: "2 700 + 540 = ___.",
          L4: "125 \xD7 24 = 2 500 + 500 = 3 000."
        },
        solutionSummary: "2 700 + 540 = 3 240 bottles.",
        keyTakeaway: "Check reasonableness: 135 \xD7 24 \u2248 135 \xD7 25 \u2248 3 375.",
        slpDimensions: ["problem_interpretation", "procedural_fluency"],
        difficulty: { ...D_P4, numberComplexity: 3 }
      }
    ],
    transfer: {
      id: "p4_fo_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "1 860 flyers are shared equally among 6 volunteers. Each volunteer delivers 125 flyers before lunch. How many flyers does EACH volunteer have left after lunch?",
      contextLabel: "Division then subtraction",
      canonicalAnswer: "185",
      unit: "flyers",
      placeholder: "Flyers left each",
      hints: {
        L0: "First find how many flyers ONE volunteer starts with.",
        L1: "1 860 \xF7 6 = 310 flyers each.",
        L2: "Subtract the 125 delivered before lunch.",
        L3: "310 \u2212 125 = ___.",
        L4: "Check: (185 + 125) \xD7 6 = 310 \xD7 6 = 1 860."
      },
      solutionSummary: "Each gets 1 860 \xF7 6 = 310 flyers. Remaining = 310 \u2212 125 = 185 flyers each.",
      keyTakeaway: "Keep track of \u201Ceach\u201D vs \u201Caltogether\u201D at every step.",
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      difficulty: { ...D_P4, steps: 2, reasoningDemand: 3 }
    },
    retention: {
      id: "p4_fo_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Find 1 205 \xD7 4.",
      contextLabel: "4-digit \xD7 1-digit recall",
      canonicalAnswer: "4820",
      placeholder: "Product",
      hints: {
        L0: "Split into 1 200 + 5.",
        L1: "1 200 \xD7 4 = 4 800.",
        L2: "5 \xD7 4 = 20.",
        L3: "4 800 + 20 = ___.",
        L4: "1 004 \xD7 3 = 3 012."
      },
      solutionSummary: "4 800 + 20 = 4 820.",
      keyTakeaway: "Split around internal zeros for fast mental checking.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P4
    },
    misconceptions: [
      { code: "dropped_quotient_zero", title: "Drops internal zero in 4 216 \xF7 4 = 154", remediation: "Always multiply quotient \xD7 divisor back to spot missing place value." }
    ],
    parentHomeActivity: {
      title: "Estimate-then-check challenge",
      setting: "Study table",
      steps: "Pick a 3-digit \xD7 2-digit product, estimate it first by rounding, then compute exact partial products to see how close the estimate was."
    }
  }),
  // 3. P4 Fractions: Mixed Numbers and Improper Fractions (p. 37)
  buildSyllabusLesson({
    id: "p4_mixed_improper",
    code: "P4-FR-01",
    title: "Mixed Numbers & Improper Fractions",
    level: "P4",
    pathway: "Core",
    strand: "Fractions & Decimals",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Fractions",
    officialTopicId: "moe25_p4_frac_1",
    officialSyllabusRef: "P4 Fractions 1.1",
    officialPdfPage: 37,
    topic: "Mixed Numbers and Improper Fractions",
    subtopic: "Converting between mixed numbers and improper fractions",
    estimatedMinutes: 8,
    prerequisites: ["p3_equiv_fractions"],
    summary: "Convert smoothly between improper fractions (numerator \u2265 denominator) and mixed numbers (whole + fraction).",
    conceptSteps: [
      "An improper fraction has numerator \u2265 denominator (e.g. 7/4 = seven quarters, more than 1 whole).",
      "Mixed number \u2192 improper: multiply (Whole \xD7 Denominator) + Numerator, keeping the denominator.",
      "Improper \u2192 mixed number: divide Numerator by Denominator. Quotient = whole number, remainder = new numerator."
    ],
    knowledgeComponents: ["Improper vs proper vs mixed", "Whole \xD7 D + N conversion", "Division with remainder conversion"],
    skills: ["Convert mixed \u2194 improper fluently", "Simplify resulting mixed numbers"],
    observableCompetency: "Convert between mixed numbers and improper fractions accurately and visualise wholes.",
    slpDimensions: ["conceptual_understanding", "representation_skills", "procedural_fluency"],
    difficultyVector: D_P4,
    visual: {
      type: "fraction_strips",
      caption: "Remember each full strip equals D/D = 1 whole.",
      defaultA: 3,
      defaultB: 4,
      defaultC: 4
    },
    workedExample: {
      problem: "Convert 11/4 into a mixed number.",
      steps: [
        { title: "Divide numerator by denominator", expression: "11 \xF7 4 = 2 R 3", explanation: "Two full groups of 4 fit inside 11, with 3 quarters left." },
        { title: "Write mixed number", expression: "2 3/4", explanation: "2 wholes and 3/4." }
      ],
      finalAnswer: "2 3/4"
    },
    guided: [
      {
        id: "p4_mi_g1",
        purpose: "guided_practice",
        interaction: "fraction_input",
        prompt: "Write 2 3/5 as an improper fraction.",
        contextLabel: "Mixed \u2192 improper",
        canonicalAnswer: "13/5",
        placeholder: "e.g. 13/5",
        hints: {
          L0: "Each whole equals 5/5.",
          L1: "2 wholes = 2 \xD7 5 = 10 fifths.",
          L2: "Add the extra 3 fifths.",
          L3: "(10 + 3)/5 = ___/5.",
          L4: "1 2/3 = (1\xD73 + 2)/3 = 5/3."
        },
        solutionSummary: "(2 \xD7 5 + 3)/5 = 13/5.",
        keyTakeaway: "Multiply whole \xD7 denominator, add numerator, keep denominator.",
        slpDimensions: ["procedural_fluency", "conceptual_understanding"],
        difficulty: D_P4
      },
      {
        id: "p4_mi_g2",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "Convert 14/3 into a mixed number.",
        contextLabel: "Improper \u2192 mixed",
        canonicalAnswer: "b",
        options: [
          { id: "a", label: "3 5/3", misconceptionCode: "still_improper", misconceptionSummary: "Left an improper fraction part inside a mixed number.", tutorNote: "5/3 is still more than 1 whole! Pull out one more group of 3." },
          { id: "b", label: "4 2/3", isCorrect: true, tutorNote: "14 \xF7 3 = 4 R 2, giving 4 wholes and 2/3." },
          { id: "c", label: "4 1/3", misconceptionCode: "remainder_error", misconceptionSummary: "Computed remainder incorrectly (4\xD73=12, not 13).", tutorNote: "4 \xD7 3 = 12, and 14 \u2212 12 = 2 remaining thirds." }
        ],
        hints: {
          L0: "Divide 14 by 3.",
          L1: "3 \xD7 4 = 12.",
          L2: "Remainder = 14 \u2212 12 = 2.",
          L3: "Whole 4, fraction ___/3.",
          L4: "11/3 = 3 2/3 because 3 \xD7 3 = 9 with remainder 2."
        },
        solutionSummary: "14 \xF7 3 = 4 R 2 \u2192 4 2/3.",
        keyTakeaway: "Check the fraction part of a mixed number is always proper (< 1).",
        slpDimensions: ["procedural_fluency", "self_monitoring"],
        difficulty: D_P4
      }
    ],
    independent: [
      {
        id: "p4_mi_i1",
        purpose: "independent_check",
        interaction: "fraction_input",
        prompt: "Convert 3 1/4 into an improper fraction.",
        contextLabel: "Mixed \u2192 improper",
        canonicalAnswer: "13/4",
        placeholder: "e.g. 13/4",
        hints: {
          L0: "3 wholes = 3 \xD7 4 quarters.",
          L1: "12 quarters + 1 quarter.",
          L2: "Keep denominator 4.",
          L3: "___/4.",
          L4: "2 1/4 = 9/4."
        },
        solutionSummary: "(3 \xD7 4 + 1)/4 = 13/4.",
        keyTakeaway: "Keep the denominator identical when converting.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P4
      }
    ],
    transfer: {
      id: "p4_mi_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "How many 1/6-pizza slices are there in 2 1/2 pizzas?",
      contextLabel: "Sixth slices in halves",
      canonicalAnswer: "15",
      unit: "slices",
      placeholder: "Number of sixths",
      hints: {
        L0: "Convert 2 1/2 into sixths.",
        L1: "2 wholes = 12 sixths.",
        L2: "1/2 = 3 sixths.",
        L3: "12 + 3 = ___.",
        L4: "In 1 1/2 pizzas, there are 6 + 3 = 9 sixth-slices."
      },
      solutionSummary: "2 1/2 = 2 3/6 = 15/6, so there are 15 sixth-slices.",
      keyTakeaway: "Combine equivalent fractions and mixed-number conversion cleanly.",
      slpDimensions: ["transfer_of_learning", "conceptual_understanding"],
      difficulty: { ...D_P4, reasoningDemand: 3 }
    },
    retention: {
      id: "p4_mi_r1",
      purpose: "retention_check",
      interaction: "fraction_input",
      prompt: "Express 9/2 as a mixed number or improper equivalent \u2014 how many halves are in 4 1/2?",
      contextLabel: "Halves conversion",
      canonicalAnswer: "9/2",
      placeholder: "e.g. 9/2",
      hints: {
        L0: "Multiply 4 wholes by 2 halves each.",
        L1: "8 halves + 1 half.",
        L2: "Keep denominator 2.",
        L3: "___/2.",
        L4: "3 1/2 = 7/2."
      },
      solutionSummary: "4 \xD7 2 + 1 = 9 halves \u2192 9/2.",
      keyTakeaway: "Halves conversion builds instant intuition for mixed numbers.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P4
    },
    misconceptions: [
      { code: "still_improper", title: "Leaves improper fraction next to a whole number", remediation: "Remind that the fractional part must always be smaller than 1." }
    ],
    parentHomeActivity: {
      title: "Orange wedge counting",
      setting: "Fruit bowl",
      steps: "Cut 2 apples into quarters and count aloud: 1/4, 2/4 \u2026 5/4 (1 1/4) \u2026 8/4 (2 wholes)."
    }
  }),
  // 4. P4 Fractions: Fraction of a Set (p. 37)
  buildSyllabusLesson({
    id: "p4_fraction_of_set",
    code: "P4-FR-02",
    title: "Fraction of a Set (Unitary Bar Model)",
    level: "P4",
    pathway: "Core",
    strand: "Fractions & Decimals",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Fractions",
    officialTopicId: "moe25_p4_frac_2",
    officialSyllabusRef: "P4 Fractions 2.1",
    officialPdfPage: 37,
    topic: "Fraction of a Set",
    subtopic: "Finding part of a set using equal units",
    estimatedMinutes: 9,
    prerequisites: ["p2_fraction_parts", "p3_mult_div_6789"],
    summary: "Find a fraction of a collection by dividing the whole into equal groups (1 unit) and multiplying by the numerator.",
    conceptSteps: [
      "The denominator tells how many equal units make the whole set.",
      "Step 1: Find 1 unit = Total \xF7 Denominator.",
      "Step 2: Multiply 1 unit by the numerator to get the requested part (or subtract to find the remainder!)."
    ],
    knowledgeComponents: ["Unitary fraction method", "Total \xF7 D \xD7 N", "Remainder fraction of a set"],
    skills: ["Compute fraction of a whole number", "Use bar models for remaining set"],
    observableCompetency: "Find fractional parts and remaining parts of sets in contextual problems.",
    slpDimensions: ["conceptual_understanding", "representation_skills", "procedural_fluency"],
    difficultyVector: D_P4,
    visual: {
      type: "bar_model",
      caption: "Set total equal units to the denominator and shaded units to the numerator.",
      defaultA: 3,
      defaultB: 5,
      defaultC: 6,
      unit: "marbles"
    },
    workedExample: {
      problem: "Find 3/5 of 40 stickers.",
      steps: [
        { title: "Find 1 unit", expression: "5 units = 40 \u2192 1 unit = 40 \xF7 5 = 8", explanation: "Split 40 into 5 equal parts." },
        { title: "Find 3 units", expression: "3 units = 3 \xD7 8 = 24", explanation: "Take 3 of those equal groups." }
      ],
      finalAnswer: "24 stickers"
    },
    guided: [
      {
        id: "p4_fos_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "What is 2/3 of 24 balloons?",
        contextLabel: "Fraction of a set",
        canonicalAnswer: "16",
        unit: "balloons",
        placeholder: "Balloons",
        hints: {
          L0: "3 equal units make 24 balloons.",
          L1: "Find 1 unit: 24 \xF7 3 = 8.",
          L2: "Now take 2 units.",
          L3: "2 \xD7 8 = ___.",
          L4: "2/3 of 18 = (18 \xF7 3) \xD7 2 = 6 \xD7 2 = 12."
        },
        solutionSummary: "24 \xF7 3 = 8; 8 \xD7 2 = 16 balloons.",
        keyTakeaway: "Divide by bottom (find 1 unit), multiply by top!",
        slpDimensions: ["procedural_fluency", "conceptual_understanding"],
        difficulty: D_P4
      },
      {
        id: "p4_fos_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A box holds 36 cupcakes. 3/4 of them are chocolate and the rest are vanilla. How many cupcakes are VANILLA?",
        contextLabel: "Remaining part of set",
        canonicalAnswer: "9",
        unit: "cupcakes",
        placeholder: "Vanilla cupcakes",
        hints: {
          L0: "If 3/4 are chocolate, what fraction is vanilla?",
          L1: "Vanilla = 1 \u2212 3/4 = 1/4.",
          L2: "Find 1/4 of 36.",
          L3: "36 \xF7 4 = ___.",
          L4: "If 2/5 of 25 are red, the remaining 3/5 are blue: 3 \xD7 5 = 15."
        },
        solutionSummary: "Vanilla = 1/4 of 36 = 36 \xF7 4 = 9 cupcakes.",
        keyTakeaway: "Finding the complementary fraction first saves a whole step.",
        slpDimensions: ["strategy_selection", "problem_interpretation"],
        difficulty: D_P4
      }
    ],
    independent: [
      {
        id: "p4_fos_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Find 5/8 of 64 minutes.",
        contextLabel: "Unit method",
        canonicalAnswer: "40",
        unit: "min",
        placeholder: "Minutes",
        hints: {
          L0: "Find 1/8 of 64 first.",
          L1: "64 \xF7 8 = 8 min.",
          L2: "Multiply by 5.",
          L3: "5 \xD7 8 = ___.",
          L4: "3/8 of 32 = 4 \xD7 3 = 12."
        },
        solutionSummary: "64 \xF7 8 = 8; 8 \xD7 5 = 40 minutes.",
        keyTakeaway: "Write \u201C8 units = 64 \u2192 1 unit = 8\u201D neatly every time.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P4
      }
    ],
    transfer: {
      id: "p4_fos_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "Amir gave away 2/5 of his stamps and had 18 stamps left. How many stamps did he have AT FIRST?",
      contextLabel: "Working backwards from remainder",
      canonicalAnswer: "30",
      unit: "stamps",
      placeholder: "At first",
      hints: {
        L0: "The 18 stamps left represent the remaining fraction, NOT 2/5!",
        L1: "Remaining fraction = 1 \u2212 2/5 = 3/5.",
        L2: "So 3 units = 18 \u2192 1 unit = 18 \xF7 3 = 6.",
        L3: "Total at first = 5 units = 5 \xD7 6 = ___.",
        L4: "If 1/4 spent leaves 15 (3 units), 1 unit = 5, start = 4 \xD7 5 = 20."
      },
      solutionSummary: "3 units = 18 \u2192 1 unit = 6 \u2192 5 units = 30 stamps at first.",
      keyTakeaway: "Match the known number to its exact bar-model units.",
      slpDimensions: ["transfer_of_learning", "representation_skills"],
      difficulty: { ...D_P4, reasoningDemand: 3 }
    },
    retention: {
      id: "p4_fos_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Find 3/7 of 42.",
      contextLabel: "Fraction of set recall",
      canonicalAnswer: "18",
      placeholder: "Answer",
      hints: {
        L0: "Divide 42 by 7 first.",
        L1: "42 \xF7 7 = 6.",
        L2: "Multiply by 3.",
        L3: "6 \xD7 3 = ___.",
        L4: "2/7 of 28 = 4 \xD7 2 = 8."
      },
      solutionSummary: "42 \xF7 7 = 6; 6 \xD7 3 = 18.",
      keyTakeaway: "1 unit first, then scale up.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P4
    },
    misconceptions: [
      { code: "divides_by_numerator", title: "Divides total by numerator instead of denominator", remediation: "Always draw the total bar split into D equal boxes first." }
    ],
    parentHomeActivity: {
      title: "Egg tray fractions",
      setting: "Kitchen",
      steps: "Use a carton of 12 eggs to find 1/3, 2/3, 3/4, and 5/6 of 12 visually."
    }
  }),
  // 5. P4 Decimals: Decimals up to 3 decimal places (p. 38)
  buildSyllabusLesson({
    id: "p4_decimals_3dp",
    code: "P4-DE-01",
    title: "Decimals up to 3 Decimal Places & Rounding",
    level: "P4",
    pathway: "Core",
    strand: "Fractions & Decimals",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Decimals",
    officialTopicId: "moe25_p4_dec_1",
    officialSyllabusRef: "P4 Decimals 1.1\u20131.5",
    officialPdfPage: 38,
    topic: "Decimals up to 3 decimal places",
    subtopic: "Tenths, hundredths, thousandths, fraction conversion, rounding",
    estimatedMinutes: 9,
    prerequisites: ["p3_equiv_fractions"],
    summary: "Read tenths, hundredths, and thousandths, convert between decimals and fractions, and round decimals accurately.",
    conceptSteps: [
      "After the decimal point, places go: tenths (0.1 = 1/10), hundredths (0.01 = 1/100), thousandths (0.001 = 1/1 000).",
      "To compare decimals (e.g. 0.4 vs 0.38), line up dots and pad trailing zeros: 0.40 > 0.38.",
      "To turn a fraction like 3/4 into a decimal, make its denominator 100: 3/4 = 75/100 = 0.75."
    ],
    knowledgeComponents: ["Tenths/hundredths/thousandths", "Decimal \u2194 fraction (factors of 10/100)", "Rounding decimals"],
    skills: ["Compare decimals with trailing zeros", "Convert decimals to simplest fractions", "Round to nearest whole / 1 d.p. / 2 d.p."],
    observableCompetency: "Interpret, compare, round, and convert decimals up to 3 decimal places.",
    slpDimensions: ["conceptual_understanding", "representation_skills", "procedural_fluency"],
    difficultyVector: D_P4,
    visual: {
      type: "percent_grid",
      caption: "A 10\xD710 grid shows 100 hundredths \u2014 each small square is 0.01 (1/100) and each column is 0.1 (1/10).",
      defaultA: 35,
      defaultB: 100,
      labelA: "Hundredths shaded",
      labelB: "Whole grid",
      unit: "hundredths"
    },
    workedExample: {
      problem: "Express 3/5 as a decimal and round 4.386 to 2 decimal places.",
      steps: [
        { title: "Convert fraction denominator to 10", expression: "3/5 = 6/10 = 0.6", explanation: "Multiply top and bottom by 2." },
        { title: "Round 4.386 to 2 d.p.", expression: "Thousandths digit = 6 (\u2265 5)", explanation: "Round hundredths digit 8 up to 9 \u2192 4.39." }
      ],
      finalAnswer: "0.6; 4.39"
    },
    guided: [
      {
        id: "p4_d3_g1",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "Which decimal is GREATEST?",
        contextLabel: "Comparing decimals",
        canonicalAnswer: "b",
        options: [
          { id: "a", label: "0.399", misconceptionCode: "longer_decimal_bigger", misconceptionSummary: "Thought more digits makes a larger decimal.", tutorNote: "Compare tenths first! 0.400 has 4 tenths, 0.399 has only 3 tenths." },
          { id: "b", label: "0.4", isCorrect: true, tutorNote: "0.4 = 0.400, which is greater than 0.399 and 0.095." },
          { id: "c", label: "0.095", misconceptionCode: "ignored_decimal_zero", misconceptionSummary: "Ignored the zero placeholder in the tenths place.", tutorNote: "0.095 has 0 tenths \u2014 it is smaller than one tenth (0.1)." }
        ],
        hints: {
          L0: "Pad all choices to 3 decimal places with zeros.",
          L1: "0.4 becomes 0.400.",
          L2: "Compare 0.399, 0.400, and 0.095.",
          L3: "400 thousandths beats 399 thousandths.",
          L4: "0.5 > 0.49 because 0.50 > 0.49."
        },
        solutionSummary: "0.4 = 0.400 > 0.399 > 0.095.",
        keyTakeaway: "Never confuse \u201Clonger decimal\u201D with \u201Clarger decimal\u201D.",
        slpDimensions: ["conceptual_understanding", "self_monitoring"],
        difficulty: D_P4
      },
      {
        id: "p4_d3_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Round 7.463 to 1 decimal place.",
        contextLabel: "Rounding decimals",
        canonicalAnswer: "7.5",
        placeholder: "e.g. 7.5",
        hints: {
          L0: "1 decimal place is the tenths digit (4).",
          L1: "Look at the hundredths digit right beside it: 6.",
          L2: "6 \u2265 5, so round 4 up to 5.",
          L3: "7.___.",
          L4: "3.271 rounded to 1 d.p. is 3.3."
        },
        solutionSummary: "Hundredths digit is 6 \u2192 7.463 \u2248 7.5.",
        keyTakeaway: "Inspect ONLY the digit directly right of the target place.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P4
      }
    ],
    independent: [
      {
        id: "p4_d3_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Express 7/25 as a decimal.",
        contextLabel: "Fraction \u2192 decimal",
        canonicalAnswer: "0.28",
        placeholder: "e.g. 0.28",
        hints: {
          L0: "Scale the denominator 25 up to 100.",
          L1: "25 \xD7 4 = 100.",
          L2: "Multiply numerator 7 \xD7 4 = 28.",
          L3: "28/100 = 0.___.",
          L4: "3/25 = 12/100 = 0.12."
        },
        solutionSummary: "7/25 = 28/100 = 0.28.",
        keyTakeaway: "Friendly decimal pairs: 2\xD75=10, 4\xD725=100, 20\xD75=100.",
        slpDimensions: ["representation_skills", "procedural_fluency"],
        difficulty: D_P4
      }
    ],
    transfer: {
      id: "p4_d3_t1",
      purpose: "transfer",
      interaction: "fraction_input",
      prompt: "Express 0.35 as a fraction in its SIMPLEST form.",
      contextLabel: "Decimal \u2192 simplest fraction",
      canonicalAnswer: "7/20",
      requireSimplified: true,
      placeholder: "Simplest fraction",
      hints: {
        L0: "Read 0.35 as hundredths.",
        L1: "0.35 = 35/100.",
        L2: "Both 35 and 100 divide evenly by 5.",
        L3: "(35 \xF7 5) / (100 \xF7 5) = ___/___.",
        L4: "0.45 = 45/100 = 9/20."
      },
      solutionSummary: "0.35 = 35/100 = 7/20.",
      keyTakeaway: "Divide numerator and denominator by common factors to simplify.",
      slpDimensions: ["transfer_of_learning", "representation_skills"],
      difficulty: D_P4
    },
    retention: {
      id: "p4_d3_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Write 3 + 4/10 + 9/1000 as a decimal.",
      contextLabel: "Expanded decimal form",
      canonicalAnswer: "3.409",
      placeholder: "e.g. 3.409",
      hints: {
        L0: "Notice hundredths are missing!",
        L1: "Write 0 in the hundredths place.",
        L2: "Ones=3, tenths=4, hundredths=0, thousandths=9.",
        L3: "3.4_9.",
        L4: "2 + 5/10 + 7/1000 = 2.507."
      },
      solutionSummary: "3.409 (with 0 holding hundredths).",
      keyTakeaway: "Always keep zero placeholders between decimal places.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P4
    },
    misconceptions: [
      { code: "longer_decimal_bigger", title: "Assumes 0.399 > 0.4 because it has more digits", remediation: "Always pad decimals with trailing zeros so place values line up vertically." }
    ],
    parentHomeActivity: {
      title: "Stopwatch times ordering",
      setting: "Sports TV",
      steps: "Compare two sprint or swimming times (e.g. 10.4 s vs 10.38 s) and explain why the shorter time wins."
    }
  }),
  // 6. P4 Decimals: Addition and Subtraction (up to 2 d.p.) (p. 38)
  buildSyllabusLesson({
    id: "p4_dec_add_sub",
    code: "P4-DE-02",
    title: "Adding & Subtracting Decimals (up to 2 d.p.)",
    level: "P4",
    pathway: "Core",
    strand: "Fractions & Decimals",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Decimals",
    officialTopicId: "moe25_p4_dec_2",
    officialSyllabusRef: "P4 Decimals 2.1",
    officialPdfPage: 38,
    topic: "Addition and Subtraction",
    subtopic: "Aligning decimal points and adding/subtracting up to 2 d.p.",
    estimatedMinutes: 8,
    prerequisites: ["p4_decimals_3dp", "p3_money_add_sub"],
    summary: "Add and subtract decimals up to 2 decimal places by locking decimal points vertically and padding zeros.",
    conceptSteps: [
      "Stack decimals so the decimal dots sit in ONE straight vertical line.",
      "Write a decimal point and zeros on whole numbers (e.g. 8 \u2192 8.00) or trailing zero on tenths (3.4 \u2192 3.40).",
      "Add or subtract right to left just like whole numbers, then bring the dot straight down."
    ],
    knowledgeComponents: ["Vertical dot alignment", "Zero padding", "Decimal regrouping"],
    skills: ["Add mixed-length decimals", "Subtract decimal from whole number"],
    observableCompetency: "Add and subtract decimals up to 2 decimal places accurately.",
    slpDimensions: ["procedural_fluency", "self_monitoring"],
    difficultyVector: D_P4,
    visual: {
      type: "number_bond",
      caption: "Use part\u2013whole thinking to check decimal subtraction by adding back.",
      defaultA: 4,
      defaultB: 6,
      defaultC: 10,
      unit: "m"
    },
    workedExample: {
      problem: "Find 6 \u2212 2.45.",
      steps: [
        { title: "Pad whole number", expression: "6 = 6.00", explanation: "Line up tenths and hundredths." },
        { title: "Count up cleanly", expression: "2.45 + 0.55 = 3.00; 3.00 + 3.00 = 6.00", explanation: "Total gap = 3.55." }
      ],
      finalAnswer: "3.55"
    },
    guided: [
      {
        id: "p4_das_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Calculate 4.7 + 1.58.",
        contextLabel: "Mixed decimal places",
        canonicalAnswer: "6.28",
        placeholder: "e.g. 6.28",
        hints: {
          L0: "Rewrite 4.7 as 4.70 first.",
          L1: "Line up the decimal points vertically.",
          L2: "Hundredths: 0 + 8 = 8; tenths: 7 + 5 = 12 (carry 1).",
          L3: "Ones: 4 + 1 + 1 = ___.",
          L4: "2.5 + 1.34 = 2.50 + 1.34 = 3.84."
        },
        solutionSummary: "4.70 + 1.58 = 6.28.",
        keyTakeaway: "Always line up dots \u2014 NEVER line up the rightmost digits!",
        slpDimensions: ["procedural_fluency", "self_monitoring"],
        difficulty: D_P4
      },
      {
        id: "p4_das_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Find 9.2 \u2212 3.65.",
        contextLabel: "Subtracting with padding zero",
        canonicalAnswer: "5.55",
        placeholder: "e.g. 5.55",
        hints: {
          L0: "Rewrite 9.2 as 9.20.",
          L1: "Count up from 3.65 to 4.00 (+0.35).",
          L2: "From 4.00 to 9.20 is +5.20.",
          L3: "5.20 + 0.35 = ___.",
          L4: "Check: 5.55 + 3.65 = 9.20."
        },
        solutionSummary: "9.20 \u2212 3.65 = 5.55.",
        keyTakeaway: "If you leave out the padding 0 in 9.20, you risk writing 5 in the wrong place.",
        slpDimensions: ["procedural_fluency", "strategy_selection"],
        difficulty: D_P4
      }
    ],
    independent: [
      {
        id: "p4_das_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "A wooden pole is 5 m long. After cutting off 1.75 m, how long is the remaining piece?",
        contextLabel: "Decimal length subtraction",
        canonicalAnswer: "3.25",
        unit: "m",
        placeholder: "e.g. 3.25",
        hints: {
          L0: "Write 5 m as 5.00 m.",
          L1: "5.00 \u2212 1.00 = 4.00.",
          L2: "4.00 \u2212 0.75.",
          L3: "3.___ m.",
          L4: "5.00 \u2212 1.25 = 3.75 m."
        },
        solutionSummary: "5.00 \u2212 1.75 = 3.25 m.",
        keyTakeaway: "Check back by adding: 3.25 + 1.75 = 5.00.",
        slpDimensions: ["problem_interpretation", "self_monitoring"],
        difficulty: D_P4
      }
    ],
    transfer: {
      id: "p4_das_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "Ravi jumped 1.45 m. Mei jumped 0.28 m farther than Ravi. What was their COMBINED jump distance?",
      contextLabel: "Two-step decimal comparison",
      canonicalAnswer: "3.18",
      unit: "m",
      placeholder: "e.g. 3.18",
      hints: {
        L0: "Find Mei\u2019s jump first.",
        L1: "Mei = 1.45 + 0.28 = 1.73 m.",
        L2: "Add Ravi and Mei together.",
        L3: "1.45 + 1.73 = ___.",
        L4: "Hundredths 8, tenths 11 (carry 1), ones 3 \u2192 3.18."
      },
      solutionSummary: "Mei = 1.73 m. Combined = 1.45 + 1.73 = 3.18 m.",
      keyTakeaway: "Find each person\u2019s value separately before adding.",
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      difficulty: D_P4
    },
    retention: {
      id: "p4_das_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Find 0.75 + 0.25.",
      contextLabel: "Decimal complement to 1",
      canonicalAnswer: "1",
      acceptedEquivalents: ["1.0", "1.00"],
      placeholder: "Sum",
      hints: {
        L0: "Think of 75\xA2 + 25\xA2.",
        L1: "75 + 25 = 100 hundredths.",
        L2: "100 hundredths = 1 whole.",
        L3: "Answer = ___.",
        L4: "0.65 + 0.35 = 1.00."
      },
      solutionSummary: "0.75 + 0.25 = 1.",
      keyTakeaway: "0.25, 0.5, 0.75 correspond to 1/4, 1/2, 3/4.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P4
    },
    misconceptions: [
      { code: "right_aligned_decimals", title: "Lines up rightmost digits instead of decimal points", remediation: "Highlight the vertical dot column on grid paper before computing." }
    ],
    parentHomeActivity: {
      title: "Tape measure decimal sum",
      setting: "Home DIY",
      steps: "Measure two side-by-side table widths in metres (2 d.p.) and add them together."
    }
  }),
  // 7. P4 Decimals: Multiplication and Division (p. 38)
  buildSyllabusLesson({
    id: "p4_dec_mult_div",
    code: "P4-DE-03",
    title: "Multiplying & Dividing Decimals by 1-Digit Whole Numbers",
    level: "P4",
    pathway: "Core",
    strand: "Fractions & Decimals",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Decimals",
    officialTopicId: "moe25_p4_dec_3",
    officialSyllabusRef: "P4 Decimals 3.1\u20133.3",
    officialPdfPage: 38,
    topic: "Multiplication and Division",
    subtopic: "Decimals (up to 2 d.p.) \xD7/\xF7 1-digit, whole\xF7whole as decimal, rounding",
    estimatedMinutes: 9,
    prerequisites: ["p4_dec_add_sub", "p3_mult_div_6789"],
    summary: "Multiply and divide decimals by 1-digit numbers, write whole-number division remainders as decimals, and round answers.",
    conceptSteps: [
      "When multiplying a decimal by a 1-digit whole number, multiply normally and keep the exact same number of decimal places.",
      "When dividing, place the decimal point in the quotient directly above the decimal point inside the dividend.",
      "Need a decimal quotient for 7 \xF7 4? Rewrite 7 as 7.00 and keep dividing: 7.00 \xF7 4 = 1.75."
    ],
    knowledgeComponents: ["Decimal \xD7 1-digit", "Decimal \xF7 1-digit", "Whole \xF7 whole decimal quotient", "Rounding quotient"],
    skills: ["Place decimal point accurately in products/quotients", "Extend whole dividend with .00"],
    observableCompetency: "Multiply/divide decimals by 1-digit whole numbers and round quotients to requested accuracy.",
    slpDimensions: ["procedural_fluency", "conceptual_understanding", "self_monitoring"],
    difficultyVector: D_P4,
    visual: {
      type: "bar_model",
      caption: "Equal sharing works for decimals too \u2014 split 1 whole into 10 tenths or 100 hundredths to share evenly.",
      defaultA: 1,
      defaultB: 4,
      defaultC: 5,
      unit: "m"
    },
    workedExample: {
      problem: "Divide 15 by 4 and express the answer as a decimal.",
      steps: [
        { title: "Add decimal zeros", expression: "15 = 15.00", explanation: "Value does not change." },
        { title: "Divide left to right", expression: "15 \xF7 4 = 3 R 3 \u2192 30 tenths \xF7 4 = 7 R 2 \u2192 20 hundredths \xF7 4 = 5", explanation: "Keep decimal dot aligned." },
        { title: "Check back", expression: "3.75 \xD7 4 = 15.00", explanation: "Exact!" }
      ],
      finalAnswer: "3.75"
    },
    guided: [
      {
        id: "p4_dmd_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Calculate 2.45 \xD7 4.",
        contextLabel: "Decimal \xD7 1-digit",
        canonicalAnswer: "9.8",
        acceptedEquivalents: ["9.80"],
        placeholder: "e.g. 9.80",
        hints: {
          L0: "Multiply 245 \xD7 4 first, then place the decimal point 2 digits from the right.",
          L1: "200\xD74 = 800; 45\xD74 = 180.",
          L2: "245 \xD7 4 = 980.",
          L3: "Shift 2 decimal places: 9.___.",
          L4: "1.25 \xD7 4 = 5.00 = 5."
        },
        solutionSummary: "245 \xD7 4 = 980 \u2192 9.80 (or 9.8).",
        keyTakeaway: "Estimate check: 2.45 \xD7 4 \u2248 2.5 \xD7 4 = 10.",
        slpDimensions: ["procedural_fluency", "self_monitoring"],
        difficulty: D_P4
      },
      {
        id: "p4_dmd_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Express 9 \xF7 4 as an exact decimal.",
        contextLabel: "Whole \xF7 whole as decimal",
        canonicalAnswer: "2.25",
        placeholder: "e.g. 2.25",
        hints: {
          L0: "9 \xF7 4 = 2 remainder 1.",
          L1: "What is 1 \xF7 4 (a quarter) as a decimal?",
          L2: "1.00 \xF7 4 = 0.25.",
          L3: "2 + 0.25 = ___.",
          L4: "5 \xF7 4 = 1 1/4 = 1.25."
        },
        solutionSummary: "9 \xF7 4 = 2 1/4 = 2.25.",
        keyTakeaway: "Common decimal remainders: 1/2=0.5, 1/4=0.25, 3/4=0.75, 1/5=0.2.",
        slpDimensions: ["conceptual_understanding", "representation_skills"],
        difficulty: D_P4
      }
    ],
    independent: [
      {
        id: "p4_dmd_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "A ribbon 8.46 m long is cut into 6 equal pieces. How long is each piece?",
        contextLabel: "Decimal division",
        canonicalAnswer: "1.41",
        unit: "m",
        placeholder: "e.g. 1.41",
        hints: {
          L0: "Divide 8.46 by 6.",
          L1: "8 \xF7 6 = 1 R 2 \u2192 bring down 4 to make 24 tenths.",
          L2: "24 \xF7 6 = 4 tenths.",
          L3: "6 hundredths \xF7 6 = ___ hundredth.",
          L4: "6.39 \xF7 3 = 2.13."
        },
        solutionSummary: "8.46 \xF7 6 = 1.41 m each.",
        keyTakeaway: "Line the decimal point in the answer right above the dividend\u2019s point.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P4
      }
    ],
    transfer: {
      id: "p4_dmd_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "Divide 10 by 3 and round your answer to 1 decimal place.",
      contextLabel: "Rounding repeating decimal",
      canonicalAnswer: "3.3",
      placeholder: "e.g. 3.3",
      hints: {
        L0: "Carry the division to 2 decimal places so you can round accurately.",
        L1: "10.00 \xF7 3 = 3.33\u2026",
        L2: "Inspect the hundredths digit (3).",
        L3: "Since 3 < 5, round down to 3.___.",
        L4: "20 \xF7 3 = 6.66\u2026 \u2248 6.7 (1 d.p.)."
      },
      solutionSummary: "10 \xF7 3 = 3.33\u2026 \u2248 3.3 (to 1 decimal place).",
      keyTakeaway: "Always compute one extra decimal place before rounding.",
      slpDimensions: ["transfer_of_learning", "self_monitoring"],
      difficulty: D_P4
    },
    retention: {
      id: "p4_dmd_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Find 1.5 \xD7 6.",
      contextLabel: "Decimal multiplication recall",
      canonicalAnswer: "9",
      acceptedEquivalents: ["9.0"],
      placeholder: "Product",
      hints: {
        L0: "Split 1.5 into 1 + 0.5.",
        L1: "1 \xD7 6 = 6.",
        L2: "0.5 \xD7 6 = half of 6 = 3.",
        L3: "6 + 3 = ___.",
        L4: "1.5 \xD7 4 = 4 + 2 = 6."
      },
      solutionSummary: "1.5 \xD7 6 = 6 + 3 = 9.",
      keyTakeaway: "Multiplying by 0.5 is the exact same as halving.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P4
    },
    misconceptions: [
      { code: "stops_before_decimal", title: "Writes remainder as decimal digits (9 \xF7 4 = 2.1)", remediation: "Show that remainder 1 shared by 4 equals 0.25, NOT 0.1." }
    ],
    parentHomeActivity: {
      title: "Splitting a caf\xE9 bill",
      setting: "Weekend snack",
      steps: "Divide a $10.00 or $15.00 snack cost equally among 4 people to see exact quarters ($2.50, $3.75)."
    }
  }),
  // 8. P4 Area and Volume: Area and Perimeter (missing dimension & composite) (p. 39)
  buildSyllabusLesson({
    id: "p4_area_perim_composite",
    code: "P4-AV-01",
    title: "Missing Side Lengths & Composite Rectangles",
    level: "P4",
    pathway: "Core",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Area and Volume",
    officialTopicId: "moe25_p4_av_1",
    officialSyllabusRef: "P4 Area and Perimeter 1.1\u20131.3",
    officialPdfPage: 39,
    topic: "Area and Perimeter",
    subtopic: "Finding missing side from area/perimeter; composite squares & rectangles",
    estimatedMinutes: 10,
    prerequisites: ["p3_area_perimeter"],
    summary: "Work backwards from area or perimeter to find unknown dimensions, and break L-shapes into simple rectangles.",
    conceptSteps: [
      "If Area and Length are known: Breadth = Area \xF7 Length. For a square given Perimeter: Side = Perimeter \xF7 4.",
      "For a rectangle given Perimeter and Length: Half-Perimeter (L + B) = Perimeter \xF7 2, then B = Half-Perimeter \u2212 L.",
      "For composite L-shapes, split into 2 non-overlapping rectangles (or subtract a cut-out corner) to find total area."
    ],
    knowledgeComponents: ["Missing dimension from area", "Half-perimeter rule", "Decomposing composite shapes"],
    skills: ["Find side of square from perimeter/area", "Split composite figures cleanly"],
    observableCompetency: "Determine unknown dimensions and compute area and perimeter of composite figures made of rectangles and squares.",
    slpDimensions: ["conceptual_understanding", "strategy_selection", "multi_step_problem_solving"],
    difficultyVector: D_P4,
    visual: {
      type: "area_grid",
      caption: "Use area = L \xD7 B and perimeter = 2 \xD7 (L + B) to check reverse problems.",
      defaultA: 8,
      defaultB: 5,
      unit: "cm"
    },
    workedExample: {
      problem: "A rectangle has a perimeter of 30 cm and a length of 9 cm. Find its breadth and area.",
      steps: [
        { title: "Find half-perimeter (L + B)", expression: "30 \xF7 2 = 15 cm", explanation: "One length + one breadth = half the border." },
        { title: "Find breadth", expression: "15 \u2212 9 = 6 cm", explanation: "Breadth is 6 cm." },
        { title: "Find area", expression: "9 \xD7 6 = 54 cm\xB2", explanation: "Multiply length \xD7 breadth." }
      ],
      finalAnswer: "Breadth = 6 cm, Area = 54 cm\xB2"
    },
    guided: [
      {
        id: "p4_apc_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A rectangular card has an area of 72 cm\xB2 and a length of 9 cm. What is its breadth?",
        contextLabel: "Missing side from area",
        canonicalAnswer: "8",
        unit: "cm",
        placeholder: "Breadth in cm",
        hints: {
          L0: "Remember Area = Length \xD7 Breadth.",
          L1: "Reverse multiplication with division.",
          L2: "Breadth = 72 \xF7 9.",
          L3: "9 \xD7 ___ = 72.",
          L4: "Area 40 cm\xB2 with length 8 cm gives breadth 40 \xF7 8 = 5 cm."
        },
        solutionSummary: "72 \xF7 9 = 8 cm.",
        keyTakeaway: "Area \xF7 known side = missing side.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P4
      },
      {
        id: "p4_apc_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A square tile has a perimeter of 36 cm. What is the AREA of the square tile?",
        contextLabel: "Square perimeter \u2192 area",
        canonicalAnswer: "81",
        unit: "cm\xB2",
        placeholder: "Area in cm\xB2",
        hints: {
          L0: "Find ONE side of the square first.",
          L1: "A square has 4 equal sides: 36 \xF7 4 = 9 cm.",
          L2: "Now find Area = Side \xD7 Side.",
          L3: "9 \xD7 9 = ___ cm\xB2.",
          L4: "Perimeter 20 cm \u2192 side 5 cm \u2192 area 25 cm\xB2."
        },
        solutionSummary: "Side = 36 \xF7 4 = 9 cm. Area = 9 \xD7 9 = 81 cm\xB2.",
        keyTakeaway: "Never jump from perimeter directly to area without finding the side first.",
        slpDimensions: ["multi_step_problem_solving", "conceptual_understanding"],
        difficulty: D_P4
      }
    ],
    independent: [
      {
        id: "p4_apc_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "A rectangle has a perimeter of 34 cm and a breadth of 7 cm. What is its length?",
        contextLabel: "Missing side from perimeter",
        canonicalAnswer: "10",
        unit: "cm",
        placeholder: "Length in cm",
        hints: {
          L0: "Remember Perimeter includes TWO breadths and TWO lengths.",
          L1: "Half-perimeter (L + B) = 34 \xF7 2 = 17 cm.",
          L2: "Subtract the breadth (7 cm) from 17 cm.",
          L3: "17 \u2212 7 = ___ cm.",
          L4: "Check: 2 \xD7 (10 + 7) = 34 cm!"
        },
        solutionSummary: "L + B = 17 cm \u2192 L = 17 \u2212 7 = 10 cm.",
        keyTakeaway: "Halving the perimeter first prevents forgetting the second breadth!",
        slpDimensions: ["procedural_fluency", "self_monitoring"],
        difficulty: D_P4
      }
    ],
    transfer: {
      id: "p4_apc_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A large rectangle (10 m \xD7 6 m) has a rectangular flowerbed (4 m \xD7 3 m) cut out from one corner. What is the remaining shaded area?",
      contextLabel: "Composite cut-out area",
      canonicalAnswer: "48",
      unit: "m\xB2",
      placeholder: "Area in m\xB2",
      hints: {
        L0: "Use subtraction: Big Rectangle \u2212 Cut-out Corner.",
        L1: "Big area = 10 \xD7 6 = 60 m\xB2.",
        L2: "Cut-out area = 4 \xD7 3 = 12 m\xB2.",
        L3: "60 \u2212 12 = ___ m\xB2.",
        L4: "Subtracting a cut-out corner often beats splitting into multiple pieces."
      },
      solutionSummary: "60 \u2212 12 = 48 m\xB2.",
      keyTakeaway: "For L-shapes, compare both strategies: \u201Cadd two parts\u201D vs \u201Cbig minus hole\u201D.",
      slpDimensions: ["transfer_of_learning", "strategy_selection"],
      difficulty: D_P4
    },
    retention: {
      id: "p4_apc_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "A square has an area of 49 cm\xB2. What is the length of one side?",
      contextLabel: "Square side from area",
      canonicalAnswer: "7",
      unit: "cm",
      placeholder: "Side in cm",
      hints: {
        L0: "Which number multiplied by itself gives 49?",
        L1: "Think of equal factors: n \xD7 n = 49.",
        L2: "Check 6\xD76=36, 7\xD77=49.",
        L3: "Side = ___ cm.",
        L4: "Area 36 cm\xB2 \u2192 side 6 cm."
      },
      solutionSummary: "7 \xD7 7 = 49, so each side is 7 cm.",
      keyTakeaway: "Do NOT divide area by 4! Divide perimeter by 4.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P4
    },
    misconceptions: [
      { code: "div_area_by_4", title: "Divides square area by 4 instead of finding n \xD7 n", remediation: "Test answer back: (side \xD7 side) must equal the given area." }
    ],
    parentHomeActivity: {
      title: "Floor tile room plan",
      setting: "Bedroom",
      steps: "Sketch an L-shaped room corner on grid paper and compute its area using both splitting and big-minus-corner."
    }
  }),
  // 9. P4 Geometry: Rectangle and Square properties (p. 39)
  buildSyllabusLesson({
    id: "p4_rect_square_props",
    code: "P4-GE-02",
    title: "Properties of Rectangles & Squares (excl. diagonals)",
    level: "P4",
    pathway: "Core",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Geometry",
    officialTopicId: "moe25_p4_geo_2",
    officialSyllabusRef: "P4 Rectangle and Square 2.1\u20132.2",
    officialPdfPage: 39,
    topic: "Rectangle and Square",
    subtopic: "Side, parallel, and right-angle properties to find unknown lengths & angles",
    estimatedMinutes: 8,
    prerequisites: ["p3_perp_parallel", "p4_angles_turns"],
    summary: "Apply equal opposite/all sides and 90\xB0 corners of rectangles and squares to solve missing lengths and split angles.",
    conceptSteps: [
      "A rectangle has 2 pairs of equal parallel opposite sides and 4 right angles (90\xB0 each).",
      "A square is a special rectangle where ALL 4 sides are equal, opposite sides are parallel, and all 4 angles are 90\xB0.",
      "If a line splits a corner of a rectangle into two angles, those two angles always sum to 90\xB0."
    ],
    knowledgeComponents: ["Rectangle side/angle properties", "Square as special rectangle", "Complementary 90\xB0 corner angles"],
    skills: ["Find missing side lengths in figures", "Find missing angle inside a 90\xB0 corner"],
    observableCompetency: "Use side and right-angle properties (excluding diagonals) to find missing lengths and angles.",
    slpDimensions: ["conceptual_understanding", "logical_reasoning", "representation_skills"],
    difficultyVector: D_P4,
    visual: {
      type: "angle_dial",
      caption: "Every corner of a rectangle or square is exactly 90\xB0 \u2014 parts of that corner sum to 90\xB0.",
      defaultA: 90,
      defaultB: 1,
      unit: "\xB0"
    },
    workedExample: {
      problem: "In rectangle PQRS, a line inside corner P splits the 90\xB0 corner into \u2220a and 38\xB0. Find \u2220a.",
      steps: [
        { title: "Recall corner property", expression: "\u2220a + 38\xB0 = 90\xB0", explanation: "Every rectangle corner is a right angle." },
        { title: "Subtract known part", expression: "\u2220a = 90\xB0 \u2212 38\xB0 = 52\xB0", explanation: "Check: 52\xB0 + 38\xB0 = 90\xB0." }
      ],
      finalAnswer: "52\xB0"
    },
    guided: [
      {
        id: "p4_rs_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A corner of a square is split into two angles. One angle measures 27\xB0. What is the other angle?",
        contextLabel: "Corner angle sum",
        canonicalAnswer: "63",
        unit: "\xB0",
        placeholder: "Degrees",
        hints: {
          L0: "Every corner of a square equals 90\xB0.",
          L1: "The two parts add up to 90\xB0.",
          L2: "Subtract 27\xB0 from 90\xB0.",
          L3: "90 \u2212 27 = ___\xB0.",
          L4: "If one part is 35\xB0, the other is 90 \u2212 35 = 55\xB0."
        },
        solutionSummary: "90\xB0 \u2212 27\xB0 = 63\xB0.",
        keyTakeaway: "Inside any square or rectangle corner, parts always add to 90\xB0.",
        slpDimensions: ["logical_reasoning", "procedural_fluency"],
        difficulty: D_P4
      },
      {
        id: "p4_rs_g2",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "Which statement is TRUE about every square?",
        contextLabel: "Classifying squares & rectangles",
        canonicalAnswer: "a",
        options: [
          { id: "a", label: "Every square is also a rectangle", isCorrect: true, tutorNote: "A square has opposite sides equal/parallel and 4 right angles \u2014 meeting every rule of a rectangle!" },
          { id: "b", label: "Every rectangle is also a square", misconceptionCode: "reversed_inclusion", misconceptionSummary: "Forgot rectangles need not have all 4 sides equal.", tutorNote: "A 4 cm \xD7 8 cm rectangle does NOT have 4 equal sides." },
          { id: "c", label: "A square has no parallel sides", misconceptionCode: "parallel_missed", misconceptionSummary: "Missed that opposite sides of a square are parallel.", tutorNote: "A square has 2 pairs of parallel sides." }
        ],
        hints: {
          L0: "Check the rule for a rectangle: 4 right angles and opposite sides equal.",
          L1: "Does a square obey every rectangle rule?",
          L2: "Now check the reverse: does every rectangle have 4 equal sides?",
          L3: "Choose statement (a).",
          L4: "Just as every poodle is a dog, every square is a rectangle."
        },
        solutionSummary: "Every square satisfies all properties of a rectangle, so every square is a rectangle.",
        keyTakeaway: "A square is a special rectangle with 4 equal sides.",
        slpDimensions: ["conceptual_understanding", "logical_reasoning"],
        difficulty: D_P4
      }
    ],
    independent: [
      {
        id: "p4_rs_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Two identical squares (each side 6 cm) are joined side by side without overlap to form a rectangle. What is the PERIMETER of the new rectangle?",
        contextLabel: "Joined squares perimeter",
        canonicalAnswer: "36",
        unit: "cm",
        placeholder: "Perimeter in cm",
        hints: {
          L0: "Draw the new rectangle and label its outer length and breadth.",
          L1: "Length = 6 + 6 = 12 cm; Breadth = 6 cm.",
          L2: "Do NOT count the touching line inside!",
          L3: "2 \xD7 (12 + 6) = ___ cm.",
          L4: "Or count 6 outer edges of 6 cm each: 6 \xD7 6 = 36 cm."
        },
        solutionSummary: "Outer dimensions: 12 cm \xD7 6 cm. Perimeter = 2 \xD7 (12 + 6) = 36 cm.",
        keyTakeaway: "Never include shared interior edges in perimeter!",
        slpDimensions: ["representation_skills", "self_monitoring"],
        difficulty: D_P4
      }
    ],
    transfer: {
      id: "p4_rs_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A corner of a rectangle is folded so 3 equal angles meet right at the corner vertex. What is the size of EACH angle?",
      contextLabel: "Equal angles in 90\xB0 corner",
      canonicalAnswer: "30",
      unit: "\xB0",
      placeholder: "Degrees each",
      hints: {
        L0: "The total rectangle corner is 90\xB0.",
        L1: "3 equal angles share 90\xB0.",
        L2: "Divide 90 by 3.",
        L3: "90 \xF7 3 = ___\xB0.",
        L4: "2 equal angles in a square corner are 45\xB0 each."
      },
      solutionSummary: "90\xB0 \xF7 3 = 30\xB0 each.",
      keyTakeaway: "Look for equal angle markings and divide the 90\xB0 corner equally.",
      slpDimensions: ["transfer_of_learning", "logical_reasoning"],
      difficulty: D_P4
    },
    retention: {
      id: "p4_rs_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "What is the sum of all 4 interior angles of a rectangle?",
      contextLabel: "Angle sum recall",
      canonicalAnswer: "360",
      unit: "\xB0",
      placeholder: "Total degrees",
      hints: {
        L0: "Each corner is 90\xB0.",
        L1: "There are 4 corners.",
        L2: "4 \xD7 90\xB0.",
        L3: "___\xB0.",
        L4: "Two right angles make 180\xB0; four make 360\xB0."
      },
      solutionSummary: "4 \xD7 90\xB0 = 360\xB0.",
      keyTakeaway: "All rectangles and squares have 4 right angles summing to 360\xB0.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P4
    },
    misconceptions: [
      { code: "reversed_inclusion", title: "Thinks every rectangle is a square", remediation: "Show a long domino and check whether all 4 edges have equal length." }
    ],
    parentHomeActivity: {
      title: "Origami square check",
      setting: "Craft table",
      steps: "Fold a rectangular A4 sheet corner-to-edge to verify how a square keeps 4 equal sides and 4 right angles."
    }
  }),
  // 10. P4 Geometry: Line Symmetry (p. 39)
  buildSyllabusLesson({
    id: "p4_line_symmetry",
    code: "P4-GE-03",
    title: "Line Symmetry & Completing Symmetric Figures",
    level: "P4",
    pathway: "Core",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Geometry",
    officialTopicId: "moe25_p4_geo_3",
    officialSyllabusRef: "P4 Line Symmetry 3.1\u20133.3",
    officialPdfPage: 39,
    topic: "Line Symmetry",
    subtopic: "Identifying symmetric figures, testing lines of symmetry, grid reflection",
    estimatedMinutes: 8,
    prerequisites: ["p1_2d_shapes", "p4_rect_square_props"],
    summary: "Test whether a fold line maps one half of a shape exactly onto the other and mirror points across a square grid.",
    conceptSteps: [
      "A line of symmetry divides a figure into two halves that match point-for-point when folded along that line.",
      "Warning: Having equal areas does NOT guarantee symmetry (a diagonal of a non-square rectangle cuts equal triangles, NOT mirror images!).",
      "On a square grid, every reflected corner must sit the exact same perpendicular distance on the opposite side of the line."
    ],
    knowledgeComponents: ["Exact fold match criterion", "Lines of symmetry count", "Perpendicular grid reflection"],
    skills: ["Count lines of symmetry", "Identify false fold lines", "Mirror grid coordinates"],
    observableCompetency: "Identify symmetric figures and valid lines of symmetry, and complete symmetric figures on a grid.",
    slpDimensions: ["representation_skills", "logical_reasoning", "conceptual_understanding"],
    difficultyVector: D_P4,
    visual: {
      type: "area_grid",
      caption: "Draw an imaginary fold line straight down the middle \u2014 each side matches square for square.",
      defaultA: 6,
      defaultB: 4,
      unit: "squares"
    },
    workedExample: {
      problem: "How many lines of symmetry does a non-square rectangle have?",
      steps: [
        { title: "Check vertical & horizontal midlines", expression: "2 valid lines", explanation: "Folding top-to-bottom or left-to-right matches perfectly." },
        { title: "Check diagonals", expression: "Do NOT fold cleanly", explanation: "Corners miss each other when folded diagonally on a rectangle." }
      ],
      finalAnswer: "2 lines of symmetry"
    },
    guided: [
      {
        id: "p4_sym_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "How many lines of symmetry does a SQUARE have?",
        contextLabel: "Counting lines of symmetry",
        canonicalAnswer: "4",
        unit: "lines",
        placeholder: "Number of lines",
        hints: {
          L0: "Try folding a square vertically, horizontally, AND corner-to-corner.",
          L1: "Vertical + horizontal = 2 lines.",
          L2: "Both diagonals work on a square because all 4 sides are equal!",
          L3: "2 + 2 = ___ lines.",
          L4: "A non-square rectangle has 2; a square has 4."
        },
        solutionSummary: "A square has 4 lines of symmetry (1 vertical, 1 horizontal, 2 diagonals).",
        keyTakeaway: "Diagonals are lines of symmetry on a square, NOT on a non-square rectangle.",
        slpDimensions: ["conceptual_understanding", "representation_skills"],
        difficulty: D_P4
      },
      {
        id: "p4_sym_g2",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "Which capital letter has NO line of symmetry?",
        contextLabel: "Symmetric letters",
        canonicalAnswer: "c",
        options: [
          { id: "a", label: "A", misconceptionCode: "missed_vertical_line", misconceptionSummary: "Missed the vertical line down the centre of A.", tutorNote: "A has 1 vertical line of symmetry." },
          { id: "b", label: "H", misconceptionCode: "missed_two_lines", misconceptionSummary: "Missed H\u2019s vertical and horizontal lines.", tutorNote: "H actually has 2 lines of symmetry!" },
          { id: "c", label: "N", isCorrect: true, tutorNote: "Folding N vertically, horizontally, or diagonally never matches \u2014 0 lines of symmetry!" }
        ],
        hints: {
          L0: "Try folding each letter in half vertically or horizontally.",
          L1: "A matches left-to-right; H matches both ways.",
          L2: "Look at N\u2019s diagonal stroke when flipped left-to-right.",
          L3: "Choose N.",
          L4: "Letters like S, Z, and N have rotational beauty but 0 lines of symmetry."
        },
        solutionSummary: "N has 0 lines of symmetry.",
        keyTakeaway: "Check if flipping actually lands stroke on top of stroke.",
        slpDimensions: ["logical_reasoning"],
        difficulty: D_P4
      }
    ],
    independent: [
      {
        id: "p4_sym_i1",
        purpose: "independent_check",
        interaction: "single_choice",
        prompt: "Does the diagonal line across a non-square rectangle (4 cm \xD7 8 cm) act as a line of symmetry?",
        contextLabel: "Equal area vs symmetry",
        canonicalAnswer: "b",
        options: [
          { id: "a", label: "Yes, because it splits the rectangle into 2 identical triangles", misconceptionCode: "equal_area_as_symmetry", misconceptionSummary: "Confused congruent halves (rotation) with fold reflection.", tutorNote: "Try folding real rectangular paper diagonally \u2014 the corners stick out!" },
          { id: "b", label: "No, because the corners do not overlap when folded along the diagonal", isCorrect: true, tutorNote: "Identical shape is not enough \u2014 reflection flips direction." }
        ],
        hints: {
          L0: "Picture folding an A4 sheet of paper from top-left to bottom-right.",
          L1: "Do the other two corners meet exactly?",
          L2: "They poke out sideways!",
          L3: "Choose No.",
          L4: "Only a square\u2019s diagonal folds corner onto corner."
        },
        solutionSummary: "No \u2014 a non-square rectangle diagonal does NOT produce a mirror fold.",
        keyTakeaway: "Equal halves \u2260 line of symmetry. Always test the fold!",
        slpDimensions: ["conceptual_understanding", "self_monitoring"],
        difficulty: D_P4
      }
    ],
    transfer: {
      id: "p4_sym_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "On a square grid, a vertical line of symmetry is at x = 5. A shaded square sits at x = 2. What column x must its mirror square sit on?",
      contextLabel: "Grid reflection distance",
      canonicalAnswer: "8",
      placeholder: "Column x",
      hints: {
        L0: "Find how far x = 2 is to the left of the mirror line x = 5.",
        L1: "Distance = 5 \u2212 2 = 3 units left.",
        L2: "Step the exact same distance (3 units) to the right of x = 5.",
        L3: "5 + 3 = ___.",
        L4: "Across mirror x = 4, a point at x = 3 reflects to x = 5."
      },
      solutionSummary: "3 units left reflects to 3 units right: 5 + 3 = 8.",
      keyTakeaway: "Mirror image points always lie equal distance on opposite sides.",
      slpDimensions: ["transfer_of_learning", "representation_skills"],
      difficulty: D_P4
    },
    retention: {
      id: "p4_sym_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "How many lines of symmetry does a non-square rectangle have?",
      contextLabel: "Symmetry recall",
      canonicalAnswer: "2",
      unit: "lines",
      placeholder: "Lines",
      hints: {
        L0: "Vertical and horizontal midlines work.",
        L1: "Remember diagonals do NOT work.",
        L2: "Count = ___.",
        L3: "2 lines.",
        L4: "Square = 4; rectangle = 2."
      },
      solutionSummary: "A non-square rectangle has 2 lines of symmetry.",
      keyTakeaway: "Do not count diagonals for rectangles.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P4
    },
    misconceptions: [
      { code: "equal_area_as_symmetry", title: "Assumes any line cutting equal area is a symmetry line", remediation: "Fold an A4 paper diagonally right in front of the learner to disprove instantly." }
    ],
    parentHomeActivity: {
      title: "Paper snowflake fold",
      setting: "Craft corner",
      steps: "Fold paper once, cut a shape, open it up, and count how many lines of symmetry appear on the unfolded figure."
    }
  }),
  // 11. P4 Geometry: Nets of 3D Solids (p. 39)
  buildSyllabusLesson({
    id: "p4_nets_3d",
    code: "P4-GE-04",
    title: "Nets & 2D Representations of 3D Solids",
    level: "P4",
    pathway: "Core",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Geometry",
    officialTopicId: "moe25_p4_geo_4",
    officialSyllabusRef: "P4 Nets 4.1\u20134.4",
    officialPdfPage: 39,
    topic: "Nets",
    subtopic: "Nets and 2D drawings of cube, cuboid, prism, and pyramid",
    estimatedMinutes: 8,
    prerequisites: ["p2_3d_shapes", "p4_line_symmetry"],
    summary: "Unfold 3D solids mentally into flat nets and match face counts and shapes to cubes, cuboids, prisms, and pyramids.",
    conceptSteps: [
      "A net is a flat 2D pattern of connected faces that folds cleanly with no overlap to form a 3D solid.",
      "A cube net ALWAYS has exactly 6 identical squares. A cuboid net has 6 faces (matching opposite pairs).",
      "A square-based pyramid net has 1 square base + 4 triangles; a triangular prism net has 2 triangular bases + 3 rectangles."
    ],
    knowledgeComponents: ["Cube/cuboid face count (6)", "Pyramid vs prism nets", "Opposite-face folding test"],
    skills: ["Match net face inventory to 3D solid", "Reject overlapping invalid cube nets"],
    observableCompetency: "Identify 2D nets of cubes, cuboids, prisms, and pyramids and name the solid formed by a net.",
    slpDimensions: ["representation_skills", "logical_reasoning", "conceptual_understanding"],
    difficultyVector: D_P4,
    visual: {
      type: "area_grid",
      caption: "Imagine each square tile as one face of a net \u2014 6 connected squares can fold into a closed cube.",
      defaultA: 4,
      defaultB: 3,
      unit: "squares"
    },
    workedExample: {
      problem: "A net consists of 2 identical triangles and 3 rectangles. Which solid does it form?",
      steps: [
        { title: "Spot triangular bases", expression: "2 identical triangles", explanation: "Prisms have 2 matching parallel bases." },
        { title: "Check side faces", expression: "3 rectangles connect edges", explanation: "Each side of the triangle gets 1 rectangle." }
      ],
      finalAnswer: "Triangular prism"
    },
    guided: [
      {
        id: "p4_net_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "How many triangular faces are in the net of a square-based pyramid?",
        contextLabel: "Pyramid face count",
        canonicalAnswer: "4",
        unit: "triangles",
        placeholder: "Triangles",
        hints: {
          L0: "Look at the base shape: a square has 4 edges.",
          L1: "One triangle folds up from each edge of the square.",
          L2: "All 4 triangles meet at the top apex.",
          L3: "Total triangles = ___.",
          L4: "A triangular pyramid has 3 side triangles + 1 triangular base = 4 triangles total."
        },
        solutionSummary: "A square-based pyramid net has 1 square base and 4 triangular faces.",
        keyTakeaway: "Base edges determine how many side faces a pyramid or prism has.",
        slpDimensions: ["representation_skills", "conceptual_understanding"],
        difficulty: D_P4
      },
      {
        id: "p4_net_g2",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "How many faces are in a valid net of a closed CUBOID?",
        contextLabel: "Cuboid net faces",
        canonicalAnswer: "c",
        options: [
          { id: "a", label: "4 faces", misconceptionCode: "missed_top_bottom", misconceptionSummary: "Counted only the 4 side walls, missing top and bottom.", tutorNote: "A closed box needs a lid AND a base too!" },
          { id: "b", label: "5 faces", misconceptionCode: "open_box", misconceptionSummary: "Built an open box missing the lid.", tutorNote: "The question asks for a closed cuboid." },
          { id: "c", label: "6 faces", isCorrect: true, tutorNote: "3 matching opposite pairs: top/bottom, front/back, left/right." }
        ],
        hints: {
          L0: "Count every surface of a cereal box.",
          L1: "Top, bottom, front, back, left, right.",
          L2: "2 + 2 + 2.",
          L3: "___ faces.",
          L4: "Every cube and closed cuboid has 6 faces."
        },
        solutionSummary: "A closed cuboid net has 6 rectangular/square faces.",
        keyTakeaway: "Count faces first to eliminate impossible nets instantly.",
        slpDimensions: ["self_monitoring", "representation_skills"],
        difficulty: D_P4
      }
    ],
    independent: [
      {
        id: "p4_net_i1",
        purpose: "independent_check",
        interaction: "single_choice",
        prompt: "A net has 1 triangle base and 3 matching triangles joined to its edges. What solid does it fold into?",
        contextLabel: "Identifying solid from net",
        canonicalAnswer: "a",
        options: [
          { id: "a", label: "Triangular pyramid", isCorrect: true, tutorNote: "1 base + 3 triangles meeting at a point = triangular pyramid." },
          { id: "b", label: "Triangular prism", misconceptionCode: "prism_vs_pyramid", misconceptionSummary: "Confused prism (rectangles connecting 2 bases) with pyramid.", tutorNote: "A triangular prism has 3 RECTANGLES connecting 2 triangles." },
          { id: "c", label: "Cube", misconceptionCode: "wrong_face_shape", misconceptionSummary: "Ignored that the faces are triangles, not squares.", tutorNote: "A cube needs 6 squares." }
        ],
        hints: {
          L0: "Check whether there are rectangular side faces.",
          L1: "All 4 faces are triangles \u2014 they fold to a single point!",
          L2: "Solids narrowing to one apex are pyramids.",
          L3: "Triangular ___.",
          L4: "Pyramids have triangles meeting at an apex; prisms have rectangular walls."
        },
        solutionSummary: "1 triangular base + 3 side triangles forms a triangular pyramid.",
        keyTakeaway: "Prism = 2 parallel bases + rectangles; Pyramid = 1 base + triangles.",
        slpDimensions: ["conceptual_understanding", "logical_reasoning"],
        difficulty: D_P4
      }
    ],
    transfer: {
      id: "p4_net_t1",
      purpose: "transfer",
      interaction: "single_choice",
      prompt: "In a classic \u201Ccross\u201D cube net (4 squares down a column, 1 on the left and 1 on the right of square #2), which square ends up opposite square #1?",
      contextLabel: "Opposite faces in net",
      canonicalAnswer: "b",
      options: [
        { id: "a", label: "Square #2", misconceptionCode: "adjacent_not_opposite", misconceptionSummary: "Picked the touching square instead of opposite.", tutorNote: "Two squares sharing an edge fold onto ADJACENT faces (90\xB0 apart)." },
        { id: "b", label: "Square #3", isCorrect: true, tutorNote: "In a row of 4 squares, skip 1 square to find the opposite face: #1 \u2194 #3 and #2 \u2194 #4!" },
        { id: "c", label: "Square #4", misconceptionCode: "wrap_error", misconceptionSummary: "Picked the square that touches #1 when wrapped around.", tutorNote: "#4 wraps around to touch #1\u2019s top edge!" }
      ],
      hints: {
        L0: "Keep square #2 flat as the bottom base.",
        L1: "Fold #1 up as the back wall and #3 up as the front wall.",
        L2: "Which wall directly faces #1?",
        L3: "Skip one square along the straight strip of 4.",
        L4: "Along any straight line of 4 squares, #1 is opposite #3 and #2 is opposite #4."
      },
      solutionSummary: "Skip 1 square in the strip of 4: #1 is opposite #3.",
      keyTakeaway: "In a straight row of faces, skip-one gives the exact opposite face.",
      slpDimensions: ["transfer_of_learning", "representation_skills"],
      difficulty: { ...D_P4, reasoningDemand: 3 }
    },
    retention: {
      id: "p4_net_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "How many rectangular faces are in the net of a triangular prism?",
      contextLabel: "Prism face recall",
      canonicalAnswer: "3",
      unit: "rectangles",
      placeholder: "Rectangles",
      hints: {
        L0: "Think of a Toblerone box.",
        L1: "Each of the 3 edges of the triangle base holds 1 rectangular side.",
        L2: "Count = ___.",
        L3: "3 rectangles + 2 triangles = 5 faces total.",
        L4: "A rectangular prism (cuboid) has 4 side rectangles + 2 bases = 6."
      },
      solutionSummary: "A triangular prism has 3 rectangular faces (plus 2 triangular bases).",
      keyTakeaway: "Match prism side faces to the number of sides on its base.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P4
    },
    misconceptions: [
      { code: "prism_vs_pyramid", title: "Confuses prism and pyramid nets", remediation: "Always ask: \u201CAre the side walls rectangles (prism) or triangles (pyramid)?\u201D" }
    ],
    parentHomeActivity: {
      title: "Unfold a tissue box",
      setting: "Recycling bin",
      steps: "Carefully unfold an empty cuboid carton along its glue seam, trace the net flat, and match opposite pairs."
    }
  }),
  // 12. P4 Statistics: Tables, Line Graphs and Pie Charts (p. 40)
  buildSyllabusLesson({
    id: "p4_tables_lines_pies",
    code: "P4-ST-01",
    title: "Tables, Line Graphs & Pie Charts",
    level: "P4",
    pathway: "Core",
    strand: "Data Analysis",
    moeStrand: "Statistics",
    moeSubStrand: "Data Representation and Interpretation",
    officialTopicId: "moe25_p4_stat_1",
    officialSyllabusRef: "P4 Tables, Line Graphs and Pie Charts 1.1\u20131.2",
    officialPdfPage: 40,
    topic: "Tables, Line Graphs and Pie Charts",
    subtopic: "Completing tables; reading trends in line graphs and parts of pie charts",
    estimatedMinutes: 8,
    prerequisites: ["p3_bar_graphs"],
    summary: "Fill missing table totals, spot rising/falling trends on line graphs, and read fractional slices on pie charts.",
    conceptSteps: [
      "In a two-way table, each row sum and column sum must match the grand total.",
      "A line graph shows change over time: a steeper upward slope means a faster increase; a flat line means zero change.",
      "A pie chart shows parts of ONE whole circle (total = 100%, or 1 whole). A half-circle = 1/2, quarter-circle = 1/4."
    ],
    knowledgeComponents: ["Two-way table completion", "Line graph trend/steepness", "Pie chart fractional slices"],
    skills: ["Compute missing table cells", "Find period of greatest increase", "Interpret pie chart halves/quarters"],
    observableCompetency: "Complete tables and interpret data from tables, line graphs, and pie charts.",
    slpDimensions: ["representation_skills", "problem_interpretation", "logical_reasoning"],
    difficultyVector: D_P4,
    visual: {
      type: "percent_grid",
      caption: "Pie chart slices behave like parts of 1 whole \u2014 a quarter slice is 1/4 (25%), a half is 1/2 (50%).",
      defaultA: 25,
      defaultB: 80,
      labelA: "Slice share",
      labelB: "Whole total",
      unit: "pupils"
    },
    workedExample: {
      problem: "A pie chart shows transport for 40 students: Bus = 1/2 of the circle, Walk = 1/4, Car = remaining slice. How many walk or take a car?",
      steps: [
        { title: "Find Bus count", expression: "1/2 of 40 = 20 students", explanation: "Half the circle." },
        { title: "Find Walk + Car remainder", expression: "40 \u2212 20 = 20 students", explanation: "Walk (1/4 = 10) + Car (1/4 = 10) = 20." }
      ],
      finalAnswer: "20 students"
    },
    guided: [
      {
        id: "p4_tlp_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A table shows P4 pupils choosing CCA: Boys \u2014 Art: 12, Sport: ___. Girls \u2014 Art: 18, Sport: 14. Total pupils = 60. How many boys chose Sport?",
        contextLabel: "Completing a table",
        canonicalAnswer: "16",
        unit: "boys",
        placeholder: "Missing cell",
        hints: {
          L0: "Add the three known cells first.",
          L1: "12 + 18 = 30; 30 + 14 = 44.",
          L2: "Subtract 44 from the grand total 60.",
          L3: "60 \u2212 44 = ___.",
          L4: "If 3 cells sum to 35 and total is 50, the missing cell is 15."
        },
        solutionSummary: "60 \u2212 (12 + 18 + 14) = 60 \u2212 44 = 16 boys.",
        keyTakeaway: "Verify your table by checking ALL row and column totals add to 60.",
        slpDimensions: ["procedural_fluency", "self_monitoring"],
        difficulty: D_P4
      },
      {
        id: "p4_tlp_g2",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "A plant-height line graph shows: Wk 1 = 5 cm, Wk 2 = 8 cm, Wk 3 = 16 cm, Wk 4 = 16 cm. Between which two weeks did it grow MOST?",
        contextLabel: "Line graph steepness",
        canonicalAnswer: "b",
        options: [
          { id: "a", label: "Wk 1 to Wk 2", misconceptionCode: "smaller_increase", misconceptionSummary: "Picked +3 cm instead of +8 cm.", tutorNote: "Wk 1\u21922 grew 3 cm; compare with Wk 2\u21923!" },
          { id: "b", label: "Wk 2 to Wk 3", isCorrect: true, tutorNote: "It jumped from 8 cm to 16 cm (+8 cm) \u2014 the steepest upward slope." },
          { id: "c", label: "Wk 3 to Wk 4", misconceptionCode: "flat_line_misread", misconceptionSummary: "Picked the highest points instead of the biggest rise.", tutorNote: "16 cm to 16 cm is flat \u2014 0 cm growth!" }
        ],
        hints: {
          L0: "Calculate the increase in each gap.",
          L1: "Wk 1\u21922: +3 cm; Wk 2\u21923: +8 cm; Wk 3\u21924: 0 cm.",
          L2: "Pick the biggest positive jump.",
          L3: "Wk 2 to Wk 3.",
          L4: "The steepest upward segment always marks the fastest growth."
        },
        solutionSummary: "From Wk 2 to Wk 3 it grew 16 \u2212 8 = 8 cm (largest increase).",
        keyTakeaway: "High point \u2260 biggest jump; check the difference between consecutive points.",
        slpDimensions: ["representation_skills", "logical_reasoning"],
        difficulty: D_P4
      }
    ],
    independent: [
      {
        id: "p4_tlp_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "A pie chart shows 32 favourite pets. Exactly 1/4 of the circle is Cats. How many children chose Cats?",
        contextLabel: "Reading pie chart fraction",
        canonicalAnswer: "8",
        unit: "children",
        placeholder: "Number of children",
        hints: {
          L0: "A right-angle corner in a pie chart stands for 1/4 of the whole.",
          L1: "Find 1/4 of 32.",
          L2: "32 \xF7 4.",
          L3: "___ children.",
          L4: "1/4 of 20 = 5."
        },
        solutionSummary: "1/4 \xD7 32 = 8 children.",
        keyTakeaway: "Look for right angles (1/4) and straight diameters (1/2) on pie charts.",
        slpDimensions: ["representation_skills", "conceptual_understanding"],
        difficulty: D_P4
      }
    ],
    transfer: {
      id: "p4_tlp_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A pie chart shows 40 books: Fiction = 1/2, Comics = 10 books, Science = the rest. What number of books are Science?",
      contextLabel: "Mixed fraction & count pie chart",
      canonicalAnswer: "10",
      unit: "books",
      placeholder: "Science books",
      hints: {
        L0: "Convert Fiction (1/2) into an actual book count.",
        L1: "1/2 of 40 = 20 Fiction books.",
        L2: "Add Fiction + Comics = 20 + 10 = 30.",
        L3: "Subtract from 40: 40 \u2212 30 = ___.",
        L4: "All slices in a pie chart must sum to the whole total."
      },
      solutionSummary: "Fiction = 20, Comics = 10, so Science = 40 \u2212 30 = 10 books.",
      keyTakeaway: "Convert every slice to the same form (either count or fraction) first.",
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      difficulty: D_P4
    },
    retention: {
      id: "p4_tlp_r1",
      purpose: "retention_check",
      interaction: "single_choice",
      prompt: "On a line graph, a completely horizontal (flat) line between 2 pm and 3 pm means:",
      contextLabel: "Line graph flat segment",
      canonicalAnswer: "a",
      options: [
        { id: "a", label: "The value stayed the same (no change)", isCorrect: true, tutorNote: "Flat slope = zero increase and zero decrease." },
        { id: "b", label: "The value dropped to zero", misconceptionCode: "flat_equals_zero", misconceptionSummary: "Thought horizontal means value = 0.", tutorNote: "Zero only happens if the line lies right along the bottom 0-axis!" }
      ],
      hints: {
        L0: "Check the height of the line at 2 pm vs 3 pm.",
        L1: "Both endpoints sit at the exact same height.",
        L2: "Equal start and end means zero change.",
        L3: "Choose (a).",
        L4: "A water tank staying at 20 \u2113 all afternoon draws a flat horizontal line at 20."
      },
      solutionSummary: "A horizontal line means the quantity stayed constant.",
      keyTakeaway: "Steep up = fast rise; flat = constant; slope down = decrease.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P4
    },
    misconceptions: [
      { code: "flat_equals_zero", title: "Reads horizontal line as value = 0", remediation: "Read both y-axis endpoints aloud (e.g. 16 cm to 16 cm \u2192 stayed 16 cm)." }
    ],
    parentHomeActivity: {
      title: "Weekend screen/sleep pie chart",
      setting: "Study desk",
      steps: "Draw a circle representing 4 hours, split into halves and quarters to show reading, play, and chores."
    }
  })
];

// server/data/syllabusBatches/p5Standard.ts
var D_P5S = {
  numberComplexity: 3,
  steps: 2,
  abstraction: 3,
  representation: 2,
  contextFamiliarity: 2,
  reasoningDemand: 2,
  languageLoad: 2,
  scaffolding: 2,
  transferDemand: 2
};
var BATCH_P5_STANDARD_LESSONS = [
  // 1. P5S Whole Numbers: Numbers up to 10 million (p. 41)
  buildSyllabusLesson({
    id: "p5s_numbers_10m",
    code: "P5S-WN-01",
    title: "Numbers up to 10 Million",
    level: "P5",
    pathway: "Standard",
    strand: "Whole Numbers",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Whole Numbers",
    officialTopicId: "moe25_p5s_wn_1",
    officialSyllabusRef: "P5 Standard Whole Numbers 1.1",
    officialPdfPage: 41,
    topic: "Numbers up to 10 million",
    subtopic: "Reading and writing large numbers in numerals and words",
    estimatedMinutes: 9,
    prerequisites: ["p4_numbers_100k"],
    summary: "Read and write numbers up to 10 000 000 by grouping digits into ones, thousands, and millions periods.",
    conceptSteps: [
      "Group digits from the right in threes: ones period, thousands period, and millions period.",
      "In 4 205 630, the 4 is in the millions place (4 000 000), 205 is in the thousands group, and 630 is in the ones group.",
      "Use zeros as placeholders whenever a column or group has no value."
    ],
    knowledgeComponents: ["Millions place value", "Periods of three digits", "Numerals to words and back"],
    skills: ["Write numbers up to 10 million in numerals", "Read digit values across periods"],
    observableCompetency: "Accurately read and write numbers up to 10 million in numerals and words.",
    slpDimensions: ["representation_skills", "conceptual_understanding", "knowledge_retrieval"],
    difficultyVector: { ...D_P5S, steps: 1 },
    visual: {
      type: "place_value",
      caption: "Each period of three digits repeats the hundreds\u2013tens\u2013ones pattern.",
      defaultA: 4,
      defaultB: 2,
      defaultC: 5,
      unit: "place value"
    },
    workedExample: {
      problem: 'Write "three million, forty-eight thousand, and nine" in numerals.',
      steps: [
        { title: "Millions period", expression: "3 \u2192 3 _ _ _ _ _ _", explanation: "Place 3 in the millions column." },
        { title: "Thousands period", expression: "048", explanation: "Zero holds the hundred-thousands place." },
        { title: "Ones period", expression: "009", explanation: "Zeros hold the hundreds and tens places." }
      ],
      finalAnswer: "3 048 009"
    },
    guided: [
      {
        id: "p5s_n10m_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: 'Write "five million, twelve thousand, and sixty" in numerals (no spaces).',
        contextLabel: "Words to numerals",
        canonicalAnswer: "5012060",
        placeholder: "Enter digits only",
        hints: {
          L0: "Break the phrase into three groups: millions, thousands, and ones.",
          L1: "Each group after the millions digit needs exactly three digits.",
          L2: "Fill the thousands group with a leading zero, and the ones group with a leading zero.",
          L3: "Put together: millions digit, 3-digit thousands, 3-digit ones.",
          L4: 'Example: "two million, fifteen thousand, and forty" is written as 2015040.'
        },
        solutionSummary: "Millions: 5, thousands: 012, ones: 060 \u2192 5 012 060.",
        keyTakeaway: "Always keep three digits in the thousands and ones periods using placeholder zeros.",
        slpDimensions: ["representation_skills"],
        difficulty: { ...D_P5S, steps: 1 }
      },
      {
        id: "p5s_n10m_g2",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "Which words match the numeral 7 030 400?",
        contextLabel: "Numerals to words",
        canonicalAnswer: "b",
        options: [
          { id: "a", label: "Seven hundred and thirty thousand, four hundred", misconceptionCode: "dropped_million_period", misconceptionSummary: "Collapsed millions into hundred thousands.", tutorNote: "There are 7 digits \u2014 count the place-value periods from the right." },
          { id: "b", label: "Seven million, thirty thousand, four hundred", isCorrect: true, tutorNote: "7 is in millions, 030 in thousands, and 400 in ones." },
          { id: "c", label: "Seven million, three hundred thousand, four hundred", misconceptionCode: "shifted_zero_in_thousands", misconceptionSummary: "Read 030 as 300.", tutorNote: "In 030, the 3 is in the ten-thousands place, not hundred-thousands." }
        ],
        hints: {
          L0: "Split the numeral from the right into groups of three digits.",
          L1: 'Read the leftmost digit with the period name "million".',
          L2: "Look carefully at the middle group: 030.",
          L3: 'Does 030 say "thirty" or "three hundred"?',
          L4: 'Example: 4 020 500 is "four million, twenty thousand, five hundred".'
        },
        solutionSummary: "Grouping gives 7 | 030 | 400 \u2192 seven million, thirty thousand, four hundred.",
        keyTakeaway: "Period boundaries make large numerals easy to read aloud.",
        slpDimensions: ["conceptual_understanding", "representation_skills"],
        difficulty: { ...D_P5S, steps: 1 }
      }
    ],
    independent: [
      {
        id: "p5s_n10m_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "In 6 482 159, what is the value of the digit 4?",
        contextLabel: "Place value",
        canonicalAnswer: "400000",
        placeholder: "Value of digit 4",
        hints: {
          L0: "Count how many digits stand to the right of the 4.",
          L1: "The digit 4 is in the hundred-thousands column.",
          L2: "Keep the 4 and replace every digit after it with a zero.",
          L3: "There are five digits after the 4.",
          L4: "Example: in 3 712 000, the digit 7 stands for 700 000."
        },
        solutionSummary: "4 is in the hundred-thousands place, so its value is 400 000.",
        keyTakeaway: "The number of trailing zeros equals the number of digits to the right.",
        slpDimensions: ["conceptual_understanding"],
        difficulty: { ...D_P5S, steps: 1 }
      }
    ],
    transfer: {
      id: "p5s_n10m_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A town collected 2 500 000 plastic bottles for recycling. Write the number that is 100 000 more (digits only).",
      contextLabel: "Recycling drive",
      canonicalAnswer: "2600000",
      placeholder: "New total",
      hints: {
        L0: "Notice which place-value column changes when adding one hundred thousand.",
        L1: "Line up the hundred-thousands digits under each other.",
        L2: "Increase only the hundred-thousands column by 1.",
        L3: "The millions digit stays unchanged.",
        L4: "Example: 100 000 more than 4 300 000 is 4 400 000."
      },
      solutionSummary: "2 500 000 + 100 000 = 2 600 000.",
      keyTakeaway: "Adding 100 000 changes only the hundred-thousands place unless it regroups.",
      slpDimensions: ["transfer_of_learning", "procedural_fluency"],
      difficulty: { ...D_P5S, transferDemand: 2 }
    },
    retention: {
      id: "p5s_n10m_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: 'Write "nine million, five thousand, and two" in numerals (no spaces).',
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "9005002",
      placeholder: "Enter digits only",
      hints: {
        L0: "Check each of the three periods: millions, thousands, ones.",
        L1: "Each period after millions holds three digits.",
        L2: "Use two leading zeros in the thousands period and two in the ones period.",
        L3: "You should end up with a 7-digit numeral.",
        L4: 'Example: "eight million, four thousand, and one" is 8004001.'
      },
      solutionSummary: "9 | 005 | 002 \u2192 9 005 002.",
      keyTakeaway: "Missing hundreds and tens in any period always require zeros.",
      slpDimensions: ["knowledge_retention", "representation_skills"],
      difficulty: { ...D_P5S, steps: 1 }
    },
    misconceptions: [
      { code: "dropped_million_period", title: "Missing placeholder zeros", remediation: "Always draw three period boxes (M | Th | O) and fill empty slots with zeros." },
      { code: "shifted_zero_in_thousands", title: "Misreading 030 as 300", remediation: "Read each 3-digit period separately before attaching its period name." }
    ],
    parentHomeActivity: {
      title: "Newspaper Headline Numbers",
      setting: "Reading Singapore news or MRT ridership stats",
      steps: "Spot a number in the millions and ask your child to split it into millions, thousands, and ones."
    }
  }),
  // 2. P5S Whole Numbers: Four Operations (p. 41)
  buildSyllabusLesson({
    id: "p5s_four_ops_order",
    code: "P5S-WN-02",
    title: "Powers of 10, Order of Operations & Brackets",
    level: "P5",
    pathway: "Standard",
    strand: "Whole Numbers",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Whole Numbers",
    officialTopicId: "moe25_p5s_wn_2",
    officialSyllabusRef: "P5 Standard Whole Numbers 2.1\u20132.3",
    officialPdfPage: 41,
    topic: "Four Operations",
    subtopic: "\xD7/\xF7 by 10, 100, 1000 and multiples; order of operations and brackets (without calculator)",
    estimatedMinutes: 12,
    prerequisites: ["p4_four_ops_wn"],
    summary: "Multiply/divide by 10, 100, 1000 and apply the exact order of operations with brackets without a calculator.",
    conceptSteps: [
      "When multiplying by 10, 100, or 1000, digits shift 1, 2, or 3 places left. For multiples like \xD730, multiply by 3 then \xD710.",
      "Order of operations: (1) Brackets first, (2) Multiplication and Division from left to right, (3) Addition and Subtraction from left to right.",
      "Never blindly work strictly left-to-right when \xD7 or \xF7 appears after + or \u2212."
    ],
    knowledgeComponents: ["Multiplying/dividing by 10/100/1000 and multiples", "Precedence of \xD7/\xF7 over +/\u2212", "Brackets override order"],
    skills: ["Evaluate multi-step expressions mentally", "Apply left-to-right rule for equal-priority operations"],
    observableCompetency: "Compute whole-number expressions using powers of 10, brackets, and order of operations without a calculator.",
    slpDimensions: ["procedural_fluency", "conceptual_understanding", "logical_reasoning"],
    difficultyVector: D_P5S,
    visual: {
      type: "number_bond",
      caption: "Group bracketed expressions as a single combined part before finishing.",
      defaultA: 12,
      defaultB: 18,
      defaultC: 30,
      unit: "units"
    },
    workedExample: {
      problem: "Evaluate without a calculator: 40 \u2212 (6 + 4) \xD7 3 + 12 \xF7 4",
      steps: [
        { title: "Brackets first", expression: "6 + 4 = 10", explanation: "Rewrite: 40 \u2212 10 \xD7 3 + 12 \xF7 4." },
        { title: "\xD7 and \xF7 left to right", expression: "10 \xD7 3 = 30; 12 \xF7 4 = 3", explanation: "Rewrite: 40 \u2212 30 + 3." },
        { title: "\u2212 and + left to right", expression: "40 \u2212 30 = 10; 10 + 3 = 13", explanation: "Do not add 30 + 3 before subtracting." }
      ],
      finalAnswer: "13"
    },
    guided: [
      {
        id: "p5s_ops_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Find the value of 35 \xD7 200 without a calculator.",
        contextLabel: "Multiples of 100",
        canonicalAnswer: "7000",
        placeholder: "Enter answer",
        hints: {
          L0: "Split 200 into 2 \xD7 100.",
          L1: "Multiply 35 by 2 first.",
          L2: "Then shift the product two places left (attach two zeros).",
          L3: "Remember: 35 \xD7 2 gives seventy; now multiply by 100.",
          L4: "Example: 25 \xD7 400 = (25 \xD7 4) \xD7 100 = 100 \xD7 100 = 10 000."
        },
        solutionSummary: "35 \xD7 2 = 70; 70 \xD7 100 = 7 000.",
        keyTakeaway: "Break \xD7200 into \xD72 then \xD7100 for reliable mental math.",
        slpDimensions: ["procedural_fluency"],
        difficulty: { ...D_P5S, steps: 1 }
      },
      {
        id: "p5s_ops_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Evaluate: 18 + 6 \xD7 (9 \u2212 5).",
        contextLabel: "Brackets & order",
        canonicalAnswer: "42",
        placeholder: "Enter answer",
        hints: {
          L0: "Which part has the highest priority in the order of operations?",
          L1: "Work out the difference inside the brackets first.",
          L2: "Next multiply 6 by that bracket result before adding 18.",
          L3: "Do not compute 18 + 6 first!",
          L4: "Example: 10 + 5 \xD7 (8 \u2212 6) = 10 + 5 \xD7 2 = 10 + 10 = 20."
        },
        solutionSummary: "18 + 6 \xD7 4 = 18 + 24 = 42.",
        keyTakeaway: "Brackets \u2192 \xD7/\xF7 \u2192 +/\u2212 keeps calculations consistent.",
        slpDimensions: ["procedural_fluency", "conceptual_understanding"],
        difficulty: D_P5S
      }
    ],
    independent: [
      {
        id: "p5s_ops_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Evaluate: 50 \u2212 24 \xF7 6 \xD7 4 + 3.",
        contextLabel: "Left-to-right rule",
        canonicalAnswer: "37",
        placeholder: "Enter answer",
        hints: {
          L0: "Notice both \xF7 and \xD7 appear together with no brackets.",
          L1: "Handle \xF7 and \xD7 from left to right first.",
          L2: "Find 24 \xF7 6, multiply that result by 4, then rewrite the line.",
          L3: "Finish with subtraction and addition from left to right.",
          L4: "Example: 20 \u2212 12 \xF7 4 \xD7 2 + 1 = 20 \u2212 6 + 1 = 15."
        },
        solutionSummary: "24 \xF7 6 = 4; 4 \xD7 4 = 16; 50 \u2212 16 + 3 = 34 + 3 = 37.",
        keyTakeaway: "\xD7 and \xF7 share equal priority, so solve them left to right.",
        slpDimensions: ["procedural_fluency", "self_monitoring"],
        difficulty: D_P5S
      }
    ],
    transfer: {
      id: "p5s_ops_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A bakery packs 4 800 buns into boxes of 40. How many boxes are needed?",
      contextLabel: "Dividing by multiples of 10",
      canonicalAnswer: "120",
      unit: "boxes",
      placeholder: "Number of boxes",
      hints: {
        L0: "Divide both numbers by 10 first to simplify the division.",
        L1: "4 800 \xF7 40 has the same quotient as 480 \xF7 4.",
        L2: "Divide 48 by 4, then restore the remaining zero.",
        L3: "Check by multiplying your answer back by 40.",
        L4: "Example: 3 600 \xF7 30 = 360 \xF7 3 = 120."
      },
      solutionSummary: "4 800 \xF7 40 = 480 \xF7 4 = 120 boxes.",
      keyTakeaway: "Cancelling one matching trailing zero simplifies division by multiples of 10.",
      slpDimensions: ["transfer_of_learning", "strategy_selection"],
      difficulty: { ...D_P5S, transferDemand: 2 }
    },
    retention: {
      id: "p5s_ops_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Evaluate: (32 \u2212 14) \xF7 3 + 5 \xD7 2.",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "16",
      placeholder: "Enter answer",
      hints: {
        L0: "Start inside the brackets first.",
        L1: "Do the division and multiplication separately before adding.",
        L2: "Work out the bracket result divided by 3, then add the product of 5 and 2.",
        L3: "Combine the two intermediate results at the end.",
        L4: "Example: (20 \u2212 8) \xF7 4 + 3 \xD7 2 = 3 + 6 = 9."
      },
      solutionSummary: "18 \xF7 3 + 10 = 6 + 10 = 16.",
      keyTakeaway: "Write each simplified line cleanly below the last to prevent slips.",
      slpDimensions: ["knowledge_retention", "procedural_fluency"],
      difficulty: D_P5S
    },
    misconceptions: [
      { code: "left_to_right_override", title: "Ignoring order of operations", remediation: "Underline brackets first, circle \xD7/\xF7 terms, then solve +/\u2212 left to right." },
      { code: "add_before_subtract_trap", title: "Always adding before subtracting", remediation: "Addition and subtraction have equal priority \u2014 always move left to right." }
    ],
    parentHomeActivity: {
      title: "Target Number with Brackets",
      setting: "Card or mental math game at the table",
      steps: "Pick 3 numbers (e.g., 4, 6, 2) and ask how moving brackets changes the result of 4 + 6 \xD7 2."
    }
  }),
  // 3. P5S Fractions: Fraction and Division (p. 41)
  buildSyllabusLesson({
    id: "p5s_frac_division",
    code: "P5S-FR-01",
    title: "Fractions as Division & Converting to Decimals",
    level: "P5",
    pathway: "Standard",
    strand: "Fractions & Decimals",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Fractions",
    officialTopicId: "moe25_p5s_frac_1",
    officialSyllabusRef: "P5 Standard Fractions 1.1\u20131.2",
    officialPdfPage: 41,
    topic: "Fraction and Division",
    subtopic: "Whole \xF7 whole as a fraction and expressing fractions as decimals",
    estimatedMinutes: 10,
    prerequisites: ["p4_mixed_improper", "p4_decimals_3dp"],
    summary: "Interpret division of whole numbers as fractions (a \xF7 b = a/b) and convert fractions to decimals.",
    conceptSteps: [
      "Sharing a equal items among b people gives each person a \xF7 b = a/b.",
      "To express a fraction as a decimal, make the denominator 10, 100, or 1000 \u2014 or use long division (numerator \xF7 denominator).",
      "Simplify fractions and write improper answers as mixed numbers where helpful."
    ],
    knowledgeComponents: ["Quotient as a fraction a/b", "Converting fractions to decimals"],
    skills: ["Write whole \xF7 whole in simplest fraction form", "Express common fractions as decimals"],
    observableCompetency: "Connect division statements directly to fractions and convert fractions to exact decimals.",
    slpDimensions: ["conceptual_understanding", "representation_skills", "procedural_fluency"],
    difficultyVector: D_P5S,
    visual: {
      type: "fraction_strips",
      caption: "Sharing 3 wholes among 4 equal groups gives 3/4 = 0.75 per group.",
      defaultA: 3,
      defaultB: 4,
      defaultC: 8,
      unit: "wholes"
    },
    workedExample: {
      problem: "Express 5 \xF7 4 as a mixed number and as a decimal.",
      steps: [
        { title: "Write as fraction", expression: "5 \xF7 4 = 5/4", explanation: "Dividend becomes numerator; divisor becomes denominator." },
        { title: "Mixed number", expression: "5/4 = 1 1/4", explanation: "4 quarters make 1 whole with 1 quarter left." },
        { title: "Convert to decimal", expression: "1/4 = 25/100 = 0.25 \u2192 1.25", explanation: "Multiply numerator and denominator by 25." }
      ],
      finalAnswer: "1 1/4 or 1.25"
    },
    guided: [
      {
        id: "p5s_fd_g1",
        purpose: "guided_practice",
        interaction: "fraction_input",
        prompt: "3 pizzas are shared equally among 5 friends. What fraction of a pizza does each friend get?",
        contextLabel: "Sharing equally",
        canonicalAnswer: "3/5",
        requireSimplified: true,
        placeholder: "a/b",
        hints: {
          L0: "Check which number is being shared and which number is the number of groups.",
          L1: "Each person gets (number of pizzas) \xF7 (number of friends).",
          L2: "Write the dividend on top and the divisor on the bottom.",
          L3: "Since there are fewer pizzas than friends, each gets less than 1 whole.",
          L4: "Example: 2 cakes shared among 7 people gives 2/7 of a cake each."
        },
        solutionSummary: "3 \xF7 5 = 3/5 of a pizza.",
        keyTakeaway: "The item being shared is always the numerator.",
        slpDimensions: ["conceptual_understanding", "representation_skills"],
        difficulty: { ...D_P5S, steps: 1 }
      },
      {
        id: "p5s_fd_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Express 3/8 as a decimal.",
        contextLabel: "Fraction to decimal",
        canonicalAnswer: "0.375",
        placeholder: "e.g. 0.25",
        hints: {
          L0: "Can you change the denominator 8 into 1000?",
          L1: "8 \xD7 125 = 1000.",
          L2: "Multiply both the numerator and denominator by 125, or divide 3 by 8.",
          L3: "The result will have three decimal places.",
          L4: "Example: 1/8 = 125/1000 = 0.125."
        },
        solutionSummary: "3/8 = 375/1000 = 0.375.",
        keyTakeaway: "Remember the helpful pair 8 \xD7 125 = 1000.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P5S
      }
    ],
    independent: [
      {
        id: "p5s_fd_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Express 7 \xF7 4 as a decimal.",
        contextLabel: "Division to decimal",
        canonicalAnswer: "1.75",
        placeholder: "Enter decimal",
        hints: {
          L0: "Write 7 \xF7 4 as an improper fraction first.",
          L1: "Convert to a mixed number: 1 whole and a fraction out of 4.",
          L2: "Convert the fractional quarter part into hundredths.",
          L3: "Combine the whole number with the decimal part.",
          L4: "Example: 9 \xF7 4 = 2 1/4 = 2.25."
        },
        solutionSummary: "7/4 = 1 3/4 = 1.75.",
        keyTakeaway: "Separate the whole-number part first to make decimal conversion fast.",
        slpDimensions: ["procedural_fluency", "representation_skills"],
        difficulty: D_P5S
      }
    ],
    transfer: {
      id: "p5s_fd_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A 9 m ribbon is cut into 8 equal pieces. What is the length of each piece in metres? Give your answer as a decimal.",
      contextLabel: "Cutting ribbon",
      canonicalAnswer: "1.125",
      unit: "m",
      placeholder: "Decimal in metres",
      hints: {
        L0: "Set up the division: total length divided by number of pieces.",
        L1: "Find 9 \xF7 8 as a mixed number first.",
        L2: "Convert the remaining eighth into a decimal.",
        L3: "Add the decimal part to 1 metre.",
        L4: "Example: 11 m cut into 8 pieces gives 1 3/8 = 1.375 m."
      },
      solutionSummary: "9 \xF7 8 = 1 1/8 = 1.125 m.",
      keyTakeaway: "Length per piece = total length \xF7 number of equal pieces.",
      slpDimensions: ["transfer_of_learning", "problem_interpretation"],
      difficulty: { ...D_P5S, transferDemand: 2 }
    },
    retention: {
      id: "p5s_fd_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Express 7/20 as a decimal.",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "0.35",
      placeholder: "Enter decimal",
      hints: {
        L0: "Scale the denominator 20 up to 100.",
        L1: "20 \xD7 5 = 100.",
        L2: "Multiply the numerator by 5 as well.",
        L3: "Write the resulting hundredths as a two-decimal-place number.",
        L4: "Example: 3/20 = 15/100 = 0.15."
      },
      solutionSummary: "7/20 = 35/100 = 0.35.",
      keyTakeaway: "Make denominators 10, 100, or 1000 whenever possible for exact decimals.",
      slpDimensions: ["knowledge_retention", "procedural_fluency"],
      difficulty: { ...D_P5S, steps: 1 }
    },
    misconceptions: [
      { code: "swapped_dividend_divisor", title: "Flipping numerator and denominator", remediation: 'Always ask: "What is being shared?" That amount goes on top.' }
    ],
    parentHomeActivity: {
      title: "Fair Snack Sharing",
      setting: "Kitchen table with biscuits or fruit",
      steps: "Ask how much each person gets if 3 snacks are shared among 4 people, then write it as both a fraction and a decimal."
    }
  }),
  // 4. P5S Decimals: Four Operations (p. 41)
  buildSyllabusLesson({
    id: "p5s_dec_ops_convert",
    code: "P5S-DE-01",
    title: "Decimals \xD7/\xF7 10, 100, 1000 & Unit Conversion",
    level: "P5",
    pathway: "Standard",
    strand: "Fractions & Decimals",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Decimals",
    officialTopicId: "moe25_p5s_dec_1",
    officialSyllabusRef: "P5 Standard Decimals 1.1\u20131.2",
    officialPdfPage: 41,
    topic: "Four Operations",
    subtopic: "\xD7/\xF7 decimals by 10/100/1000 and multiples; metric unit conversions in decimal form",
    estimatedMinutes: 12,
    prerequisites: ["p4_dec_mult_div", "p3_compound_units"],
    summary: "Multiply and divide decimals up to 3 d.p. by powers of 10 and convert metric units cleanly using decimals.",
    conceptSteps: [
      "Multiplying by 10, 100, or 1000 shifts digits left (decimal point moves right 1, 2, or 3 places).",
      "Dividing shifts digits right (decimal point moves left).",
      "Metric factors: 1 km = 1000 m, 1 m = 100 cm, 1 kg = 1000 g, 1 \u2113 = 1000 ml."
    ],
    knowledgeComponents: ["Decimal shift for \xD7/\xF7 10/100/1000", "Multiples of powers of 10", "Metric conversion in decimal form"],
    skills: ["Compute decimal \xD7/\xF7 10/100/1000 without calculator", "Convert between larger and smaller metric units"],
    observableCompetency: "Accurately shift decimal places for powers of 10 and convert metric measurements in decimal form.",
    slpDimensions: ["procedural_fluency", "representation_skills", "problem_interpretation"],
    difficultyVector: D_P5S,
    visual: {
      type: "place_value",
      caption: "Digits shift left when multiplying by 10 and right when dividing by 10.",
      defaultA: 3,
      defaultB: 4,
      defaultC: 5,
      unit: "place shift"
    },
    workedExample: {
      problem: "Convert 4.08 km to metres, and find 0.36 \xF7 40.",
      steps: [
        { title: "km to m", expression: "4.08 \xD7 1000 = 4 080 m", explanation: "Shift decimal point 3 places right." },
        { title: "Divide by 10", expression: "0.36 \xF7 10 = 0.036", explanation: "Break \xF740 into \xF710 then \xF74." },
        { title: "Divide by 4", expression: "0.036 \xF7 4 = 0.009", explanation: "36 thousandths \xF7 4 = 9 thousandths." }
      ],
      finalAnswer: "4 080 m; 0.009"
    },
    guided: [
      {
        id: "p5s_do_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Calculate 2.45 \xD7 300 without a calculator.",
        contextLabel: "Decimal \xD7 multiple of 100",
        canonicalAnswer: "735",
        placeholder: "Enter answer",
        hints: {
          L0: "Break \xD7300 into \xD7100 followed by \xD73.",
          L1: "Multiplying 2.45 by 100 removes the decimal point.",
          L2: "Now multiply the resulting whole number by 3.",
          L3: "Check: 2.45 \xD7 300 should be a little more than 600.",
          L4: "Example: 1.25 \xD7 200 = 125 \xD7 2 = 250."
        },
        solutionSummary: "2.45 \xD7 100 = 245; 245 \xD7 3 = 735.",
        keyTakeaway: "Shift by 10/100/1000 first so you multiply whole numbers.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P5S
      },
      {
        id: "p5s_do_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Convert 3 070 g to kilograms (as a decimal).",
        contextLabel: "Mass conversion",
        canonicalAnswer: "3.07",
        acceptedEquivalents: ["3.070"],
        unit: "kg",
        placeholder: "e.g. 2.5",
        hints: {
          L0: "Remember: 1 kg = 1000 g.",
          L1: "Changing from a smaller unit (g) to a larger unit (kg) means dividing by 1000.",
          L2: "Move the decimal point three places to the left.",
          L3: "Keep the zero between the 3 and the 7!",
          L4: "Example: 2 050 g = 2.05 kg."
        },
        solutionSummary: "3 070 \xF7 1000 = 3.07 kg.",
        keyTakeaway: "Small unit \u2192 big unit: divide. Big unit \u2192 small unit: multiply.",
        slpDimensions: ["representation_skills", "procedural_fluency"],
        difficulty: D_P5S
      }
    ],
    independent: [
      {
        id: "p5s_do_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Calculate 1.8 \xF7 300 without a calculator.",
        contextLabel: "Decimal \xF7 multiple of 100",
        canonicalAnswer: "0.006",
        placeholder: "Enter decimal",
        hints: {
          L0: "Split \xF7300 into \xF73 then \xF7100.",
          L1: "Start with 1.8 \xF7 3 = 0.6.",
          L2: "Now shift the decimal point 2 places to the left.",
          L3: "You will need placeholder zeros after the decimal point.",
          L4: "Example: 2.4 \xF7 400 = 0.6 \xF7 100 = 0.006."
        },
        solutionSummary: "1.8 \xF7 3 = 0.6; 0.6 \xF7 100 = 0.006.",
        keyTakeaway: "Divide by the leading digit first, then shift left for the zeros.",
        slpDimensions: ["procedural_fluency", "self_monitoring"],
        difficulty: D_P5S
      }
    ],
    transfer: {
      id: "p5s_do_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A bottle holds 1.65 \u2113 of juice. How many millilitres of juice are in the bottle?",
      contextLabel: "Volume conversion",
      canonicalAnswer: "1650",
      unit: "ml",
      placeholder: "Amount in ml",
      hints: {
        L0: "Recall how many millilitres equal 1 litre.",
        L1: "1 \u2113 = 1000 ml.",
        L2: "Multiply 1.65 by 1000 by shifting the decimal point 3 places right.",
        L3: "Add one trailing zero after shifting past the 5.",
        L4: "Example: 2.45 \u2113 = 2 450 ml."
      },
      solutionSummary: "1.65 \xD7 1000 = 1 650 ml.",
      keyTakeaway: "Always check whether your answer in the smaller unit should look numerically bigger.",
      slpDimensions: ["transfer_of_learning", "problem_interpretation"],
      difficulty: { ...D_P5S, transferDemand: 2 }
    },
    retention: {
      id: "p5s_do_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Convert 2.05 m to centimetres.",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "205",
      unit: "cm",
      placeholder: "Length in cm",
      hints: {
        L0: "Check how many centimetres are in 1 metre.",
        L1: "1 m = 100 cm (not 1000!).",
        L2: "Shift the decimal point two places right.",
        L3: "The result is a whole number of centimetres.",
        L4: "Example: 3.04 m = 304 cm."
      },
      solutionSummary: "2.05 \xD7 100 = 205 cm.",
      keyTakeaway: "Careful: m \u2194 cm uses 100, while km/m, kg/g, and \u2113/ml use 1000.",
      slpDimensions: ["knowledge_retention", "procedural_fluency"],
      difficulty: { ...D_P5S, steps: 1 }
    },
    misconceptions: [
      { code: "m_cm_uses_1000", title: "Multiplying metres by 1000", remediation: "Highlight centi = hundred (1 m = 100 cm) vs kilo/milli = thousand." }
    ],
    parentHomeActivity: {
      title: "Grocery Label Conversions",
      setting: "Kitchen pantry",
      steps: "Pick bottles showing 1.5 \u2113 or 0.75 kg and practise converting them mentally into ml and g."
    }
  }),
  // 5. P5S Area & Volume: Volume of Cube and Cuboid (p. 42)
  buildSyllabusLesson({
    id: "p5s_volume_cuboid",
    code: "P5S-AV-02",
    title: "Volume of Cube, Cuboid & Liquid Tanks",
    level: "P5",
    pathway: "Standard",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Area and Volume",
    officialTopicId: "moe25_p5s_av_2",
    officialSyllabusRef: "P5 Standard Area and Volume 2.1\u20132.6",
    officialPdfPage: 42,
    topic: "Volume of Cube and Cuboid",
    subtopic: "Unit cubes, cm\xB3/m\xB3, V = L \xD7 B \xD7 H, liquid volume, and \u2113/ml \u2194 cm\xB3",
    estimatedMinutes: 13,
    prerequisites: ["p4_area_perim_composite"],
    summary: "Calculate the volume of cubes, cuboids, and liquid in rectangular tanks, linking 1 ml = 1 cm\xB3 and 1 \u2113 = 1000 cm\xB3.",
    conceptSteps: [
      "Volume measures 3D space in cubic units (cm\xB3 or m\xB3). For a cuboid, Volume = Length \xD7 Breadth \xD7 Height.",
      "For a cube, all three edges are equal, so Volume = Edge \xD7 Edge \xD7 Edge.",
      "Liquid equivalence: 1 cm\xB3 = 1 ml, and 1 000 cm\xB3 = 1 \u2113."
    ],
    knowledgeComponents: ["Unit cubes and cubic units", "Cuboid volume formula", "Liquid tank volume", "\u2113/ml and cm\xB3 equivalence"],
    skills: ["Compute cube/cuboid volume", "Convert cm\xB3 to litres and millilitres"],
    observableCompetency: "Find volumes of cubes, cuboids, and water in rectangular tanks using cm\xB3 and \u2113/ml.",
    slpDimensions: ["conceptual_understanding", "procedural_fluency", "multi_step_problem_solving"],
    difficultyVector: D_P5S,
    visual: {
      type: "area_grid",
      caption: "Base area (L \xD7 B) is one layer of cubes \u2014 multiply by height (layers) to find volume.",
      defaultA: 5,
      defaultB: 4,
      defaultC: 3,
      unit: "cm"
    },
    workedExample: {
      problem: "A rectangular tank is 25 cm long, 16 cm wide, and holds water to a height of 10 cm. How many litres of water are inside?",
      steps: [
        { title: "Find volume in cm\xB3", expression: "25 \xD7 16 \xD7 10 = 4 000 cm\xB3", explanation: "Use water height (10 cm), not tank height if different." },
        { title: "Convert to ml", expression: "4 000 cm\xB3 = 4 000 ml", explanation: "1 cm\xB3 equals 1 ml." },
        { title: "Convert to litres", expression: "4 000 \xF7 1000 = 4 \u2113", explanation: "1 000 cm\xB3 = 1 \u2113." }
      ],
      finalAnswer: "4 \u2113"
    },
    guided: [
      {
        id: "p5s_vol_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Find the volume of a cube with edge length 5 cm.",
        contextLabel: "Volume of cube",
        canonicalAnswer: "125",
        unit: "cm\xB3",
        placeholder: "Volume in cm\xB3",
        hints: {
          L0: "All edges of a cube have the exact same length.",
          L1: "Multiply length \xD7 breadth \xD7 height.",
          L2: "Compute 5 \xD7 5 first, then multiply by 5 again.",
          L3: "Do not confuse 5 \xD7 3 with 5 \xD7 5 \xD7 5!",
          L4: "Example: a cube of edge 4 cm has volume 4 \xD7 4 \xD7 4 = 64 cm\xB3."
        },
        solutionSummary: "5 \xD7 5 \xD7 5 = 125 cm\xB3.",
        keyTakeaway: "Volume of a cube is edge \xD7 edge \xD7 edge, not edge \xD7 3.",
        slpDimensions: ["procedural_fluency", "conceptual_understanding"],
        difficulty: { ...D_P5S, steps: 1 }
      },
      {
        id: "p5s_vol_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A cuboid measures 12 cm by 5 cm by 8 cm. What is its volume in cm\xB3?",
        contextLabel: "Volume of cuboid",
        canonicalAnswer: "480",
        unit: "cm\xB3",
        placeholder: "Volume in cm\xB3",
        hints: {
          L0: "First find the area of the base (12 \xD7 5).",
          L1: "Multiplying 12 \xD7 5 gives a neat round number.",
          L2: "Now multiply that base area by the height, 8.",
          L3: "Remember volume uses cm\xB3.",
          L4: "Example: a 10 \xD7 4 \xD7 6 cm cuboid has volume 40 \xD7 6 = 240 cm\xB3."
        },
        solutionSummary: "12 \xD7 5 \xD7 8 = 60 \xD7 8 = 480 cm\xB3.",
        keyTakeaway: "Pairing numbers that make a multiple of 10 speeds up volume calculation.",
        slpDimensions: ["procedural_fluency"],
        difficulty: { ...D_P5S, steps: 1 }
      }
    ],
    independent: [
      {
        id: "p5s_vol_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "A tank has base 20 cm by 15 cm and contains water up to a height of 8 cm. How many litres of water are in the tank?",
        contextLabel: "Liquid volume in litres",
        canonicalAnswer: "2.4",
        unit: "\u2113",
        placeholder: "Volume in litres",
        hints: {
          L0: "Find the water volume in cubic centimetres first.",
          L1: "Multiply 20 \xD7 15 \xD7 8.",
          L2: "Since 1 000 cm\xB3 = 1 \u2113, divide your cm\xB3 result by 1000.",
          L3: "Shift the decimal point three places left.",
          L4: "Example: 3 500 cm\xB3 = 3.5 \u2113."
        },
        solutionSummary: "20 \xD7 15 \xD7 8 = 2 400 cm\xB3 = 2.4 \u2113.",
        keyTakeaway: "Always find volume in cm\xB3 first, then divide by 1000 for litres.",
        slpDimensions: ["multi_step_problem_solving", "representation_skills"],
        difficulty: D_P5S
      }
    ],
    transfer: {
      id: "p5s_vol_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A tank 30 cm long, 20 cm wide, and 15 cm high is half-filled with water. How many millilitres of water are needed to fill it to the brim?",
      contextLabel: "Remaining tank capacity",
      canonicalAnswer: "4500",
      unit: "ml",
      placeholder: "Amount in ml",
      hints: {
        L0: "First calculate the full volume of the tank in cm\xB3.",
        L1: "Multiply 30 \xD7 20 \xD7 15.",
        L2: "Since it is already half full, find half of the total capacity.",
        L3: "Remember 1 cm\xB3 = 1 ml.",
        L4: "Example: half of a 6 000 cm\xB3 tank needs 3 000 ml more to fill."
      },
      solutionSummary: "Full tank = 30 \xD7 20 \xD7 15 = 9 000 cm\xB3. Half remaining = 4 500 cm\xB3 = 4 500 ml.",
      keyTakeaway: "Check whether the problem asks for water inside or empty space remaining.",
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      difficulty: { ...D_P5S, transferDemand: 2 }
    },
    retention: {
      id: "p5s_vol_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Express 3 250 cm\xB3 in litres (as a decimal).",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "3.25",
      unit: "\u2113",
      placeholder: "Decimal in \u2113",
      hints: {
        L0: "Recall the link between 1 cm\xB3 and 1 ml.",
        L1: "3 250 cm\xB3 equals 3 250 ml.",
        L2: "Divide by 1000 to convert ml into litres.",
        L3: "Drop any unnecessary trailing zero.",
        L4: "Example: 4 750 cm\xB3 = 4.75 \u2113."
      },
      solutionSummary: "3 250 cm\xB3 = 3 250 ml = 3.25 \u2113.",
      keyTakeaway: "1 cm\xB3 = 1 ml; 1 000 cm\xB3 = 1 \u2113.",
      slpDimensions: ["knowledge_retention", "representation_skills"],
      difficulty: { ...D_P5S, steps: 1 }
    },
    misconceptions: [
      { code: "cube_edge_times_3", title: "Multiplying edge by 3 instead of cubing", remediation: "Build a 2\xD72\xD72 cube model (8 unit cubes, not 6) to show why V = e \xD7 e \xD7 e." }
    ],
    parentHomeActivity: {
      title: "Measure a Carton",
      setting: "Kitchen milk or juice carton",
      steps: "Measure L, B, H of a rectangular carton in cm, compute its volume, and compare to the ml printed on the pack."
    }
  }),
  // 6. P5S Geometry: Angles (p. 42)
  buildSyllabusLesson({
    id: "p5s_angles_properties",
    code: "P5S-GE-01",
    title: "Angles on a Straight Line, Point & Vertically Opposite",
    level: "P5",
    pathway: "Standard",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Geometry",
    officialTopicId: "moe25_p5s_geo_1",
    officialSyllabusRef: "P5 Standard Geometry 1.1\u20131.4",
    officialPdfPage: 42,
    topic: "Angles",
    subtopic: "Angles on a straight line, at a point, vertically opposite, and unknown angles",
    estimatedMinutes: 10,
    prerequisites: ["p4_angles_turns"],
    summary: "Apply the three key angle facts (180\xB0, 360\xB0, and vertically opposite equality) to solve for unknown angles.",
    conceptSteps: [
      "Angles on a straight line add up to 180\xB0.",
      "Angles meeting at a single point add up to 360\xB0.",
      "When two straight lines cross, vertically opposite angles are equal."
    ],
    knowledgeComponents: ["Straight line = 180\xB0", "Around a point = 360\xB0", "Vertically opposite angles are equal"],
    skills: ["Identify applicable angle rule", "Compute unknown angles accurately"],
    observableCompetency: "Find unknown angles using straight-line, point, and vertically opposite angle properties.",
    slpDimensions: ["logical_reasoning", "conceptual_understanding", "procedural_fluency"],
    difficultyVector: D_P5S,
    visual: {
      type: "angle_dial",
      caption: "Spin the ray past 180\xB0 (straight line) all the way to 360\xB0 (full turn around a point).",
      defaultA: 135,
      defaultB: 180,
      defaultC: 360,
      unit: "\xB0"
    },
    workedExample: {
      problem: "Two straight lines cross, forming an angle of 62\xB0. Find the adjacent angle on the straight line and the vertically opposite angle.",
      steps: [
        { title: "Vertically opposite", expression: "Opposite angle = 62\xB0", explanation: "Crossing straight lines make equal opposite angles." },
        { title: "Straight line", expression: "180\xB0 \u2212 62\xB0 = 118\xB0", explanation: "Adjacent angles on one straight line sum to 180\xB0." }
      ],
      finalAnswer: "118\xB0 and 62\xB0"
    },
    guided: [
      {
        id: "p5s_ang_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Three angles lie on a straight line: 48\xB0, 75\xB0, and \u2220x. Find \u2220x in degrees.",
        contextLabel: "Straight line angles",
        canonicalAnswer: "57",
        unit: "\xB0",
        placeholder: "Degrees",
        hints: {
          L0: "What is the total of angles on a straight line?",
          L1: "The total is 180\xB0. First add the two known angles.",
          L2: "Subtract that sum from 180\xB0.",
          L3: "Check that all three angles add back to 180\xB0.",
          L4: "Example: if two angles are 50\xB0 and 60\xB0, the third is 180\xB0 \u2212 110\xB0 = 70\xB0."
        },
        solutionSummary: "180\xB0 \u2212 (48\xB0 + 75\xB0) = 180\xB0 \u2212 123\xB0 = 57\xB0.",
        keyTakeaway: "Add known angles carefully before subtracting from 180\xB0.",
        slpDimensions: ["procedural_fluency", "logical_reasoning"],
        difficulty: { ...D_P5S, steps: 2 }
      },
      {
        id: "p5s_ang_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Angles meeting at a point are 110\xB0, 95\xB0, 80\xB0, and \u2220y. Find \u2220y in degrees.",
        contextLabel: "Angles at a point",
        canonicalAnswer: "75",
        unit: "\xB0",
        placeholder: "Degrees",
        hints: {
          L0: "What is a full turn all the way around a point?",
          L1: "Angles at a point sum to 360\xB0.",
          L2: "Sum the three known angles first, then subtract from 360\xB0.",
          L3: "Verify: all four angles must total 360\xB0.",
          L4: "Example: 360\xB0 \u2212 (100\xB0 + 100\xB0 + 90\xB0) = 70\xB0."
        },
        solutionSummary: "360\xB0 \u2212 (110\xB0 + 95\xB0 + 80\xB0) = 360\xB0 \u2212 285\xB0 = 75\xB0.",
        keyTakeaway: "Straight line uses 180\xB0; full point uses 360\xB0.",
        slpDimensions: ["procedural_fluency"],
        difficulty: { ...D_P5S, steps: 2 }
      }
    ],
    independent: [
      {
        id: "p5s_ang_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Two straight lines intersect. One angle is 128\xB0. What is the size of the angle directly opposite to it (in degrees)?",
        contextLabel: "Vertically opposite",
        canonicalAnswer: "128",
        unit: "\xB0",
        placeholder: "Degrees",
        hints: {
          L0: "Picture an X formed by two straight lines crossing.",
          L1: "Vertically opposite angles are equal, not supplementary.",
          L2: "No subtraction is needed for the opposite angle.",
          L3: "Read the question carefully: opposite, not adjacent.",
          L4: "Example: opposite a 45\xB0 angle is another 45\xB0 angle."
        },
        solutionSummary: "Vertically opposite angles are equal, so it is 128\xB0.",
        keyTakeaway: "Vertically opposite angles formed by straight lines are always equal.",
        slpDimensions: ["conceptual_understanding", "logical_reasoning"],
        difficulty: { ...D_P5S, steps: 1 }
      }
    ],
    transfer: {
      id: "p5s_ang_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "Three equal angles meet at a point together with a right angle (90\xB0). What is the size of each of the three equal angles (in degrees)?",
      contextLabel: "Multi-step point angles",
      canonicalAnswer: "90",
      unit: "\xB0",
      placeholder: "Degrees",
      hints: {
        L0: "Start with the full turn of 360\xB0 around the point.",
        L1: "Subtract the 90\xB0 right angle first.",
        L2: "Divide the remaining angle sum equally by 3.",
        L3: "Verify: 90 + 3 \xD7 your answer = 360.",
        L4: "Example: four equal angles after removing 120\xB0 leave 240\xB0 \xF7 4 = 60\xB0 each."
      },
      solutionSummary: "(360\xB0 \u2212 90\xB0) \xF7 3 = 270\xB0 \xF7 3 = 90\xB0.",
      keyTakeaway: "Remove known angles first, then share the remainder among equal parts.",
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      difficulty: { ...D_P5S, transferDemand: 2 }
    },
    retention: {
      id: "p5s_ang_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "A straight line is split into a right angle (90\xB0), a 38\xB0 angle, and \u2220z. Find \u2220z in degrees.",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "52",
      unit: "\xB0",
      placeholder: "Degrees",
      hints: {
        L0: "The total on a straight line is 180\xB0.",
        L1: "Removing the 90\xB0 right angle leaves 90\xB0 for the other two angles.",
        L2: "Subtract 38\xB0 from 90\xB0.",
        L3: "Check that your answer plus 38\xB0 equals 90\xB0.",
        L4: "Example: 180\xB0 \u2212 90\xB0 \u2212 40\xB0 = 50\xB0."
      },
      solutionSummary: "180\xB0 \u2212 90\xB0 \u2212 38\xB0 = 52\xB0.",
      keyTakeaway: "A right angle on a straight line leaves 90\xB0 for the remaining angles.",
      slpDimensions: ["knowledge_retention", "procedural_fluency"],
      difficulty: { ...D_P5S, steps: 2 }
    },
    misconceptions: [
      { code: "confuse_180_360", title: "Mixing up 180\xB0 and 360\xB0", remediation: "Trace a ruler edge for 180\xB0 (half turn) and spin all the way around for 360\xB0 (full turn)." }
    ],
    parentHomeActivity: {
      title: "Chopsticks X-Angles",
      setting: "Dining table with two chopsticks",
      steps: "Cross two chopsticks to form an X. Ask your child which pairs are equal and which pairs add to 180\xB0."
    }
  }),
  // 7. P5S Geometry: Triangle (p. 42)
  buildSyllabusLesson({
    id: "p5s_triangle_angles",
    code: "P5S-GE-02",
    title: "Triangles: Properties & Angle Sum of 180\xB0",
    level: "P5",
    pathway: "Standard",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Geometry",
    officialTopicId: "moe25_p5s_geo_2",
    officialSyllabusRef: "P5 Standard Geometry 2.1\u20132.3",
    officialPdfPage: 42,
    topic: "Triangle",
    subtopic: "Isosceles, equilateral, right-angled triangles and finding unknown angles",
    estimatedMinutes: 11,
    prerequisites: ["p5s_angles_properties"],
    summary: "Use properties of isosceles, equilateral, and right-angled triangles plus the 180\xB0 angle sum to find unknown angles.",
    conceptSteps: [
      "The three interior angles of any triangle always add up to 180\xB0.",
      "Equilateral triangle: 3 equal sides and 3 equal angles of 60\xB0 each.",
      "Isosceles triangle: 2 equal sides and 2 equal base angles opposite them. Right-angled triangle: one angle is 90\xB0."
    ],
    knowledgeComponents: ["Triangle angle sum = 180\xB0", "Equilateral/isosceles/right-angled properties"],
    skills: ["Classify triangle type from properties", "Calculate missing angles in triangles"],
    observableCompetency: "Find unknown angles using triangle classification properties and the 180\xB0 angle sum rule.",
    slpDimensions: ["conceptual_understanding", "logical_reasoning", "procedural_fluency"],
    difficultyVector: D_P5S,
    visual: {
      type: "angle_dial",
      caption: "All three angles of any triangle unfold onto one straight line (180\xB0).",
      defaultA: 60,
      defaultB: 120,
      defaultC: 180,
      unit: "\xB0"
    },
    workedExample: {
      problem: "In an isosceles triangle, the top (unequal) angle is 40\xB0. Find each equal base angle.",
      steps: [
        { title: "Subtract top angle", expression: "180\xB0 \u2212 40\xB0 = 140\xB0", explanation: "The two base angles share 140\xB0." },
        { title: "Divide by 2", expression: "140\xB0 \xF7 2 = 70\xB0", explanation: "Base angles in an isosceles triangle are equal." }
      ],
      finalAnswer: "70\xB0"
    },
    guided: [
      {
        id: "p5s_tri_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "In a right-angled triangle, one acute angle is 34\xB0. Find the other acute angle (in degrees).",
        contextLabel: "Right-angled triangle",
        canonicalAnswer: "56",
        unit: "\xB0",
        placeholder: "Degrees",
        hints: {
          L0: "One angle is 90\xB0 and all three angles sum to 180\xB0.",
          L1: "The two acute angles together sum to 90\xB0.",
          L2: "Subtract 34\xB0 from 90\xB0.",
          L3: "Verify: 90 + 34 + your answer = 180.",
          L4: "Example: in a right-angled triangle with 40\xB0, the other acute angle is 50\xB0."
        },
        solutionSummary: "180\xB0 \u2212 90\xB0 \u2212 34\xB0 = 56\xB0.",
        keyTakeaway: "In any right-angled triangle, the two acute angles always sum to 90\xB0.",
        slpDimensions: ["procedural_fluency", "conceptual_understanding"],
        difficulty: { ...D_P5S, steps: 2 }
      },
      {
        id: "p5s_tri_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "In an isosceles triangle, each equal base angle is 65\xB0. Find the third angle (in degrees).",
        contextLabel: "Isosceles triangle",
        canonicalAnswer: "50",
        unit: "\xB0",
        placeholder: "Degrees",
        hints: {
          L0: "Remember both base angles are equal.",
          L1: "Double 65\xB0 to get the sum of the two base angles.",
          L2: "Subtract that sum from 180\xB0.",
          L3: "Check: 65 + 65 + your answer must equal 180.",
          L4: "Example: if both base angles are 70\xB0, the top angle is 180\xB0 \u2212 140\xB0 = 40\xB0."
        },
        solutionSummary: "180\xB0 \u2212 (65\xB0 + 65\xB0) = 180\xB0 \u2212 130\xB0 = 50\xB0.",
        keyTakeaway: "Always identify which two angles are opposite the equal sides.",
        slpDimensions: ["logical_reasoning", "procedural_fluency"],
        difficulty: D_P5S
      }
    ],
    independent: [
      {
        id: "p5s_tri_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "The unequal angle of an isosceles triangle is 110\xB0. Find the size of one equal base angle (in degrees).",
        contextLabel: "Obtuse isosceles triangle",
        canonicalAnswer: "35",
        unit: "\xB0",
        placeholder: "Degrees",
        hints: {
          L0: "Can there be two 110\xB0 angles in one triangle? No, because 220\xB0 > 180\xB0.",
          L1: "Subtract 110\xB0 from 180\xB0 to find the sum of the two equal angles.",
          L2: "Divide that remainder by 2.",
          L3: "Both base angles must be acute.",
          L4: "Example: if the unequal angle is 100\xB0, each base angle is (180\xB0 \u2212 100\xB0) \xF7 2 = 40\xB0."
        },
        solutionSummary: "(180\xB0 \u2212 110\xB0) \xF7 2 = 70\xB0 \xF7 2 = 35\xB0.",
        keyTakeaway: "An obtuse angle in an isosceles triangle can never be one of the repeated base angles.",
        slpDimensions: ["logical_reasoning", "conceptual_understanding"],
        difficulty: D_P5S
      }
    ],
    transfer: {
      id: "p5s_tri_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "An equilateral triangle shares a straight line with another angle \u2220w on the outside. Find \u2220w (the exterior angle) in degrees.",
      contextLabel: "Triangle + straight line",
      canonicalAnswer: "120",
      unit: "\xB0",
      placeholder: "Degrees",
      hints: {
        L0: "First recall the size of every angle in an equilateral triangle.",
        L1: "Each interior angle is 60\xB0.",
        L2: "Since the interior angle and \u2220w form a straight line, they sum to 180\xB0.",
        L3: "Subtract the equilateral angle from 180\xB0.",
        L4: "Example: next to a 50\xB0 interior angle on a straight line is 130\xB0."
      },
      solutionSummary: "Equilateral angle = 60\xB0. \u2220w = 180\xB0 \u2212 60\xB0 = 120\xB0.",
      keyTakeaway: "Combine triangle properties with straight-line angles for composite figures.",
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      difficulty: { ...D_P5S, transferDemand: 2 }
    },
    retention: {
      id: "p5s_tri_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "A triangle has angles 44\xB0 and 68\xB0. Find the third angle (in degrees).",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "68",
      unit: "\xB0",
      placeholder: "Degrees",
      hints: {
        L0: "Add the two known angles first.",
        L1: "Subtract their sum from 180\xB0.",
        L2: "Notice afterwards if two angles turn out equal!",
        L3: "Check that all three sum to 180\xB0.",
        L4: "Example: 180\xB0 \u2212 (50\xB0 + 65\xB0) = 65\xB0."
      },
      solutionSummary: "180\xB0 \u2212 (44\xB0 + 68\xB0) = 180\xB0 \u2212 112\xB0 = 68\xB0 (isosceles!).",
      keyTakeaway: "Triangle interior angles always sum to 180\xB0.",
      slpDimensions: ["knowledge_retention", "procedural_fluency"],
      difficulty: { ...D_P5S, steps: 2 }
    },
    misconceptions: [
      { code: "assuming_base_given", title: "Treating any given angle as a base angle", remediation: "Check tick marks on the equal sides; angles opposite equal sides are the equal pair." }
    ],
    parentHomeActivity: {
      title: "Paper Corner Tear",
      setting: "Table with scrap paper and scissors",
      steps: "Tear off the 3 corners of any paper triangle and line them up point-to-point \u2014 they always form a straight 180\xB0 line."
    }
  }),
  // 8. P5S Geometry: Parallelogram, Rhombus and Trapezium (p. 42)
  buildSyllabusLesson({
    id: "p5s_quadrilaterals",
    code: "P5S-GE-03",
    title: "Parallelogram, Rhombus & Trapezium Properties",
    level: "P5",
    pathway: "Standard",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Geometry",
    officialTopicId: "moe25_p5s_geo_3",
    officialSyllabusRef: "P5 Standard Geometry 3.1\u20133.2",
    officialPdfPage: 42,
    topic: "Parallelogram, Rhombus and Trapezium",
    subtopic: "Side/angle properties and finding unknown angles without extra construction lines",
    estimatedMinutes: 12,
    prerequisites: ["p5s_angles_properties", "p4_rect_square_props"],
    summary: "Identify properties of parallelograms, rhombuses, and trapeziums and compute unknown angles using parallel-line pairs summing to 180\xB0.",
    conceptSteps: [
      "Parallelogram: 2 pairs of parallel opposite sides; opposite angles are equal; angles between parallel sides sum to 180\xB0.",
      "Rhombus: a parallelogram with all 4 sides equal (so opposite angles equal, and diagonals divide it into isosceles triangles).",
      "Trapezium: exactly 1 pair of parallel sides; each pair of angles between the parallel sides sums to 180\xB0."
    ],
    knowledgeComponents: ["Parallelogram/rhombus/trapezium properties", "Co-interior angles between parallel lines = 180\xB0"],
    skills: ["Distinguish special quadrilaterals", "Find unknown interior angles"],
    observableCompetency: "Apply properties of parallelograms, rhombuses, and trapeziums to find unknown angles.",
    slpDimensions: ["conceptual_understanding", "logical_reasoning", "procedural_fluency"],
    difficultyVector: D_P5S,
    visual: {
      type: "angle_dial",
      caption: "Angles between two parallel sides always pair up to make 180\xB0.",
      defaultA: 70,
      defaultB: 110,
      defaultC: 180,
      unit: "\xB0"
    },
    workedExample: {
      problem: "ABCD is a parallelogram where \u2220ABC = 115\xB0. Find \u2220BCD and \u2220CDA.",
      steps: [
        { title: "Parallel pair", expression: "\u2220BCD = 180\xB0 \u2212 115\xB0 = 65\xB0", explanation: "AB \u2225 DC so adjacent angles between parallel sides sum to 180\xB0." },
        { title: "Opposite angle", expression: "\u2220CDA = \u2220ABC = 115\xB0", explanation: "Opposite angles in a parallelogram are equal." }
      ],
      finalAnswer: "\u2220BCD = 65\xB0, \u2220CDA = 115\xB0"
    },
    guided: [
      {
        id: "p5s_quad_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "In parallelogram PQRS, \u2220P = 72\xB0. Find \u2220Q (adjacent to \u2220P between parallel sides) in degrees.",
        contextLabel: "Parallelogram adjacent angle",
        canonicalAnswer: "108",
        unit: "\xB0",
        placeholder: "Degrees",
        hints: {
          L0: "Adjacent angles between two parallel sides of a parallelogram sum to 180\xB0.",
          L1: "Subtract \u2220P from 180\xB0.",
          L2: "Check that \u2220P and \u2220Q add up to a straight angle.",
          L3: "Your answer should be an obtuse angle.",
          L4: "Example: if \u2220P = 65\xB0, then \u2220Q = 180\xB0 \u2212 65\xB0 = 115\xB0."
        },
        solutionSummary: "180\xB0 \u2212 72\xB0 = 108\xB0.",
        keyTakeaway: "Opposite angles are equal; consecutive angles sum to 180\xB0.",
        slpDimensions: ["logical_reasoning", "procedural_fluency"],
        difficulty: { ...D_P5S, steps: 1 }
      },
      {
        id: "p5s_quad_g2",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "Which statement is ALWAYS true of a rhombus but NOT necessarily of a parallelogram?",
        contextLabel: "Comparing quadrilaterals",
        canonicalAnswer: "c",
        options: [
          { id: "a", label: "Opposite sides are parallel", misconceptionCode: "shared_property", misconceptionSummary: "Picked a property shared by both shapes.", tutorNote: "Both parallelograms and rhombuses have opposite sides parallel." },
          { id: "b", label: "Opposite angles are equal", misconceptionCode: "shared_property", misconceptionSummary: "Picked a property shared by both shapes.", tutorNote: "Both parallelograms and rhombuses have equal opposite angles." },
          { id: "c", label: "All four sides are equal in length", isCorrect: true, tutorNote: "A rhombus must have 4 equal sides; a general parallelogram only has equal opposite sides." }
        ],
        hints: {
          L0: "Think about how a square compares to a rectangle \u2014 rhombus compares to parallelogram the same way.",
          L1: "Which property talks about the lengths of all four sides?",
          L2: "Check each option against a long, slanted parallelogram.",
          L3: "Two options hold for every parallelogram.",
          L4: "Example: a tilted rectangle-like shape is a parallelogram, not a rhombus."
        },
        solutionSummary: "All four sides are equal in every rhombus.",
        keyTakeaway: "Every rhombus is a special parallelogram with four equal sides.",
        slpDimensions: ["conceptual_understanding"],
        difficulty: { ...D_P5S, steps: 1 }
      }
    ],
    independent: [
      {
        id: "p5s_quad_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "In trapezium WXYZ, WX \u2225 ZY. If \u2220W = 124\xB0, find \u2220Z (between the parallel sides on the same non-parallel leg) in degrees.",
        contextLabel: "Trapezium co-interior angle",
        canonicalAnswer: "56",
        unit: "\xB0",
        placeholder: "Degrees",
        hints: {
          L0: "Angles along the same leg between parallel sides WX and ZY add up to 180\xB0.",
          L1: "Subtract \u2220W from 180\xB0.",
          L2: "Do not assume opposite angles are equal in a trapezium!",
          L3: "Verify: 124 + your answer = 180.",
          L4: "Example: in a trapezium with top angle 110\xB0 between parallel lines, the bottom angle is 70\xB0."
        },
        solutionSummary: "180\xB0 \u2212 124\xB0 = 56\xB0.",
        keyTakeaway: "In a trapezium, pair angles strictly between the parallel sides.",
        slpDimensions: ["logical_reasoning", "procedural_fluency"],
        difficulty: D_P5S
      }
    ],
    transfer: {
      id: "p5s_quad_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "Diagonal AC splits rhombus ABCD into two congruent isosceles triangles. If \u2220ABC = 104\xB0, find \u2220BAC in degrees.",
      contextLabel: "Rhombus + isosceles triangle",
      canonicalAnswer: "38",
      unit: "\xB0",
      placeholder: "Degrees",
      hints: {
        L0: "All 4 sides of a rhombus are equal, so triangle ABC has AB = BC.",
        L1: "That makes triangle ABC an isosceles triangle with unequal angle 104\xB0.",
        L2: "Subtract 104\xB0 from 180\xB0 and divide equally between the two base angles.",
        L3: "Check: 104 + 2 \xD7 your answer = 180.",
        L4: "Example: if \u2220ABC = 100\xB0, then \u2220BAC = (180\xB0 \u2212 100\xB0) \xF7 2 = 40\xB0."
      },
      solutionSummary: "Since AB = BC, \u2220BAC = (180\xB0 \u2212 104\xB0) \xF7 2 = 76\xB0 \xF7 2 = 38\xB0.",
      keyTakeaway: "A diagonal across a rhombus creates two isosceles triangles.",
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      difficulty: { ...D_P5S, transferDemand: 2 }
    },
    retention: {
      id: "p5s_quad_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "In parallelogram EFGH, \u2220E = 58\xB0. Find the opposite angle \u2220G in degrees.",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "58",
      unit: "\xB0",
      placeholder: "Degrees",
      hints: {
        L0: "Are \u2220E and \u2220G opposite each other or next to each other?",
        L1: "In E-F-G-H order, E and G are opposite corners.",
        L2: "Opposite angles in a parallelogram are equal.",
        L3: "No subtraction is needed here.",
        L4: "Example: opposite a 62\xB0 angle in a parallelogram is 62\xB0."
      },
      solutionSummary: "Opposite angles in a parallelogram are equal, so \u2220G = 58\xB0.",
      keyTakeaway: "Always sketch letters A-B-C-D in order around the shape before solving.",
      slpDimensions: ["knowledge_retention", "conceptual_understanding"],
      difficulty: { ...D_P5S, steps: 1 }
    },
    misconceptions: [
      { code: "trapezium_opp_equal", title: "Assuming opposite angles are equal in a trapezium", remediation: "Only parallelograms and rhombuses have equal opposite angles; trapeziums only guarantee co-interior 180\xB0 pairs between the parallel edges." }
    ],
    parentHomeActivity: {
      title: "Shape Hunt Around Home",
      setting: "Looking at floor tiles, HDB grilles, or bags",
      steps: "Spot slanted four-sided shapes and decide if they have 1 pair of parallel sides (trapezium) or 2 pairs (parallelogram)."
    }
  })
];

// server/data/syllabusBatches/p5Foundation.ts
var D_P5F = {
  numberComplexity: 2,
  steps: 1,
  abstraction: 2,
  representation: 2,
  contextFamiliarity: 1,
  reasoningDemand: 2,
  languageLoad: 1,
  scaffolding: 2,
  transferDemand: 1
};
var BATCH_P5_FOUNDATION_LESSONS = [
  // 1. P5F Whole Numbers: Numbers up to 10 million (p. 45)
  buildSyllabusLesson({
    id: "p5f_numbers_10m",
    code: "P5F-WN-01",
    title: "Large Numbers, Comparing & Rounding (\u2248)",
    level: "P5",
    pathway: "Foundation",
    strand: "Whole Numbers",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Whole Numbers",
    officialTopicId: "moe25_p5f_wn_1",
    officialSyllabusRef: "P5 Foundation Whole Numbers 1.1\u20131.5",
    officialPdfPage: 45,
    topic: "Numbers up to 10 million",
    subtopic: "Reading/writing up to 10M; comparing \u2264100 000; rounding to 10, 100, 1000; patterns and \u2248",
    estimatedMinutes: 10,
    prerequisites: ["p3_numbers_10000"],
    summary: "Read and write large numbers up to 10 million, compare numbers up to 100 000, and round to the nearest 10, 100, or 1000 using \u2248.",
    conceptSteps: [
      "Group digits in threes from the right (millions | thousands | ones) to read large numbers clearly.",
      "To round to the nearest 10, 100, or 1000, look at the digit just to the right: 5 or more rounds up; 4 or less stays down.",
      "Use the \u2248 symbol to show an approximate rounded value."
    ],
    knowledgeComponents: ["Numerals and words up to 10 million", "Comparing up to 100 000", "Rounding to 10/100/1000", "Use of \u2248"],
    skills: ["Write numbers in numerals", "Round whole numbers accurately", "Continue number patterns"],
    observableCompetency: "Read, compare, extend patterns, and round whole numbers within Foundation scope.",
    slpDimensions: ["conceptual_understanding", "representation_skills", "procedural_fluency"],
    difficultyVector: D_P5F,
    visual: {
      type: "place_value",
      caption: "Use place-value columns to compare left-to-right and spot the rounding digit.",
      defaultA: 3,
      defaultB: 6,
      defaultC: 4,
      unit: "place value"
    },
    workedExample: {
      problem: "Round 47 620 to the nearest thousand.",
      steps: [
        { title: "Underline thousands", expression: "4[7] 620", explanation: "The thousands digit is 7." },
        { title: "Check hundreds digit", expression: "6 \u2265 5 \u2192 round up", explanation: "620 is closer to 1 000 than to 0." },
        { title: "Write rounded value", expression: "47 620 \u2248 48 000", explanation: "Replace digits after thousands with zeros." }
      ],
      finalAnswer: "48 000"
    },
    guided: [
      {
        id: "p5f_n10m_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Round 3 482 to the nearest hundred.",
        contextLabel: "Rounding to 100",
        canonicalAnswer: "3500",
        placeholder: "Nearest hundred",
        hints: {
          L0: "Look at the tens digit to decide whether to round up or down.",
          L1: "The hundreds digit is 4 and the tens digit is 8.",
          L2: "Since 8 is 5 or more, round the hundreds place up by 1.",
          L3: "Replace the tens and ones digits with zeros.",
          L4: "Example: 2 371 rounded to the nearest hundred is 2 400."
        },
        solutionSummary: "Tens digit is 8 (\u22655), so 3 482 \u2248 3 500.",
        keyTakeaway: "Always check the digit immediately to the right of the target place.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P5F
      },
      {
        id: "p5f_n10m_g2",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "Which number is the SMALLEST?",
        contextLabel: "Comparing numbers",
        canonicalAnswer: "a",
        options: [
          { id: "a", label: "64 890", isCorrect: true, tutorNote: "64 thousands is smaller than 68 thousands." },
          { id: "b", label: "68 090", misconceptionCode: "ignored_thousands_digit", misconceptionSummary: "Looked only at the trailing digits.", tutorNote: "Compare left to right: 8 thousands is larger than 4 thousands." },
          { id: "c", label: "68 100", misconceptionCode: "ignored_thousands_digit", misconceptionSummary: "Chose the largest number instead.", tutorNote: "Check the question asks for the smallest number." }
        ],
        hints: {
          L0: "Line up the digits by place value and read from the left.",
          L1: "All three start with 6 ten-thousands, so compare the thousands digit next.",
          L2: "Compare 4 thousands with 8 thousands.",
          L3: "Pick the number with the smallest thousands digit.",
          L4: "Example: between 52 900 and 55 100, 52 900 is smaller."
        },
        solutionSummary: "64 890 < 68 090 < 68 100.",
        keyTakeaway: "Compare digits from the leftmost column first.",
        slpDimensions: ["logical_reasoning"],
        difficulty: D_P5F
      }
    ],
    independent: [
      {
        id: "p5f_n10m_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: 'Write "two million, fifty thousand" in numerals (no spaces).',
        contextLabel: "Millions notation",
        canonicalAnswer: "2050000",
        placeholder: "Digits only",
        hints: {
          L0: "Split into three periods: millions, thousands, and ones.",
          L1: "Each period after millions holds 3 digits.",
          L2: "Use a leading zero for fifty in the thousands group and three zeros in the ones group.",
          L3: "Your answer will have 7 digits.",
          L4: 'Example: "three million, forty thousand" is 3040000.'
        },
        solutionSummary: "2 | 050 | 000 \u2192 2 050 000.",
        keyTakeaway: "Keep three digits in both the thousands and ones periods.",
        slpDimensions: ["representation_skills"],
        difficulty: D_P5F
      }
    ],
    transfer: {
      id: "p5f_n10m_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A school hall seats 1 249 students. Round this seating count to the nearest ten.",
      contextLabel: "Estimating attendance",
      canonicalAnswer: "1250",
      placeholder: "Nearest ten",
      hints: {
        L0: "Identify the tens digit and the ones digit.",
        L1: "The ones digit is 9, which rounds up.",
        L2: "Increase the tens digit by 1 and put 0 in the ones place.",
        L3: "The thousands and hundreds digits stay the same.",
        L4: "Example: 1 328 rounded to the nearest ten is 1 330."
      },
      solutionSummary: "Ones digit 9 \u2265 5, so 1 249 \u2248 1 250.",
      keyTakeaway: "Rounding to the nearest ten changes only the tens and ones places unless it carries.",
      slpDimensions: ["transfer_of_learning", "procedural_fluency"],
      difficulty: D_P5F
    },
    retention: {
      id: "p5f_n10m_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Find the next number in the pattern: 15 000, 16 000, 17 000, ___.",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "18000",
      placeholder: "Next number",
      hints: {
        L0: "Check how much is added each time.",
        L1: "Each term goes up by 1 000.",
        L2: "Increase the thousands digit by 1.",
        L3: "Keep the trailing three zeros.",
        L4: "Example: after 24 000, 25 000 comes 26 000."
      },
      solutionSummary: "17 000 + 1 000 = 18 000.",
      keyTakeaway: "Check the constant jump between neighbouring terms.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P5F
    },
    misconceptions: [
      { code: "ignored_thousands_digit", title: "Rounding or comparing the wrong column", remediation: "Box the target place-value column and draw an arrow to its right neighbour." }
    ],
    parentHomeActivity: {
      title: "Grocery Bill Rounding",
      setting: "Everyday supermarket receipt",
      steps: "Pick a whole-dollar total like 48 or 124 and practise rounding to the nearest 10 or 100 together."
    }
  }),
  // 2. P5F Whole Numbers: Four Operations (p. 45)
  buildSyllabusLesson({
    id: "p5f_four_ops",
    code: "P5F-WN-02",
    title: "Four Operations, \xD7/\xF7 10/100/1000 & Brackets",
    level: "P5",
    pathway: "Foundation",
    strand: "Whole Numbers",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Whole Numbers",
    officialTopicId: "moe25_p5f_wn_2",
    officialSyllabusRef: "P5 Foundation Whole Numbers 2.1\u20132.6",
    officialPdfPage: 45,
    topic: "Four Operations",
    subtopic: "3-digit \xB1, 2\xD71 \xD7/\xF7, \xD7/\xF7 10/100/1000 (no calculator), order of ops, and brackets",
    estimatedMinutes: 11,
    prerequisites: ["p3_add_sub_4digit"],
    summary: "Practise 3-digit addition/subtraction, 2-digit by 1-digit \xD7/\xF7, powers of 10, and order of operations with brackets without a calculator.",
    conceptSteps: [
      "Always solve inside brackets first.",
      "Next do multiplication and division from left to right.",
      "Finish with addition and subtraction from left to right."
    ],
    knowledgeComponents: ["3-digit \xB1 algorithms", "2\xD71 \xD7/\xF7 algorithms", "\xD7/\xF7 by 10/100/1000", "Brackets and order of ops"],
    skills: ["Compute without a calculator", "Follow operation priority"],
    observableCompetency: "Solve Foundation whole-number operations accurately using brackets and powers of 10.",
    slpDimensions: ["procedural_fluency", "conceptual_understanding"],
    difficultyVector: D_P5F,
    visual: {
      type: "number_bond",
      caption: "Treat the bracketed pair as one neat number first.",
      defaultA: 6,
      defaultB: 4,
      defaultC: 10,
      unit: "units"
    },
    workedExample: {
      problem: "Evaluate without a calculator: 25 + (12 \u2212 7) \xD7 4",
      steps: [
        { title: "Brackets first", expression: "12 \u2212 7 = 5", explanation: "Rewrite: 25 + 5 \xD7 4." },
        { title: "Multiply next", expression: "5 \xD7 4 = 20", explanation: "Multiplication comes before addition." },
        { title: "Add last", expression: "25 + 20 = 45", explanation: "Final value." }
      ],
      finalAnswer: "45"
    },
    guided: [
      {
        id: "p5f_ops_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Find 46 \xD7 100 without a calculator.",
        contextLabel: "Multiplying by 100",
        canonicalAnswer: "4600",
        placeholder: "Enter answer",
        hints: {
          L0: "How many zeros are in 100?",
          L1: "Each digit shifts two places to the left.",
          L2: "Attach two zeros to the end of 46.",
          L3: "Check: 46 hundreds.",
          L4: "Example: 32 \xD7 100 = 3 200."
        },
        solutionSummary: "46 \xD7 100 = 4 600.",
        keyTakeaway: "Multiplying a whole number by 100 shifts digits two places left.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P5F
      },
      {
        id: "p5f_ops_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Evaluate: 14 + 3 \xD7 5.",
        contextLabel: "Order of operations",
        canonicalAnswer: "29",
        placeholder: "Enter answer",
        hints: {
          L0: "Do you add first or multiply first?",
          L1: "Multiplication comes before addition.",
          L2: "Find the product of 3 and 5 first, then add 14.",
          L3: "Do not start with 14 + 3.",
          L4: "Example: 10 + 4 \xD7 3 = 10 + 12 = 22."
        },
        solutionSummary: "3 \xD7 5 = 15; 14 + 15 = 29.",
        keyTakeaway: "\xD7 and \xF7 always come before + and \u2212 unless brackets say otherwise.",
        slpDimensions: ["conceptual_understanding", "procedural_fluency"],
        difficulty: D_P5F
      }
    ],
    independent: [
      {
        id: "p5f_ops_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Work out 84 \xF7 4 without a calculator.",
        contextLabel: "2-digit \xF7 1-digit",
        canonicalAnswer: "21",
        placeholder: "Quotient",
        hints: {
          L0: "Split 84 into tens (80) and ones (4).",
          L1: "Divide 80 by 4 and divide 4 by 4.",
          L2: "Add the two partial quotients together.",
          L3: "Check by multiplying your answer by 4.",
          L4: "Example: 63 \xF7 3 = (60 \xF7 3) + (3 \xF7 3) = 21."
        },
        solutionSummary: "80 \xF7 4 = 20; 4 \xF7 4 = 1; 20 + 1 = 21.",
        keyTakeaway: "Breaking into tens and ones makes 2-digit division easy.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P5F
      }
    ],
    transfer: {
      id: "p5f_ops_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "Siti buys 3 notebooks at $4 each and a pencil case for $7. How much does she spend in total?",
      contextLabel: "Shopping total",
      canonicalAnswer: "19",
      unit: "$",
      placeholder: "Total dollars",
      hints: {
        L0: "Write the number sentence: 3 \xD7 4 + 7.",
        L1: "Find the cost of the 3 notebooks first.",
        L2: "Then add the cost of the pencil case.",
        L3: "Check your total makes sense for a stationery shop.",
        L4: "Example: 2 books at $5 plus a $3 pen = 10 + 3 = $13."
      },
      solutionSummary: "3 \xD7 $4 + $7 = $12 + $7 = $19.",
      keyTakeaway: "Real-life shopping totals naturally follow multiply-then-add order.",
      slpDimensions: ["transfer_of_learning", "problem_interpretation"],
      difficulty: { ...D_P5F, steps: 2 }
    },
    retention: {
      id: "p5f_ops_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Evaluate: (9 + 6) \xF7 3.",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "5",
      placeholder: "Enter answer",
      hints: {
        L0: "Solve inside the brackets first.",
        L1: "Add 9 and 6 together.",
        L2: "Now divide that sum by 3.",
        L3: "Think: 3 times what number gives that sum?",
        L4: "Example: (8 + 4) \xF7 2 = 12 \xF7 2 = 6."
      },
      solutionSummary: "15 \xF7 3 = 5.",
      keyTakeaway: "Brackets tell you what must be computed first.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P5F
    },
    misconceptions: [
      { code: "add_before_mult", title: "Adding before multiplying", remediation: "Put invisible boxes around multiplication/division terms before adding or subtracting." }
    ],
    parentHomeActivity: {
      title: "Quick Shop Total",
      setting: "Convenience store or hawker centre",
      steps: "Ask your child to figure out the total of 2 drinks plus 1 snack in their head before checking the receipt."
    }
  }),
  // 3. P5F Fractions: Concepts of Fractions (p. 45)
  buildSyllabusLesson({
    id: "p5f_frac_concepts",
    code: "P5F-FR-01",
    title: "Fractions as Part of a Whole & Part of a Set",
    level: "P5",
    pathway: "Foundation",
    strand: "Fractions & Decimals",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Fractions",
    officialTopicId: "moe25_p5f_frac_1",
    officialSyllabusRef: "P5 Foundation Fractions 1.1\u20131.2",
    officialPdfPage: 45,
    topic: "Concepts of Fractions",
    subtopic: "Understanding fraction as part of a whole and part of a set",
    estimatedMinutes: 9,
    prerequisites: ["p2_fraction_parts"],
    summary: "Model fractions visually as equal parts of one whole or as a fractional count of a set of objects.",
    conceptSteps: [
      "The denominator tells how many equal parts make the whole (or equal groups make the set).",
      "The numerator tells how many equal parts or groups are counted.",
      "To find a fraction of a set (e.g., 2/3 of 12), divide the total by the denominator first, then multiply by the numerator."
    ],
    knowledgeComponents: ["Part of a whole", "Part of a set", "Equal-group division"],
    skills: ["Write fraction of shaded/selected items", "Compute fraction of a whole-number set"],
    observableCompetency: "Identify and compute fractions of both a single whole and a set of objects.",
    slpDimensions: ["conceptual_understanding", "representation_skills"],
    difficultyVector: D_P5F,
    visual: {
      type: "fraction_strips",
      caption: "Denominator = total equal parts; numerator = shaded parts selected.",
      defaultA: 2,
      defaultB: 5,
      defaultC: 10,
      unit: "parts"
    },
    workedExample: {
      problem: "What is 2/3 of 15 marbles?",
      steps: [
        { title: "1 unit (1/3)", expression: "15 \xF7 3 = 5", explanation: "Split 15 marbles into 3 equal groups." },
        { title: "2 units (2/3)", expression: "5 \xD7 2 = 10", explanation: "Take 2 of those equal groups." }
      ],
      finalAnswer: "10 marbles"
    },
    guided: [
      {
        id: "p5f_fc_g1",
        purpose: "guided_practice",
        interaction: "fraction_input",
        prompt: "In a basket of 8 fruits, 3 are apples and 5 are oranges. What fraction of the fruits are apples?",
        contextLabel: "Fraction of a set",
        canonicalAnswer: "3/8",
        placeholder: "a/b",
        hints: {
          L0: "Count the total number of fruits for the bottom number (denominator).",
          L1: "The apples count goes on top (numerator).",
          L2: "Do not use the number of oranges as the denominator!",
          L3: "Write apples over total fruits.",
          L4: "Example: 2 red pens out of 7 pens gives 2/7."
        },
        solutionSummary: "3 out of 8 total fruits are apples \u2192 3/8.",
        keyTakeaway: "Denominator is always the total, never the leftover part.",
        slpDimensions: ["conceptual_understanding", "representation_skills"],
        difficulty: D_P5F
      },
      {
        id: "p5f_fc_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Find 3/4 of 20 stickers.",
        contextLabel: "Computing part of a set",
        canonicalAnswer: "15",
        unit: "stickers",
        placeholder: "Number of stickers",
        hints: {
          L0: "First divide 20 into 4 equal groups to find 1/4.",
          L1: "One quarter of 20 is 5.",
          L2: "Multiply that 1-group size by 3.",
          L3: "Your answer must be smaller than 20.",
          L4: "Example: 3/4 of 16 is (16 \xF7 4) \xD7 3 = 12."
        },
        solutionSummary: "1/4 of 20 = 5; 3/4 of 20 = 5 \xD7 3 = 15 stickers.",
        keyTakeaway: "Divide by bottom (denominator), then multiply by top (numerator).",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P5F
      }
    ],
    independent: [
      {
        id: "p5f_fc_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Find 2/5 of 25 sweets.",
        contextLabel: "Fraction of a set",
        canonicalAnswer: "10",
        unit: "sweets",
        placeholder: "Number of sweets",
        hints: {
          L0: "Split 25 into 5 equal groups first.",
          L1: "25 \xF7 5 gives 1 fifth.",
          L2: "Take 2 of those groups.",
          L3: "Double the size of 1 group.",
          L4: "Example: 2/5 of 20 = 4 \xD7 2 = 8."
        },
        solutionSummary: "25 \xF7 5 = 5; 5 \xD7 2 = 10 sweets.",
        keyTakeaway: "Find 1 unit first before scaling up to multiple units.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P5F
      }
    ],
    transfer: {
      id: "p5f_fc_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A box holds 18 cupcakes. 1/3 of them are chocolate and the rest are vanilla. How many vanilla cupcakes are there?",
      contextLabel: "Remaining fraction of a set",
      canonicalAnswer: "12",
      unit: "cupcakes",
      placeholder: "Vanilla cupcakes",
      hints: {
        L0: "Find how many chocolate cupcakes there are first.",
        L1: "1/3 of 18 is 18 \xF7 3.",
        L2: "Subtract the chocolate cupcakes from the total 18.",
        L3: "Check: chocolate + vanilla = 18.",
        L4: "Example: if 1/3 of 15 are chocolate (5), then 10 are vanilla."
      },
      solutionSummary: "Chocolate = 18 \xF7 3 = 6. Vanilla = 18 \u2212 6 = 12 cupcakes.",
      keyTakeaway: "Always check whether the question asks for the given part or the remaining part.",
      slpDimensions: ["transfer_of_learning", "problem_interpretation"],
      difficulty: { ...D_P5F, steps: 2 }
    },
    retention: {
      id: "p5f_fc_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Find 1/4 of 16.",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "4",
      placeholder: "Enter answer",
      hints: {
        L0: "One quarter means dividing into 4 equal groups.",
        L1: "Compute 16 \xF7 4.",
        L2: "Think: 4 times what gives 16?",
        L3: "Find the single-group size.",
        L4: "Example: 1/4 of 12 is 3."
      },
      solutionSummary: "16 \xF7 4 = 4.",
      keyTakeaway: "Unit fraction 1/n of a number simply means divide by n.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P5F
    },
    misconceptions: [
      { code: "part_to_part_denom", title: "Using the other part as the denominator", remediation: "Always count ALL items together before writing the denominator." }
    ],
    parentHomeActivity: {
      title: "Sharing Grapes",
      setting: "Fruit bowl snack",
      steps: "Count 12 grapes and ask your child to show 1/3 and 2/3 by grouping them on a plate."
    }
  }),
  // 4. P5F Fractions: Equivalent Fractions (p. 45)
  buildSyllabusLesson({
    id: "p5f_equiv_frac",
    code: "P5F-FR-02",
    title: "Equivalent Fractions, Simplest Form & Comparing",
    level: "P5",
    pathway: "Foundation",
    strand: "Fractions & Decimals",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Fractions",
    officialTopicId: "moe25_p5f_frac_2",
    officialSyllabusRef: "P5 Foundation Fractions 2.1\u20132.4",
    officialPdfPage: 45,
    topic: "Equivalent Fractions",
    subtopic: "Equivalent fractions, simplest form, and comparing unlike fractions (denom \u2264 12)",
    estimatedMinutes: 10,
    prerequisites: ["p5f_frac_concepts"],
    summary: "Build equivalent fractions, simplify fractions to lowest terms, and compare unlike fractions with denominators up to 12.",
    conceptSteps: [
      "Multiply or divide both numerator and denominator by the same non-zero number to make an equivalent fraction.",
      "A fraction is in its simplest form when only 1 divides both top and bottom evenly.",
      "To compare unlike fractions, first rewrite them with a common denominator."
    ],
    knowledgeComponents: ["Equivalent fraction scaling", "Simplest form", "Comparing unlike fractions \u2264 12"],
    skills: ["Find missing numerator/denominator", "Simplify fractions", "Compare fractions accurately"],
    observableCompetency: "Generate equivalent fractions, simplify, and compare unlike fractions with denominators up to 12.",
    slpDimensions: ["conceptual_understanding", "representation_skills", "procedural_fluency"],
    difficultyVector: D_P5F,
    visual: {
      type: "fraction_strips",
      caption: "Align two strips to see when different denominators represent the exact same length.",
      defaultA: 1,
      defaultB: 2,
      defaultC: 6,
      unit: "whole"
    },
    workedExample: {
      problem: "Write 6/8 in its simplest form and compare it with 2/4.",
      steps: [
        { title: "Divide by 2", expression: "6 \xF7 2 = 3; 8 \xF7 2 = 4 \u2192 3/4", explanation: "Only 1 divides both 3 and 4." },
        { title: "Compare", expression: "2/4 < 3/4", explanation: "With matching denominator 4, compare numerators." }
      ],
      finalAnswer: "3/4 (greater than 2/4)"
    },
    guided: [
      {
        id: "p5f_ef_g1",
        purpose: "guided_practice",
        interaction: "fraction_input",
        prompt: "Write 4/10 in its simplest form.",
        contextLabel: "Simplifying fraction",
        canonicalAnswer: "2/5",
        requireSimplified: true,
        placeholder: "a/b",
        hints: {
          L0: "Both 4 and 10 are even numbers.",
          L1: "Divide both top and bottom by 2.",
          L2: "Check if any number greater than 1 still divides both parts.",
          L3: "Your answer has denominator 5.",
          L4: "Example: 6/10 simplifies to 3/5."
        },
        solutionSummary: "4 \xF7 2 = 2 and 10 \xF7 2 = 5 \u2192 2/5.",
        keyTakeaway: "Always divide both numerator and denominator by the same factor.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P5F
      },
      {
        id: "p5f_ef_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Fill in the missing numerator: 2/3 = ___ / 12.",
        contextLabel: "Equivalent numerator",
        canonicalAnswer: "8",
        placeholder: "Numerator",
        hints: {
          L0: "How did the denominator change from 3 to 12?",
          L1: "3 \xD7 4 = 12.",
          L2: "Multiply the numerator by the same factor of 4.",
          L3: "Keep the fraction value equal.",
          L4: "Example: 1/3 = 4/12 because both parts are multiplied by 4."
        },
        solutionSummary: "2 \xD7 4 = 8, so 2/3 = 8/12.",
        keyTakeaway: "What you multiply on the bottom, multiply on the top.",
        slpDimensions: ["representation_skills", "procedural_fluency"],
        difficulty: D_P5F
      }
    ],
    independent: [
      {
        id: "p5f_ef_i1",
        purpose: "independent_check",
        interaction: "single_choice",
        prompt: "Which fraction is GREATER: 2/3 or 5/9?",
        contextLabel: "Comparing unlike fractions",
        canonicalAnswer: "a",
        options: [
          { id: "a", label: "2/3", isCorrect: true, tutorNote: "2/3 = 6/9, which is greater than 5/9." },
          { id: "b", label: "5/9", misconceptionCode: "bigger_denom_wins", misconceptionSummary: "Picked the fraction with larger digits.", tutorNote: "Convert 2/3 into ninths first to compare fairly." },
          { id: "c", label: "They are equal", misconceptionCode: "guess_equal", misconceptionSummary: "Thought both look close.", tutorNote: "Compare 6/9 and 5/9 \u2014 they differ by 1/9." }
        ],
        hints: {
          L0: "Convert 2/3 so it has denominator 9.",
          L1: "Multiply top and bottom of 2/3 by 3.",
          L2: "Now compare the numerators over 9.",
          L3: "Which is bigger: 6 ninths or 5 ninths?",
          L4: "Example: 1/2 = 4/8, which is greater than 3/8."
        },
        solutionSummary: "2/3 = 6/9 > 5/9, so 2/3 is greater.",
        keyTakeaway: "Always make denominators equal before comparing numerators.",
        slpDimensions: ["logical_reasoning", "representation_skills"],
        difficulty: D_P5F
      }
    ],
    transfer: {
      id: "p5f_ef_t1",
      purpose: "transfer",
      interaction: "fraction_input",
      prompt: "Ravi ate 6 out of 12 slices of a cake. Write the fraction of cake he ate in its simplest form.",
      contextLabel: "Simplest form in context",
      canonicalAnswer: "1/2",
      requireSimplified: true,
      placeholder: "a/b",
      hints: {
        L0: "Write the starting fraction: 6 over 12.",
        L1: "Find the largest number that divides both 6 and 12.",
        L2: "Divide both top and bottom by 6.",
        L3: "Is 6 half of 12?",
        L4: "Example: 4 out of 8 slices simplifies to 1/2."
      },
      solutionSummary: "6/12 = 1/2.",
      keyTakeaway: "Dividing by the greatest common factor simplifies in one step.",
      slpDimensions: ["transfer_of_learning"],
      difficulty: D_P5F
    },
    retention: {
      id: "p5f_ef_r1",
      purpose: "retention_check",
      interaction: "fraction_input",
      prompt: "Write 8/12 in its simplest form.",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "2/3",
      requireSimplified: true,
      placeholder: "a/b",
      hints: {
        L0: "Both 8 and 12 are divisible by 4.",
        L1: "Divide top and bottom by 4.",
        L2: "Check that the resulting top and bottom share only factor 1.",
        L3: "Notice 8 is two-thirds of 12.",
        L4: "Example: 4/12 simplifies to 1/3."
      },
      solutionSummary: "8 \xF7 4 = 2 and 12 \xF7 4 = 3 \u2192 2/3.",
      keyTakeaway: "Double-check your simplified fraction cannot be divided any further.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P5F
    },
    misconceptions: [
      { code: "bigger_denom_wins", title: "Assuming bigger denominator means bigger fraction", remediation: "Show fraction strips for 1/3 vs 1/9 \u2014 more slices means each slice is smaller." }
    ],
    parentHomeActivity: {
      title: "Folding Paper Strips",
      setting: "Desk with scrap paper",
      steps: "Fold one strip into halves and another into quarters to show 1/2 lines up exactly with 2/4."
    }
  }),
  // 5. P5F Fractions: Mixed Numbers and Improper Fractions (p. 45)
  buildSyllabusLesson({
    id: "p5f_mixed_improper",
    code: "P5F-FR-03",
    title: "Mixed Numbers & Improper Fractions",
    level: "P5",
    pathway: "Foundation",
    strand: "Fractions & Decimals",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Fractions",
    officialTopicId: "moe25_p5f_frac_3",
    officialSyllabusRef: "P5 Foundation Fractions 3.1",
    officialPdfPage: 45,
    topic: "Mixed Numbers and Improper Fractions",
    subtopic: "Converting between mixed numbers and improper fractions",
    estimatedMinutes: 9,
    prerequisites: ["p5f_equiv_frac"],
    summary: "Convert confidently between mixed numbers (wholes + fraction) and improper fractions (numerator \u2265 denominator).",
    conceptSteps: [
      "A mixed number combines a whole number and a proper fraction (like 1 1/4).",
      "An improper fraction has a numerator greater than or equal to the denominator (like 5/4).",
      "Mixed \u2192 improper: (whole \xD7 denominator + numerator) / denominator. Improper \u2192 mixed: divide top by bottom."
    ],
    knowledgeComponents: ["Mixed number meaning", "Improper fraction meaning", "Two-way conversion"],
    skills: ["Convert mixed numbers to improper fractions", "Convert improper fractions to mixed numbers"],
    observableCompetency: "Translate cleanly between mixed numbers and improper fractions.",
    slpDimensions: ["representation_skills", "procedural_fluency"],
    difficultyVector: D_P5F,
    visual: {
      type: "fraction_strips",
      caption: "Count total equal parts across all strips to turn wholes into an improper fraction.",
      defaultA: 3,
      defaultB: 4,
      defaultC: 4,
      unit: "wholes"
    },
    workedExample: {
      problem: "Convert 2 1/3 into an improper fraction.",
      steps: [
        { title: "Wholes into thirds", expression: "2 \xD7 3 = 6 thirds", explanation: "Each whole holds 3 thirds." },
        { title: "Add remaining third", expression: "6 + 1 = 7 thirds \u2192 7/3", explanation: "Denominator stays 3." }
      ],
      finalAnswer: "7/3"
    },
    guided: [
      {
        id: "p5f_mi_g1",
        purpose: "guided_practice",
        interaction: "fraction_input",
        prompt: "Write 1 3/4 as an improper fraction.",
        contextLabel: "Mixed to improper",
        canonicalAnswer: "7/4",
        placeholder: "a/b",
        hints: {
          L0: "How many quarters are inside 1 whole?",
          L1: "1 whole = 4/4.",
          L2: "Add the extra 3 quarters to get total quarters.",
          L3: "Keep 4 as the denominator.",
          L4: "Example: 1 2/5 = 5/5 + 2/5 = 7/5."
        },
        solutionSummary: "1 \xD7 4 + 3 = 7 \u2192 7/4.",
        keyTakeaway: "Multiply whole by denominator, add numerator, keep the denominator.",
        slpDimensions: ["representation_skills", "procedural_fluency"],
        difficulty: D_P5F
      },
      {
        id: "p5f_mi_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "How many wholes are in 9/4? (Enter only the whole-number part.)",
        contextLabel: "Finding wholes",
        canonicalAnswer: "2",
        placeholder: "Whole number",
        hints: {
          L0: "Divide 9 by 4.",
          L1: "4 goes into 9 with a remainder of 1.",
          L2: "How many complete groups of 4 fit inside 9?",
          L3: "Enter just that whole-number count.",
          L4: "Example: 7/3 = 2 wholes and 1/3 left over."
        },
        solutionSummary: "9 \xF7 4 = 2 R 1, so there are 2 complete wholes (2 1/4).",
        keyTakeaway: "The quotient gives the whole number; the remainder stays over the denominator.",
        slpDimensions: ["conceptual_understanding"],
        difficulty: D_P5F
      }
    ],
    independent: [
      {
        id: "p5f_mi_i1",
        purpose: "independent_check",
        interaction: "fraction_input",
        prompt: "Write 2 2/5 as an improper fraction.",
        contextLabel: "Mixed to improper",
        canonicalAnswer: "12/5",
        placeholder: "a/b",
        hints: {
          L0: "Count how many fifths are in 2 wholes.",
          L1: "2 \xD7 5 gives 10 fifths.",
          L2: "Add the extra 2 fifths.",
          L3: "Denominator stays 5.",
          L4: "Example: 2 1/5 = 11/5."
        },
        solutionSummary: "2 \xD7 5 + 2 = 12 \u2192 12/5.",
        keyTakeaway: "Never change the denominator when converting mixed \u2194 improper.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P5F
      }
    ],
    transfer: {
      id: "p5f_mi_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A baker cuts cakes into halves. She serves 7 half-cakes. How many FULL cakes did she serve?",
      contextLabel: "Serving cake halves",
      canonicalAnswer: "3",
      placeholder: "Full cakes",
      hints: {
        L0: "Write 7 half-cakes as the improper fraction 7/2.",
        L1: "Divide 7 by 2 to see how many whole pairs of halves fit.",
        L2: "Ignore the leftover half since it asks for FULL cakes.",
        L3: "Check: 3 full cakes = 6 halves.",
        L4: "Example: 9 halves = 4 full cakes and 1 half left."
      },
      solutionSummary: "7/2 = 3 1/2, so she served 3 full cakes.",
      keyTakeaway: "Improper fractions describe real situations where you count extra parts past 1 whole.",
      slpDimensions: ["transfer_of_learning"],
      difficulty: D_P5F
    },
    retention: {
      id: "p5f_mi_r1",
      purpose: "retention_check",
      interaction: "fraction_input",
      prompt: "Write 3 1/2 as an improper fraction.",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "7/2",
      placeholder: "a/b",
      hints: {
        L0: "Each whole holds 2 halves.",
        L1: "3 wholes = 6 halves.",
        L2: "Add the 1 extra half.",
        L3: "Denominator stays 2.",
        L4: "Example: 2 1/2 = 5/2."
      },
      solutionSummary: "3 \xD7 2 + 1 = 7 \u2192 7/2.",
      keyTakeaway: "Count total equal parts over the unchanged denominator.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P5F
    },
    misconceptions: [
      { code: "multiplies_whole_num", title: "Multiplying whole \xD7 numerator", remediation: "Always multiply whole \xD7 denominator first, then add the numerator." }
    ],
    parentHomeActivity: {
      title: "Orange Quarter Count",
      setting: "Fruit snack time",
      steps: 'Slice 2 oranges into quarters. Count 5 quarters together and say "5 quarters is the same as 1 whole and 1 quarter".'
    }
  }),
  // 6. P5F Decimals: Decimals up to 3 decimal places (p. 46)
  buildSyllabusLesson({
    id: "p5f_decimals_3dp",
    code: "P5F-DE-01",
    title: "Decimals up to 3 d.p., Fractions & Rounding",
    level: "P5",
    pathway: "Foundation",
    strand: "Fractions & Decimals",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Decimals",
    officialTopicId: "moe25_p5f_dec_1",
    officialSyllabusRef: "P5 Foundation Decimals 1.1\u20131.5",
    officialPdfPage: 46,
    topic: "Decimals up to 3 decimal places",
    subtopic: "Tenths, hundredths, thousandths; compare; decimal\u2194fraction; round to whole/1 d.p./2 d.p.",
    estimatedMinutes: 10,
    prerequisites: ["p2_money_decimals"],
    summary: "Read tenths, hundredths, and thousandths, convert between decimals and fractions, compare, and round decimals accurately.",
    conceptSteps: [
      "After the decimal point: tenths (0.1), hundredths (0.01), thousandths (0.001).",
      "Compare decimals from left to right; add trailing zeros mentally so they share the same length.",
      "To round to 1 d.p., inspect the hundredths digit; 5 or more rounds up."
    ],
    knowledgeComponents: ["Tenths/hundredths/thousandths", "Decimal\u2194fraction", "Rounding decimals"],
    skills: ["Compare decimals", "Convert simple fractions to decimals", "Round decimals"],
    observableCompetency: "Interpret, convert, compare, and round decimals up to 3 decimal places.",
    slpDimensions: ["conceptual_understanding", "representation_skills", "procedural_fluency"],
    difficultyVector: D_P5F,
    visual: {
      type: "place_value",
      caption: "Columns continue right of the decimal point: tenths, hundredths, thousandths.",
      defaultA: 2,
      defaultB: 4,
      defaultC: 7,
      unit: "decimals"
    },
    workedExample: {
      problem: "Round 4.382 to 1 decimal place.",
      steps: [
        { title: "Underline tenths", expression: "4.[3]82", explanation: "First digit after the decimal point." },
        { title: "Check hundredths", expression: "8 \u2265 5 \u2192 round up", explanation: "Increase tenths digit 3 to 4." }
      ],
      finalAnswer: "4.4"
    },
    guided: [
      {
        id: "p5f_d3_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Write 3/10 as a decimal.",
        contextLabel: "Tenths to decimal",
        canonicalAnswer: "0.3",
        placeholder: "e.g. 0.5",
        hints: {
          L0: "3 tenths sits in the very first column after the decimal point.",
          L1: "There are 0 ones.",
          L2: "Put 3 directly after the decimal point.",
          L3: "Your answer has 1 decimal place.",
          L4: "Example: 7/10 = 0.7."
        },
        solutionSummary: "3/10 = 0.3.",
        keyTakeaway: "Tenths is the first place after the decimal point.",
        slpDimensions: ["representation_skills"],
        difficulty: D_P5F
      },
      {
        id: "p5f_d3_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Round 6.47 to 1 decimal place.",
        contextLabel: "Rounding to 1 d.p.",
        canonicalAnswer: "6.5",
        placeholder: "1 d.p.",
        hints: {
          L0: "Look at the hundredths digit (second place after the decimal point).",
          L1: "The hundredths digit is 7, which is 5 or more.",
          L2: "Round the tenths digit up by 1.",
          L3: "Drop the hundredths digit after rounding.",
          L4: "Example: 5.26 rounds to 5.3."
        },
        solutionSummary: "7 \u2265 5, so 6.47 \u2248 6.5.",
        keyTakeaway: "Check the digit immediately after the place you are rounding to.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P5F
      }
    ],
    independent: [
      {
        id: "p5f_d3_i1",
        purpose: "independent_check",
        interaction: "single_choice",
        prompt: "Which decimal is GREATER: 0.45 or 0.5?",
        contextLabel: "Comparing decimals",
        canonicalAnswer: "b",
        options: [
          { id: "a", label: "0.45", misconceptionCode: "longer_decimal_bigger", misconceptionSummary: "Thought 45 > 5 meant 0.45 > 0.5.", tutorNote: "Rewrite 0.5 as 0.50 so both have hundredths: 0.50 > 0.45!" },
          { id: "b", label: "0.5", isCorrect: true, tutorNote: "0.5 = 0.50, which has 5 tenths vs 4 tenths." },
          { id: "c", label: "They are equal", misconceptionCode: "ignore_place_value", misconceptionSummary: "Confused tenths and hundredths.", tutorNote: "Compare column by column starting at tenths." }
        ],
        hints: {
          L0: "Write a trailing zero on 0.5 so both numbers show two decimal places.",
          L1: "Compare the tenths digits first.",
          L2: "5 tenths beats 4 tenths.",
          L3: "Do not judge by number of digits!",
          L4: "Example: 0.6 = 0.60 > 0.58."
        },
        solutionSummary: "0.5 = 0.50 > 0.45.",
        keyTakeaway: "More digits after the decimal point does NOT mean a larger number.",
        slpDimensions: ["conceptual_understanding", "logical_reasoning"],
        difficulty: D_P5F
      }
    ],
    transfer: {
      id: "p5f_d3_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A ribbon is 2.68 m long. What is its length rounded to the nearest whole metre?",
      contextLabel: "Rounding length",
      canonicalAnswer: "3",
      unit: "m",
      placeholder: "Whole metre",
      hints: {
        L0: "Look at the tenths digit right after the decimal point.",
        L1: "The tenths digit is 6 (5 or more).",
        L2: "Round the ones digit up by 1.",
        L3: "Give a whole number only.",
        L4: "Example: 4.72 m rounds to 5 m."
      },
      solutionSummary: "Tenths digit 6 \u2265 5, so 2.68 m \u2248 3 m.",
      keyTakeaway: "Round to the nearest whole by checking the tenths column only.",
      slpDimensions: ["transfer_of_learning"],
      difficulty: D_P5F
    },
    retention: {
      id: "p5f_d3_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Write 1/4 as a decimal.",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "0.25",
      placeholder: "e.g. 0.5",
      hints: {
        L0: "Change denominator 4 to 100.",
        L1: "4 \xD7 25 = 100.",
        L2: "Write 25 hundredths as a decimal.",
        L3: "Think of a quarter of one dollar ($1.00).",
        L4: "Example: 3/4 = 0.75."
      },
      solutionSummary: "1/4 = 25/100 = 0.25.",
      keyTakeaway: "Key benchmark: 1/4 = 0.25, 1/2 = 0.5, 3/4 = 0.75.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P5F
    },
    misconceptions: [
      { code: "longer_decimal_bigger", title: "Thinking 0.45 > 0.5", remediation: "Always pad decimals with trailing zeros so both reach the same place value before comparing." }
    ],
    parentHomeActivity: {
      title: "Stopwatch Rounding",
      setting: "Timer app on a phone",
      steps: "Stop a timer at e.g. 4.38 seconds and ask your child to round it to the nearest second and to 1 d.p."
    }
  }),
  // 7. P5F Decimals: Four operations (p. 46)
  buildSyllabusLesson({
    id: "p5f_dec_ops",
    code: "P5F-DE-02",
    title: "Decimal \xB1, \xD7/\xF7 10/100/1000 & Unit Conversion",
    level: "P5",
    pathway: "Foundation",
    strand: "Fractions & Decimals",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Decimals",
    officialTopicId: "moe25_p5f_dec_2",
    officialSyllabusRef: "P5 Foundation Decimals 2.1\u20132.3",
    officialPdfPage: 46,
    topic: "Four operations",
    subtopic: "2 d.p. \xB1, \xD7/\xF7 10/100/1000 (no calculator), and metric unit conversion in decimals",
    estimatedMinutes: 10,
    prerequisites: ["p5f_decimals_3dp"],
    summary: "Add/subtract decimals up to 2 d.p., multiply/divide by 10/100/1000 without a calculator, and convert metric units.",
    conceptSteps: [
      "Line up the decimal points vertically when adding or subtracting decimals.",
      "\xD710/100/1000 shifts the decimal point right 1/2/3 places; \xF7 shifts left.",
      "Metric units: 1 m = 100 cm; 1 km = 1000 m; 1 kg = 1000 g; 1 \u2113 = 1000 ml."
    ],
    knowledgeComponents: ["Decimal alignment for \xB1", "Powers of 10 shifts", "Metric decimal conversion"],
    skills: ["Add/subtract decimals accurately", "Convert units using decimal notation"],
    observableCompetency: "Compute 2 d.p. addition/subtraction, \xD7/\xF7 by 10/100/1000, and metric conversions without a calculator.",
    slpDimensions: ["procedural_fluency", "representation_skills"],
    difficultyVector: D_P5F,
    visual: {
      type: "number_bond",
      caption: "Combine wholes and decimal parts separately when adding or subtracting.",
      defaultA: 3,
      defaultB: 2,
      defaultC: 5,
      unit: "units"
    },
    workedExample: {
      problem: "Find 4.5 + 1.25 and convert 1.4 km to metres.",
      steps: [
        { title: "Align points", expression: "4.50 + 1.25 = 5.75", explanation: "Pad 4.5 as 4.50." },
        { title: "Multiply by 1000", expression: "1.4 \xD7 1000 = 1 400 m", explanation: "1 km = 1000 m." }
      ],
      finalAnswer: "5.75; 1 400 m"
    },
    guided: [
      {
        id: "p5f_do_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Calculate 3.4 + 2.15 without a calculator.",
        contextLabel: "Decimal addition",
        canonicalAnswer: "5.55",
        placeholder: "Enter decimal",
        hints: {
          L0: "Line up the decimal points and write 3.4 as 3.40.",
          L1: "Add hundredths (0 + 5), tenths (4 + 1), and ones (3 + 2).",
          L2: "Keep the decimal point straight below the others.",
          L3: "Your answer has two decimal places.",
          L4: "Example: 2.3 + 1.24 = 2.30 + 1.24 = 3.54."
        },
        solutionSummary: "3.40 + 2.15 = 5.55.",
        keyTakeaway: "Always line up decimal points before adding or subtracting.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P5F
      },
      {
        id: "p5f_do_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Find 0.45 \xD7 10 without a calculator.",
        contextLabel: "Decimal \xD7 10",
        canonicalAnswer: "4.5",
        placeholder: "Enter decimal",
        hints: {
          L0: "Multiplying by 10 makes the number ten times bigger.",
          L1: "Shift the decimal point one place to the right.",
          L2: "The 4 moves into the ones place.",
          L3: "Check: 45 tenths.",
          L4: "Example: 0.36 \xD7 10 = 3.6."
        },
        solutionSummary: "0.45 \xD7 10 = 4.5.",
        keyTakeaway: "Multiply by 10 \u2192 point moves right 1 step.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P5F
      }
    ],
    independent: [
      {
        id: "p5f_do_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Convert 2.5 kg to grams.",
        contextLabel: "kg to g conversion",
        canonicalAnswer: "2500",
        unit: "g",
        placeholder: "Mass in grams",
        hints: {
          L0: "Recall: 1 kg = 1000 g.",
          L1: "Multiply 2.5 by 1000.",
          L2: "Shift the decimal point 3 places right.",
          L3: "Add two trailing zeros after the 5.",
          L4: "Example: 1.5 kg = 1 500 g."
        },
        solutionSummary: "2.5 \xD7 1000 = 2 500 g.",
        keyTakeaway: "Big unit (kg) to small unit (g): multiply by 1000.",
        slpDimensions: ["representation_skills", "procedural_fluency"],
        difficulty: D_P5F
      }
    ],
    transfer: {
      id: "p5f_do_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A jug had 1.8 \u2113 of water. Mei poured out 0.55 \u2113. How many litres remained?",
      contextLabel: "Pouring water",
      canonicalAnswer: "1.25",
      unit: "\u2113",
      placeholder: "Litres left",
      hints: {
        L0: "Rewrite 1.8 as 1.80 so both have two decimal places.",
        L1: "Subtract 0.55 from 1.80.",
        L2: "Regroup from the tenths column to subtract 5 hundredths from 0.",
        L3: "Check by adding your answer back to 0.55.",
        L4: "Example: 2.60 \u2212 0.45 = 2.15."
      },
      solutionSummary: "1.80 \u2212 0.55 = 1.25 \u2113.",
      keyTakeaway: "Pad empty decimal places with zeros before subtracting.",
      slpDimensions: ["transfer_of_learning", "problem_interpretation"],
      difficulty: D_P5F
    },
    retention: {
      id: "p5f_do_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Calculate 32 \xF7 100.",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "0.32",
      placeholder: "Enter decimal",
      hints: {
        L0: "Dividing by 100 shifts the decimal point 2 places left.",
        L1: "Picture 32 as 32.0.",
        L2: "Move the point left past both digits.",
        L3: "Write 0 before the decimal point.",
        L4: "Example: 45 \xF7 100 = 0.45."
      },
      solutionSummary: "32 \xF7 100 = 0.32.",
      keyTakeaway: "Divide by 100 \u2192 shift point 2 places left.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P5F
    },
    misconceptions: [
      { code: "misaligned_point", title: "Adding decimals from the right instead of decimal point", remediation: "Always write the decimal points in a vertical line first." }
    ],
    parentHomeActivity: {
      title: "Receipt Subtraction Check",
      setting: "Grocery checkout",
      steps: "Pick two prices like $3.40 and $1.25 and check the sum or change from $5.00 mentally."
    }
  }),
  // 8. P5F Rate: Rate (p. 46)
  buildSyllabusLesson({
    id: "p5f_rate",
    code: "P5F-RT-01",
    title: "Rate: Amount per Unit",
    level: "P5",
    pathway: "Foundation",
    strand: "Ratio & Percentage",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Rate",
    officialTopicId: "moe25_p5f_rate_1",
    officialSyllabusRef: "P5 Foundation Rate 1.1\u20131.2",
    officialPdfPage: 46,
    topic: "Rate",
    subtopic: "Rate per unit; finding rate, total amount, or number of units",
    estimatedMinutes: 10,
    prerequisites: ["p5f_four_ops"],
    summary: "Understand rate as quantity per 1 unit and solve simple everyday problems connecting rate, total, and number of units.",
    conceptSteps: [
      "Rate tells how much of one quantity happens for 1 unit of another (e.g., $6 per hour, 50 pages per day).",
      "Total = Rate \xD7 Number of units.",
      "Rate = Total \xF7 Number of units; Number of units = Total \xF7 Rate."
    ],
    knowledgeComponents: ["Per-unit meaning of rate", "Rate \xD7 units = total", "Dividing to find rate or units"],
    skills: ["Find unit rate", "Scale unit rate to a total"],
    observableCompetency: "Find rate, total amount, or number of units given the other two quantities.",
    slpDimensions: ["conceptual_understanding", "procedural_fluency", "problem_interpretation"],
    difficultyVector: D_P5F,
    visual: {
      type: "bar_model",
      caption: "Each equal bar represents 1 unit \u2014 multiply by the number of units to find the total.",
      defaultA: 1,
      defaultB: 4,
      defaultC: 6,
      unit: "units"
    },
    workedExample: {
      problem: "A tap pours 12 \u2113 of water in 3 minutes. How much water does it pour per minute?",
      steps: [
        { title: "Divide by units", expression: "12 \xF7 3 = 4", explanation: "Share 12 \u2113 equally across 3 minutes." },
        { title: "Check by multiplying", expression: "4 \xD7 3 = 12 \u2113", explanation: "Multiply the unit rate by the number of minutes to confirm." }
      ],
      finalAnswer: "4 \u2113 per minute"
    },
    guided: [
      {
        id: "p5f_rt_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A machine prints 30 cards in 5 minutes. How many cards does it print per minute?",
        contextLabel: "Finding unit rate",
        canonicalAnswer: "6",
        unit: "cards/min",
        placeholder: "Cards per minute",
        hints: {
          L0: "Per minute means for 1 minute.",
          L1: "Divide total cards by the number of minutes.",
          L2: "Compute 30 \xF7 5.",
          L3: "Check: 5 minutes \xD7 your rate = 30.",
          L4: "Example: 20 cards in 4 minutes is 5 cards per minute."
        },
        solutionSummary: "30 \xF7 5 = 6 cards per minute.",
        keyTakeaway: "Rate per 1 unit = total \xF7 number of units.",
        slpDimensions: ["conceptual_understanding", "procedural_fluency"],
        difficulty: D_P5F
      },
      {
        id: "p5f_rt_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Parking costs $3 per hour. How much does it cost to park for 4 hours?",
        contextLabel: "Finding total amount",
        canonicalAnswer: "12",
        unit: "$",
        placeholder: "Total dollars",
        hints: {
          L0: "Multiply the hourly rate by the number of hours.",
          L1: "Total = rate \xD7 units.",
          L2: "Compute 3 \xD7 4.",
          L3: "Check by adding $3 four times.",
          L4: "Example: $2 per hour for 5 hours costs $10."
        },
        solutionSummary: "$3 \xD7 4 = $12.",
        keyTakeaway: "Once you know the rate for 1 unit, multiply to find any number of units.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P5F
      }
    ],
    independent: [
      {
        id: "p5f_rt_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Ali reads 8 pages per day. How many days will he take to read a 48-page book?",
        contextLabel: "Finding number of units",
        canonicalAnswer: "6",
        unit: "days",
        placeholder: "Number of days",
        hints: {
          L0: "Units = total \xF7 rate.",
          L1: "Divide 48 pages by 8 pages per day.",
          L2: "Think: 8 times what gives 48?",
          L3: "Check by multiplying days \xD7 8.",
          L4: "Example: 32 pages at 8 pages per day takes 4 days."
        },
        solutionSummary: "48 \xF7 8 = 6 days.",
        keyTakeaway: "To find how many days/hours, divide the total by the rate.",
        slpDimensions: ["problem_interpretation", "procedural_fluency"],
        difficulty: D_P5F
      }
    ],
    transfer: {
      id: "p5f_rt_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A baker packs 24 muffins in 4 boxes. At this rate, how many muffins are in 6 boxes?",
      contextLabel: "Two-step rate",
      canonicalAnswer: "36",
      unit: "muffins",
      placeholder: "Total muffins",
      hints: {
        L0: "Step 1: Find how many muffins fit in 1 box.",
        L1: "24 \xF7 4 gives the rate per box.",
        L2: "Step 2: Multiply that per-box rate by 6.",
        L3: "Check that 6 boxes hold more than 4 boxes.",
        L4: "Example: 15 in 3 boxes means 5 per box, so 5 boxes hold 25."
      },
      solutionSummary: "24 \xF7 4 = 6 per box; 6 \xD7 6 = 36 muffins.",
      keyTakeaway: 'Always step through "1 unit" first when scaling rates.',
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      difficulty: { ...D_P5F, steps: 2 }
    },
    retention: {
      id: "p5f_rt_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "A cyclist rides 10 km per hour. How far does she ride in 3 hours?",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "30",
      unit: "km",
      placeholder: "Distance in km",
      hints: {
        L0: "Multiply speed (rate) by time.",
        L1: "10 km for each hour \xD7 3 hours.",
        L2: "Add 10 + 10 + 10 or multiply.",
        L3: "Keep units as km.",
        L4: "Example: 12 km/h for 2 hours is 24 km."
      },
      solutionSummary: "10 \xD7 3 = 30 km.",
      keyTakeaway: "Total = rate \xD7 time.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P5F
    },
    misconceptions: [
      { code: "multiplies_instead_of_divides", title: "Multiplying when finding the unit rate", remediation: "Draw 1 bar split into n equal units to show unit rate always divides total by n." }
    ],
    parentHomeActivity: {
      title: "Carpark Fee Estimate",
      setting: "Mall or HDB carpark signboard",
      steps: "Read the per-hour rate together and calculate the parking cost for 2, 3, or 4 hours."
    }
  }),
  // 9. P5F Measurement: Time (p. 47)
  buildSyllabusLesson({
    id: "p5f_time_24h",
    code: "P5F-ME-01",
    title: "Time: Conversion, Duration & 24-Hour Clock",
    level: "P5",
    pathway: "Foundation",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Measurement",
    officialTopicId: "moe25_p5f_meas_1",
    officialSyllabusRef: "P5 Foundation Measurement 1.1\u20131.4",
    officialPdfPage: 47,
    topic: "Time",
    subtopic: "h/min conversion, start/end/duration, and 24-hour clock",
    estimatedMinutes: 10,
    prerequisites: ["p2_time_convert"],
    summary: "Convert hours and minutes, find start/end/duration using timelines, and read/write 24-hour clock times.",
    conceptSteps: [
      "1 hour = 60 minutes (never 100!).",
      "For 24-hour clock: add 12 to PM hours (1:00 pm = 13 00), except 12:00 pm stays 12 00 and 12:00 am is 00 00.",
      "Use a timeline jumping to the next whole hour when finding durations."
    ],
    knowledgeComponents: ["60 min = 1 h", "Timeline duration jumps", "24-hour clock notation"],
    skills: ["Convert h and min to min", "Convert 12-hour and 24-hour times"],
    observableCompetency: "Calculate time durations and translate smoothly between 12-hour and 24-hour clock formats.",
    slpDimensions: ["representation_skills", "procedural_fluency"],
    difficultyVector: D_P5F,
    visual: {
      type: "number_bond",
      caption: "Break total minutes into multiples of 60 (hours) and remaining minutes.",
      defaultA: 60,
      defaultB: 25,
      defaultC: 85,
      unit: "min"
    },
    workedExample: {
      problem: "Write 2:35 pm in 24-hour clock format, and convert 1 h 45 min to minutes.",
      steps: [
        { title: "Add 12 to PM hour", expression: "2 + 12 = 14 \u2192 14 35", explanation: "Minutes stay unchanged." },
        { title: "Convert hours", expression: "60 + 45 = 105 min", explanation: "1 h = 60 min." }
      ],
      finalAnswer: "14 35; 105 min"
    },
    guided: [
      {
        id: "p5f_tm_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Convert 2 h 15 min to minutes only.",
        contextLabel: "Hours to minutes",
        canonicalAnswer: "135",
        unit: "min",
        placeholder: "Minutes",
        hints: {
          L0: "How many minutes are in 1 hour?",
          L1: "2 hours = 2 \xD7 60 = 120 minutes.",
          L2: "Add the extra 15 minutes.",
          L3: "Do not use 2 \xD7 100!",
          L4: "Example: 1 h 25 min = 60 + 25 = 85 min."
        },
        solutionSummary: "120 + 15 = 135 min.",
        keyTakeaway: "1 hour always equals 60 minutes.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P5F
      },
      {
        id: "p5f_tm_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Write 4:20 pm in 24-hour clock format as 4 digits (e.g. 0930).",
        contextLabel: "24-hour clock",
        canonicalAnswer: "1620",
        placeholder: "4 digits",
        hints: {
          L0: "Is 4:20 pm in the morning or afternoon?",
          L1: "For afternoon PM times (1 pm\u201311 pm), add 12 to the hour.",
          L2: "Keep the minutes (20) exactly the same.",
          L3: "Put the new hour digits before 20.",
          L4: "Example: 3:15 pm is 1515 in 24-hour format."
        },
        solutionSummary: "4 + 12 = 16 \u2192 16 20.",
        keyTakeaway: "PM hours after noon add 12; minutes never change.",
        slpDimensions: ["representation_skills"],
        difficulty: D_P5F
      }
    ],
    independent: [
      {
        id: "p5f_tm_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "A lesson starts at 09 40 and lasts 50 minutes. What time does it end in 24-hour format (4 digits)?",
        contextLabel: "End time",
        canonicalAnswer: "1030",
        placeholder: "4 digits",
        hints: {
          L0: "Jump from 09 40 to the next full hour, 10 00.",
          L1: "That uses up 20 of the 50 minutes.",
          L2: "Add the remaining 30 minutes after 10 00.",
          L3: "Write the time as four digits with no space.",
          L4: "Example: 08 45 + 30 min = 09 15 (0915)."
        },
        solutionSummary: "09 40 + 20 min = 10 00; + 30 min = 10 30.",
        keyTakeaway: "Always bridge through the next whole hour.",
        slpDimensions: ["procedural_fluency", "multi_step_problem_solving"],
        difficulty: D_P5F
      }
    ],
    transfer: {
      id: "p5f_tm_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A movie runs from 14 15 to 16 00. How many minutes long is the movie?",
      contextLabel: "Movie duration",
      canonicalAnswer: "105",
      unit: "min",
      placeholder: "Minutes",
      hints: {
        L0: "Jump from 14 15 to 15 00 first.",
        L1: "That takes 45 minutes.",
        L2: "From 15 00 to 16 00 is 1 full hour (60 minutes).",
        L3: "Add both parts together in minutes.",
        L4: "Example: 13 30 to 15 00 = 30 min + 60 min = 90 min."
      },
      solutionSummary: "45 min + 60 min = 105 min.",
      keyTakeaway: "Split duration jumps across whole hours to stay accurate.",
      slpDimensions: ["transfer_of_learning"],
      difficulty: { ...D_P5F, steps: 2 }
    },
    retention: {
      id: "p5f_tm_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Write 19 05 in 12-hour clock format \u2014 enter just the PM hour number.",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "7",
      placeholder: "Hour number",
      hints: {
        L0: "19 05 is greater than 12 00, so it is a PM time.",
        L1: "Subtract 12 from the hour 19.",
        L2: "Enter only that hour number.",
        L3: "Think: 7 hours after noon.",
        L4: "Example: 18 30 is 6:30 pm (hour = 6)."
      },
      solutionSummary: "19 \u2212 12 = 7 \u2192 7:05 pm.",
      keyTakeaway: "24-hour \u2192 PM: subtract 12 from hours > 12.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P5F
    },
    misconceptions: [
      { code: "hour_is_100_min", title: "Treating 1 hour as 100 minutes", remediation: "Use a clock face or 60-minute timeline bar when crossing the hour mark." }
    ],
    parentHomeActivity: {
      title: "MRT / Bus Arrival Board",
      setting: "Transit app or bus stop display",
      steps: "Spot a 24-hour timestamp on a schedule and practise converting it to am/pm together."
    }
  }),
  // 10. P5F Area and Volume: Volume of Cube and Cuboid (p. 47)
  buildSyllabusLesson({
    id: "p5f_volume_units",
    code: "P5F-AV-02",
    title: "Counting Unit Cubes & Cubic Units (cm\xB3, m\xB3)",
    level: "P5",
    pathway: "Foundation",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Area and Volume",
    officialTopicId: "moe25_p5f_av_2",
    officialSyllabusRef: "P5 Foundation Area and Volume 2.1\u20132.3",
    officialPdfPage: 47,
    topic: "Volume of Cube and Cuboid",
    subtopic: "Building solids with unit cubes, cubic units cm\xB3/m\xB3, and isometric representation",
    estimatedMinutes: 9,
    prerequisites: ["p5f_perimeter_area_simple"],
    summary: "Measure the volume of 3D solids by counting unit cubes in layers and choosing appropriate cubic units (cm\xB3 or m\xB3).",
    conceptSteps: [
      "A 1-cm unit cube has volume 1 cm\xB3; a 1-m unit cube has volume 1 m\xB3.",
      "To count cubes in a cuboid quickly, count one layer (rows \xD7 columns) and multiply by the number of layers.",
      "Remember to include hidden cubes supporting cubes above them."
    ],
    knowledgeComponents: ["Unit cube counting", "Cubic units cm\xB3 vs m\xB3", "Layer-by-layer strategy"],
    skills: ["Count cubes in layered solids", "Choose cm\xB3 vs m\xB3 for real objects"],
    observableCompetency: "Determine volume by counting unit cubes and selecting appropriate cubic units.",
    slpDimensions: ["conceptual_understanding", "representation_skills"],
    difficultyVector: D_P5F,
    visual: {
      type: "area_grid",
      caption: "Count squares in one layer first \u2014 then multiply by how many layers tall the solid is.",
      defaultA: 4,
      defaultB: 3,
      defaultC: 2,
      unit: "cubes"
    },
    workedExample: {
      problem: "A cuboid is made of 3 layers. Each layer has 4 rows of 2 unit cubes. Find its volume.",
      steps: [
        { title: "One layer", expression: "4 \xD7 2 = 8 cubes", explanation: "Count base layer." },
        { title: "All 3 layers", expression: "8 \xD7 3 = 24 cubic units", explanation: "Multiply by height." }
      ],
      finalAnswer: "24 cubic units"
    },
    guided: [
      {
        id: "p5f_vu_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A solid has 2 layers of 1-cm cubes. Each layer has 3 cubes by 2 cubes. What is its volume in cm\xB3?",
        contextLabel: "Layer counting",
        canonicalAnswer: "12",
        unit: "cm\xB3",
        placeholder: "Volume in cm\xB3",
        hints: {
          L0: "First count how many cubes are in 1 layer.",
          L1: "3 \xD7 2 gives 6 cubes per layer.",
          L2: "Multiply by 2 layers.",
          L3: "Each 1-cm cube equals 1 cm\xB3.",
          L4: "Example: 2 layers of 4\xD72 = 8 \xD7 2 = 16 cm\xB3."
        },
        solutionSummary: "(3 \xD7 2) \xD7 2 = 12 cm\xB3.",
        keyTakeaway: "Count one horizontal layer and multiply by the number of layers.",
        slpDimensions: ["conceptual_understanding", "procedural_fluency"],
        difficulty: D_P5F
      },
      {
        id: "p5f_vu_g2",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "Which unit is MOST suitable to measure the volume of a classroom?",
        contextLabel: "Choosing cubic units",
        canonicalAnswer: "b",
        options: [
          { id: "a", label: "cm\xB3", misconceptionCode: "wrong_scale_unit", misconceptionSummary: "Picked too small a unit for a room.", tutorNote: "A 1-cm cube is tiny like a dice \u2014 too small for a classroom." },
          { id: "b", label: "m\xB3", isCorrect: true, tutorNote: "Rooms are measured in metres, so volume uses cubic metres (m\xB3)." },
          { id: "c", label: "cm\xB2", misconceptionCode: "area_vs_volume", misconceptionSummary: "Confused area (2D) with volume (3D).", tutorNote: "Volume is 3D space, so it needs cubic units (\xB3), not square units (\xB2)." }
        ],
        hints: {
          L0: "Volume uses cubic units (\xB3), not square units (\xB2).",
          L1: "Compare the size of a classroom with a sugar cube (1 cm\xB3) vs a big dining table cube (1 m\xB3).",
          L2: "Pick the larger cubic unit.",
          L3: "Eliminate cm\xB2 right away.",
          L4: "Example: a tissue box uses cm\xB3, while a swimming pool uses m\xB3."
        },
        solutionSummary: "A classroom is large and 3D, so m\xB3 is best.",
        keyTakeaway: "Use cm\xB3 for small objects (boxes, blocks) and m\xB3 for large spaces (rooms, pools).",
        slpDimensions: ["conceptual_understanding"],
        difficulty: D_P5F
      }
    ],
    independent: [
      {
        id: "p5f_vu_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "A small cube is built from 2 layers, each 2 cubes long and 2 cubes wide. How many 1-cm cubes are used in total?",
        contextLabel: "Counting 2\xD72\xD72 cube",
        canonicalAnswer: "8",
        unit: "cubes",
        placeholder: "Number of cubes",
        hints: {
          L0: "Count the bottom layer first: 2 rows of 2.",
          L1: "That gives 4 cubes on the bottom layer.",
          L2: "Double it for 2 identical layers.",
          L3: "Remember the hidden back cube on the bottom layer!",
          L4: "Example: a 3\xD73\xD71 layer has 9 cubes."
        },
        solutionSummary: "4 + 4 = 8 cubes.",
        keyTakeaway: "Do not forget cubes hidden behind the front faces.",
        slpDimensions: ["representation_skills", "procedural_fluency"],
        difficulty: D_P5F
      }
    ],
    transfer: {
      id: "p5f_vu_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A cuboid of 10 unit cubes loses 1 cube from each end of the top row. How many cubes are left?",
      contextLabel: "Removing cubes",
      canonicalAnswer: "8",
      unit: "cubes",
      placeholder: "Cubes left",
      hints: {
        L0: "Start with 10 unit cubes.",
        L1: "One cube is removed from each end, so 2 cubes total are removed.",
        L2: "Subtract 2 from 10.",
        L3: "Check: remaining + removed = 10.",
        L4: "Example: removing 2 cubes from a 12-cube block leaves 10 cubes."
      },
      solutionSummary: "10 \u2212 2 = 8 cubes remain.",
      keyTakeaway: "When cubes are removed, subtract from the original full solid.",
      slpDimensions: ["transfer_of_learning"],
      difficulty: D_P5F
    },
    retention: {
      id: "p5f_vu_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Find the volume of a solid with 3 layers of 5 unit cubes each.",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "15",
      unit: "cubic units",
      placeholder: "Cubic units",
      hints: {
        L0: "Add 5 three times, or multiply 3 \xD7 5.",
        L1: "Each layer adds 5 cubic units.",
        L2: "Compute the product.",
        L3: "Write the number of cubic units.",
        L4: "Example: 4 layers of 5 cubes = 20 cubic units."
      },
      solutionSummary: "3 \xD7 5 = 15 cubic units.",
      keyTakeaway: "Volume = cubes per layer \xD7 number of layers.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P5F
    },
    misconceptions: [
      { code: "area_vs_volume", title: "Counting only visible faces instead of cubes", remediation: "Always count layer by layer from the bottom up so hidden cubes are included." }
    ],
    parentHomeActivity: {
      title: "Building Block Towers",
      setting: "LEGO or wooden blocks",
      steps: "Build a small 2\xD73\xD72 block wall and count the total blocks using layers instead of one by one."
    }
  }),
  // 11. P5F Geometry: Perpendicular and Parallel Lines (p. 47)
  buildSyllabusLesson({
    id: "p5f_perp_parallel",
    code: "P5F-GE-01",
    title: "Perpendicular & Parallel Lines",
    level: "P5",
    pathway: "Foundation",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Geometry",
    officialTopicId: "moe25_p5f_geo_1",
    officialSyllabusRef: "P5 Foundation Geometry 1.1\u20131.2",
    officialPdfPage: 47,
    topic: "Perpendicular and Parallel Lines",
    subtopic: "Identifying and drawing perpendicular (\u22A5) and parallel (\u2225) lines",
    estimatedMinutes: 8,
    prerequisites: ["p3_perp_parallel"],
    summary: "Spot perpendicular lines meeting at 90\xB0 and parallel lines staying the exact same distance apart forever.",
    conceptSteps: [
      "Perpendicular lines (\u22A5) meet at a right angle (90\xB0), shown with a small corner square.",
      "Parallel lines (\u2225) stay the exact same distance apart and never meet, shown with matching arrowheads.",
      "On a square grid, lines that step the same vertical/horizontal gap stay parallel."
    ],
    knowledgeComponents: ["Perpendicular 90\xB0 test", "Parallel equal-gap test", "\u22A5 and \u2225 symbols"],
    skills: ["Identify \u22A5 and \u2225 line pairs", "Distinguish meeting vs non-meeting lines"],
    observableCompetency: "Correctly recognise and describe perpendicular and parallel line pairs.",
    slpDimensions: ["conceptual_understanding", "representation_skills"],
    difficultyVector: D_P5F,
    visual: {
      type: "angle_dial",
      caption: "Set the dial to exactly 90\xB0 to form a perpendicular right angle.",
      defaultA: 90,
      defaultB: 180,
      defaultC: 360,
      unit: "\xB0"
    },
    workedExample: {
      problem: "In a rectangle ABCD, how are AB and BC related? How are AB and DC related?",
      steps: [
        { title: "Adjacent sides", expression: "AB \u22A5 BC", explanation: "Corners of a rectangle are 90\xB0 right angles." },
        { title: "Opposite sides", expression: "AB \u2225 DC", explanation: "Opposite sides stay equal distance apart." }
      ],
      finalAnswer: "AB \u22A5 BC and AB \u2225 DC"
    },
    guided: [
      {
        id: "p5f_pp_g1",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: 'Which symbol means "is perpendicular to"?',
        contextLabel: "Line symbols",
        canonicalAnswer: "a",
        options: [
          { id: "a", label: "\u22A5", isCorrect: true, tutorNote: "The upside-down T shows a right-angle meeting point!" },
          { id: "b", label: "\u2225", misconceptionCode: "swapped_symbols", misconceptionSummary: "Mixed up parallel and perpendicular symbols.", tutorNote: "\u2225 looks like train tracks that never meet (parallel)." },
          { id: "c", label: "=", misconceptionCode: "confused_equal", misconceptionSummary: "Picked the equals sign.", tutorNote: "= compares size/length, not line direction." }
        ],
        hints: {
          L0: "Look at the shape of each symbol.",
          L1: "One looks like a line standing upright at a right angle on another.",
          L2: "Parallel lines look like two tracks side by side.",
          L3: "Choose the upright T-like symbol.",
          L4: "Example: floor \u22A5 wall; left rail \u2225 right rail."
        },
        solutionSummary: "\u22A5 means perpendicular (meets at 90\xB0).",
        keyTakeaway: "\u22A5 looks like a right angle; \u2225 looks like train tracks.",
        slpDimensions: ["knowledge_retrieval", "representation_skills"],
        difficulty: D_P5F
      },
      {
        id: "p5f_pp_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "What angle in degrees do two perpendicular lines form where they meet?",
        contextLabel: "Right angle measure",
        canonicalAnswer: "90",
        unit: "\xB0",
        placeholder: "Degrees",
        hints: {
          L0: "Think about the corner of a square or book.",
          L1: "Perpendicular lines always meet at a right angle.",
          L2: "A quarter turn is how many degrees?",
          L3: "Half of a straight line (180\xB0).",
          L4: "Example: a wall meets a flat floor at 90\xB0."
        },
        solutionSummary: "Perpendicular lines meet at 90\xB0.",
        keyTakeaway: "Always check for a 90\xB0 right angle with a set square or ruler corner.",
        slpDimensions: ["knowledge_retrieval"],
        difficulty: D_P5F
      }
    ],
    independent: [
      {
        id: "p5f_pp_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "How many pairs of parallel sides does a rectangle have?",
        contextLabel: "Parallel pairs",
        canonicalAnswer: "2",
        placeholder: "Number of pairs",
        hints: {
          L0: "Look at top & bottom, and left & right.",
          L1: "Top is parallel to bottom (1 pair).",
          L2: "Left is parallel to right (another pair).",
          L3: "Count the total number of pairs.",
          L4: "Example: a square also has 2 pairs of parallel sides."
        },
        solutionSummary: "A rectangle has 2 pairs of parallel opposite sides.",
        keyTakeaway: "Count pairs of opposite lines that never meet.",
        slpDimensions: ["conceptual_understanding"],
        difficulty: D_P5F
      }
    ],
    transfer: {
      id: "p5f_pp_t1",
      purpose: "transfer",
      interaction: "single_choice",
      prompt: "Line A is parallel to Line B, and Line C is perpendicular to Line A. How is Line C related to Line B?",
      contextLabel: "Combining line facts",
      canonicalAnswer: "b",
      options: [
        { id: "a", label: "Parallel to Line B", misconceptionCode: "wrong_relation", misconceptionSummary: "Missed that C crosses across both parallel lines.", tutorNote: "Draw two horizontal lines and one vertical line crossing the top one." },
        { id: "b", label: "Perpendicular to Line B", isCorrect: true, tutorNote: "If C cuts straight across A at 90\xB0, it also cuts parallel line B at 90\xB0." },
        { id: "c", label: "Never touches Line B", misconceptionCode: "wrong_relation", misconceptionSummary: "Assumed C stops short.", tutorNote: "Infinite straight lines continue past both parallel lines." }
      ],
      hints: {
        L0: "Sketch two horizontal lines (A and B).",
        L1: "Now draw a vertical line (C) perpendicular to A.",
        L2: "Extend line C straight down until it crosses B.",
        L3: "What corner angle does it make with B?",
        L4: "Example: a ladder rung meets both parallel side rails at 90\xB0."
      },
      solutionSummary: "C crosses both parallel lines at 90\xB0, so C \u22A5 B.",
      keyTakeaway: "A line perpendicular to one parallel line is perpendicular to the other too.",
      slpDimensions: ["transfer_of_learning", "logical_reasoning"],
      difficulty: { ...D_P5F, reasoningDemand: 2 }
    },
    retention: {
      id: "p5f_pp_r1",
      purpose: "retention_check",
      interaction: "single_choice",
      prompt: "What is true about two parallel lines?",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "c",
      options: [
        { id: "a", label: "They cross at 90\xB0", misconceptionCode: "swapped_symbols", misconceptionSummary: "Described perpendicular lines.", tutorNote: "Lines crossing at 90\xB0 are perpendicular." },
        { id: "b", label: "They meet at one sharp corner", misconceptionCode: "swapped_symbols", misconceptionSummary: "Parallel lines never meet.", tutorNote: "Even if extended forever, parallel lines stay apart." },
        { id: "c", label: "They stay the same distance apart and never meet", isCorrect: true, tutorNote: "Correct! Constant distance keeps them parallel." }
      ],
      hints: {
        L0: "Picture MRT rails running side by side.",
        L1: "Do they ever crash into each other?",
        L2: "The gap between them always stays equal.",
        L3: "Pick the choice matching equal spacing.",
        L4: "Example: opposite edges of a ruler are parallel."
      },
      solutionSummary: "Parallel lines maintain a constant distance and never intersect.",
      keyTakeaway: "Constant distance = parallel; 90\xB0 meeting = perpendicular.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P5F
    },
    misconceptions: [
      { code: "swapped_symbols", title: "Confusing \u22A5 and \u2225", remediation: "Connect \u22A5 visually to a square corner and \u2225 visually to twin train tracks." }
    ],
    parentHomeActivity: {
      title: "Window Frame Check",
      setting: "Looking at a window or bookshelf",
      steps: "Spot two vertical bars (parallel) and a shelf meeting the side frame (perpendicular)."
    }
  }),
  // 12. P5F Geometry: Angles (p. 47)
  buildSyllabusLesson({
    id: "p5f_angles",
    code: "P5F-GE-02",
    title: "Angles: Naming, Measuring, Straight Line & Point",
    level: "P5",
    pathway: "Foundation",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Geometry",
    officialTopicId: "moe25_p5f_geo_2",
    officialSyllabusRef: "P5 Foundation Geometry 2.1\u20132.7",
    officialPdfPage: 47,
    topic: "Angles",
    subtopic: "\u2220ABC/\u2220a notation, degrees, straight line (180\xB0), point (360\xB0), vertically opposite",
    estimatedMinutes: 11,
    prerequisites: ["p3_angles_right"],
    summary: "Name angles with vertex notation, measure in degrees, and find unknown angles on a straight line, at a point, and vertically opposite.",
    conceptSteps: [
      "In \u2220ABC, the middle letter B is always the vertex (corner) of the angle.",
      "Angles on a straight line add to 180\xB0; angles at a point add to 360\xB0.",
      "Vertically opposite angles made by two crossing straight lines are equal."
    ],
    knowledgeComponents: ["\u2220ABC notation", "180\xB0 straight line", "360\xB0 at a point", "Vertically opposite angles"],
    skills: ["Identify angle vertex", "Calculate unknown angles"],
    observableCompetency: "Name angles accurately and calculate missing angles using 180\xB0, 360\xB0, and vertically opposite facts.",
    slpDimensions: ["conceptual_understanding", "procedural_fluency", "logical_reasoning"],
    difficultyVector: D_P5F,
    visual: {
      type: "angle_dial",
      caption: "Explore acute (<90\xB0), right (90\xB0), obtuse (90\xB0\u2013180\xB0), straight (180\xB0), and full turn (360\xB0).",
      defaultA: 60,
      defaultB: 180,
      defaultC: 360,
      unit: "\xB0"
    },
    workedExample: {
      problem: "Two angles on a straight line are 125\xB0 and \u2220a. Find \u2220a.",
      steps: [
        { title: "Straight line total", expression: "125\xB0 + \u2220a = 180\xB0", explanation: "Angles on a straight line sum to 180\xB0." },
        { title: "Subtract", expression: "180\xB0 \u2212 125\xB0 = 55\xB0", explanation: "Unknown angle found." }
      ],
      finalAnswer: "55\xB0"
    },
    guided: [
      {
        id: "p5f_ang_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Two angles sit on a straight line. One is 70\xB0. Find the other angle in degrees.",
        contextLabel: "Straight line angle",
        canonicalAnswer: "110",
        unit: "\xB0",
        placeholder: "Degrees",
        hints: {
          L0: "Angles on a straight line total 180\xB0.",
          L1: "Subtract 70\xB0 from 180\xB0.",
          L2: "Check that both angles together make 180\xB0.",
          L3: "Your answer is an obtuse angle.",
          L4: "Example: next to 60\xB0 on a straight line is 120\xB0."
        },
        solutionSummary: "180\xB0 \u2212 70\xB0 = 110\xB0.",
        keyTakeaway: "Straight line = 180\xB0.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P5F
      },
      {
        id: "p5f_ang_g2",
        purpose: "guided_practice",
        interaction: "single_choice",
        prompt: "Which letter is the vertex (corner) of \u2220PQR?",
        contextLabel: "Angle naming",
        canonicalAnswer: "b",
        options: [
          { id: "a", label: "P", misconceptionCode: "first_letter_vertex", misconceptionSummary: "Picked the first letter instead of middle.", tutorNote: "The vertex always sits in the middle of the three-letter name." },
          { id: "b", label: "Q", isCorrect: true, tutorNote: "Q is the middle letter where the two rays meet." },
          { id: "c", label: "R", misconceptionCode: "last_letter_vertex", misconceptionSummary: "Picked the last letter instead of middle.", tutorNote: "R is just a point along one side ray." }
        ],
        hints: {
          L0: "Trace P \u2192 Q \u2192 R with your finger.",
          L1: "Which point is where the line bends?",
          L2: "The vertex is always the middle letter.",
          L3: "Pick the middle letter of PQR.",
          L4: "Example: in \u2220XYZ, Y is the vertex."
        },
        solutionSummary: "Q is the middle letter, so Q is the vertex.",
        keyTakeaway: "In any 3-letter angle name, the middle letter is the corner.",
        slpDimensions: ["representation_skills"],
        difficulty: D_P5F
      }
    ],
    independent: [
      {
        id: "p5f_ang_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Angles meeting at a point are 140\xB0, 120\xB0, and \u2220m. Find \u2220m in degrees.",
        contextLabel: "Angles at a point",
        canonicalAnswer: "100",
        unit: "\xB0",
        placeholder: "Degrees",
        hints: {
          L0: "A full turn around a point is 360\xB0.",
          L1: "Add 140\xB0 and 120\xB0 first.",
          L2: "Subtract that sum from 360\xB0.",
          L3: "Check: all three add to 360\xB0.",
          L4: "Example: 360\xB0 \u2212 (150\xB0 + 130\xB0) = 80\xB0."
        },
        solutionSummary: "360\xB0 \u2212 (140\xB0 + 120\xB0) = 360\xB0 \u2212 260\xB0 = 100\xB0.",
        keyTakeaway: "Angles around a point always total 360\xB0.",
        slpDimensions: ["procedural_fluency"],
        difficulty: { ...D_P5F, steps: 2 }
      }
    ],
    transfer: {
      id: "p5f_ang_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "Two straight lines cross, forming an angle of 55\xB0. Find its vertically opposite angle (in degrees).",
      contextLabel: "Crossing lines",
      canonicalAnswer: "55",
      unit: "\xB0",
      placeholder: "Degrees",
      hints: {
        L0: "Picture an X formed by two straight lines.",
        L1: "Vertically opposite angles match each other exactly.",
        L2: "No subtraction is needed.",
        L3: "Careful: opposite, not next to!",
        L4: "Example: opposite a 40\xB0 angle is 40\xB0."
      },
      solutionSummary: "Vertically opposite angles are equal: 55\xB0.",
      keyTakeaway: "Across the X = equal; beside on a line = sums to 180\xB0.",
      slpDimensions: ["transfer_of_learning", "conceptual_understanding"],
      difficulty: D_P5F
    },
    retention: {
      id: "p5f_ang_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Three angles on a straight line are 90\xB0, 40\xB0, and \u2220x. Find \u2220x in degrees.",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "50",
      unit: "\xB0",
      placeholder: "Degrees",
      hints: {
        L0: "Start from 180\xB0 for a straight line.",
        L1: "Add 90\xB0 and 40\xB0 first.",
        L2: "Subtract the sum from 180\xB0.",
        L3: "Check: 90 + 40 + answer = 180.",
        L4: "Example: 180\xB0 \u2212 90\xB0 \u2212 30\xB0 = 60\xB0."
      },
      solutionSummary: "180\xB0 \u2212 130\xB0 = 50\xB0.",
      keyTakeaway: "Sum known angles first, then subtract from 180\xB0.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P5F
    },
    misconceptions: [
      { code: "first_letter_vertex", title: "Misreading the vertex letter", remediation: "Highlight the middle letter in colour whenever naming an angle." }
    ],
    parentHomeActivity: {
      title: "Clock Hand Angles",
      setting: "Analog wall clock",
      steps: "Spot 3:00 (90\xB0) and 6:00 (180\xB0) and estimate whether other times show acute or obtuse angles."
    }
  }),
  // 13. P5F Geometry: Rectangle and Square (p. 47)
  buildSyllabusLesson({
    id: "p5f_rect_square",
    code: "P5F-GE-03",
    title: "Rectangle & Square Side and Angle Properties",
    level: "P5",
    pathway: "Foundation",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Geometry",
    officialTopicId: "moe25_p5f_geo_3",
    officialSyllabusRef: "P5 Foundation Geometry 3.1\u20133.2",
    officialPdfPage: 47,
    topic: "Rectangle and Square",
    subtopic: "Side/angle properties (excluding diagonals) and finding missing sides/angles",
    estimatedMinutes: 8,
    prerequisites: ["p5f_perp_parallel"],
    summary: "Use equal opposite/all sides and four 90\xB0 corners of rectangles and squares to find missing lengths and angles.",
    conceptSteps: [
      "Rectangle: opposite sides are equal and parallel; all 4 corner angles are 90\xB0.",
      "Square: all 4 sides are equal; opposite sides are parallel; all 4 corner angles are 90\xB0.",
      "Every square is a special rectangle with all four sides equal."
    ],
    knowledgeComponents: ["Rectangle properties", "Square properties", "Right-angle corners"],
    skills: ["Find missing side lengths", "Split 90\xB0 corner into two angles"],
    observableCompetency: "Apply side and angle properties of rectangles and squares (excluding diagonals).",
    slpDimensions: ["conceptual_understanding", "procedural_fluency"],
    difficultyVector: D_P5F,
    visual: {
      type: "area_grid",
      caption: "Opposite sides of a rectangle match; all four sides of a square match.",
      defaultA: 6,
      defaultB: 4,
      unit: "cm"
    },
    workedExample: {
      problem: "A line splits one corner of a rectangle into 35\xB0 and \u2220b. Find \u2220b.",
      steps: [
        { title: "Corner is 90\xB0", expression: "35\xB0 + \u2220b = 90\xB0", explanation: "Every corner of a rectangle is a right angle." },
        { title: "Subtract", expression: "90\xB0 \u2212 35\xB0 = 55\xB0", explanation: "Missing corner part found." }
      ],
      finalAnswer: "55\xB0"
    },
    guided: [
      {
        id: "p5f_rs_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A line cuts one corner of a square into 28\xB0 and \u2220k. Find \u2220k in degrees.",
        contextLabel: "Square corner angle",
        canonicalAnswer: "62",
        unit: "\xB0",
        placeholder: "Degrees",
        hints: {
          L0: "How big is each corner angle of a square?",
          L1: "A square corner is a right angle (90\xB0).",
          L2: "Subtract 28\xB0 from 90\xB0.",
          L3: "Check that both parts add back to 90\xB0.",
          L4: "Example: 90\xB0 \u2212 30\xB0 = 60\xB0."
        },
        solutionSummary: "90\xB0 \u2212 28\xB0 = 62\xB0.",
        keyTakeaway: "Every corner of a rectangle or square is 90\xB0.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P5F
      },
      {
        id: "p5f_rs_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "One side of a square is 9 cm. What is its perimeter in cm?",
        contextLabel: "Square perimeter",
        canonicalAnswer: "36",
        unit: "cm",
        placeholder: "Perimeter in cm",
        hints: {
          L0: "All 4 sides of a square have the same length.",
          L1: "Add all 4 sides or multiply 9 by 4.",
          L2: "Perimeter is the distance all the way around.",
          L3: "Do not multiply 9 \xD7 9 (that is area!).",
          L4: "Example: a square of side 7 cm has perimeter 7 \xD7 4 = 28 cm."
        },
        solutionSummary: "9 \xD7 4 = 36 cm.",
        keyTakeaway: "Perimeter of a square = 4 \xD7 side.",
        slpDimensions: ["conceptual_understanding", "procedural_fluency"],
        difficulty: D_P5F
      }
    ],
    independent: [
      {
        id: "p5f_rs_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "A rectangle is 11 cm long and 5 cm wide. What is the length of the side opposite the 11 cm side?",
        contextLabel: "Opposite side equality",
        canonicalAnswer: "11",
        unit: "cm",
        placeholder: "Length in cm",
        hints: {
          L0: "Opposite sides of a rectangle are equal.",
          L1: "Read which side is opposite the 11 cm side.",
          L2: "No calculation is needed!",
          L3: "Match the length directly.",
          L4: "Example: opposite a 8 cm side is an 8 cm side."
        },
        solutionSummary: "Opposite sides of a rectangle are equal, so 11 cm.",
        keyTakeaway: "Label both pairs of equal opposite sides on every rectangle sketch.",
        slpDimensions: ["conceptual_understanding"],
        difficulty: D_P5F
      }
    ],
    transfer: {
      id: "p5f_rs_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "Two identical squares of side 5 cm are placed side-by-side to form a rectangle. What is the length (longest side) of the rectangle in cm?",
      contextLabel: "Joining squares",
      canonicalAnswer: "10",
      unit: "cm",
      placeholder: "Length in cm",
      hints: {
        L0: "Draw two squares touching along one side.",
        L1: "The height stays 5 cm.",
        L2: "Add the two top sides together for the total length.",
        L3: "Do not double the height.",
        L4: "Example: two 4-cm squares side by side make an 8 cm by 4 cm rectangle."
      },
      solutionSummary: "5 cm + 5 cm = 10 cm.",
      keyTakeaway: "Sketch joined shapes and write lengths along the outer edges.",
      slpDimensions: ["transfer_of_learning"],
      difficulty: D_P5F
    },
    retention: {
      id: "p5f_rs_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "How many right angles does a rectangle have?",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "4",
      placeholder: "Count",
      hints: {
        L0: "Count the corners of a sheet of A4 paper.",
        L1: "Every corner is 90\xB0.",
        L2: "One at each corner.",
        L3: "A rectangle has 4 sides and 4 corners.",
        L4: "Example: a square also has 4 right angles."
      },
      solutionSummary: "A rectangle has 4 right angles.",
      keyTakeaway: "4 sides, 4 right angles, opposite sides equal and parallel.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P5F
    },
    misconceptions: [
      { code: "square_not_rect", title: "Thinking a square cannot be a rectangle", remediation: "Check the definition: opposite sides equal & parallel, 4 right angles \u2014 a square passes all rules!" }
    ],
    parentHomeActivity: {
      title: "Measure a Book Cover",
      setting: "Study table with a ruler",
      steps: "Measure the top and bottom edges of a notebook to confirm opposite sides match and check a corner with a card."
    }
  }),
  // 14. P5F Statistics: Tables, Bar Graphs and Line Graphs (p. 48)
  buildSyllabusLesson({
    id: "p5f_tables_graphs",
    code: "P5F-ST-01",
    title: "Reading Tables, Bar Graphs & Line Graphs",
    level: "P5",
    pathway: "Foundation",
    strand: "Data Analysis",
    moeStrand: "Statistics",
    moeSubStrand: "Data Representation and Interpretation",
    officialTopicId: "moe25_p5f_stat_1",
    officialSyllabusRef: "P5 Foundation Statistics 1.1\u20131.2",
    officialPdfPage: 48,
    topic: "Tables, Bar Graphs and Line Graphs",
    subtopic: "Reading/interpreting data and completing a table from given data",
    estimatedMinutes: 10,
    prerequisites: ["p3_bar_graphs"],
    summary: "Read values from tables, bar graphs, and line graphs, find totals and differences, and complete missing table cells.",
    conceptSteps: [
      "Always read the title, axis labels, and scale interval before answering any graph question.",
      "In a table where a row/column total is given, subtract the known entries from the total to find the missing cell.",
      "Line graphs show change over time \u2014 compare heights of points to see increases and decreases."
    ],
    knowledgeComponents: ["Completing tables using totals", "Reading scaled bar/line graphs", "Finding differences and trends"],
    skills: ["Find missing entry in a table", "Compare values from graph descriptions"],
    observableCompetency: "Interpret data from tables, bar graphs, and line graphs and complete missing table values.",
    slpDimensions: ["problem_interpretation", "representation_skills", "procedural_fluency"],
    difficultyVector: D_P5F,
    visual: {
      type: "bar_model",
      caption: "Each section of a bar represents one category adding up to the whole total.",
      defaultA: 2,
      defaultB: 5,
      defaultC: 10,
      unit: "items"
    },
    workedExample: {
      problem: "A club has 40 members: 12 play chess, 15 play badminton, and the rest play table tennis. How many play table tennis?",
      steps: [
        { title: "Add known cells", expression: "12 + 15 = 27", explanation: "Sum the filled entries." },
        { title: "Subtract from total", expression: "40 \u2212 27 = 13", explanation: "Find the missing table entry." }
      ],
      finalAnswer: "13 members"
    },
    guided: [
      {
        id: "p5f_tg_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A bar graph counts books read: Mon = 6, Tue = 10, Wed = 8. How many books were read in total?",
        contextLabel: "Total from bar graph",
        canonicalAnswer: "24",
        unit: "books",
        placeholder: "Total books",
        hints: {
          L0: "Add all three days together.",
          L1: "Combine 6 and 10 first.",
          L2: "Now add Wednesday (8).",
          L3: "Check your addition by adding in reverse order.",
          L4: "Example: 4 + 10 + 6 = 20 books."
        },
        solutionSummary: "6 + 10 + 8 = 24 books.",
        keyTakeaway: "Read every bar carefully before adding to get the total.",
        slpDimensions: ["procedural_fluency", "problem_interpretation"],
        difficulty: D_P5F
      },
      {
        id: "p5f_tg_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A line graph shows temperature: 8 am = 26\xB0C, 12 pm = 32\xB0C. How many \xB0C did the temperature increase?",
        contextLabel: "Increase on line graph",
        canonicalAnswer: "6",
        unit: "\xB0C",
        placeholder: "Increase in \xB0C",
        hints: {
          L0: "To find the increase, subtract the earlier reading from the later reading.",
          L1: "Compute 32 \u2212 26.",
          L2: "Count up from 26 to 32.",
          L3: "Notice the line goes up, so it is a positive increase.",
          L4: "Example: rising from 25\xB0C to 30\xB0C is an increase of 5\xB0C."
        },
        solutionSummary: "32 \u2212 26 = 6\xB0C increase.",
        keyTakeaway: "Increase = later value \u2212 earlier value.",
        slpDimensions: ["problem_interpretation", "representation_skills"],
        difficulty: D_P5F
      }
    ],
    independent: [
      {
        id: "p5f_tg_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "A table shows 30 pupils: Walk = 9, Bus = 14, Car = ___. Find the missing Car entry.",
        contextLabel: "Completing a table",
        canonicalAnswer: "7",
        unit: "pupils",
        placeholder: "Missing entry",
        hints: {
          L0: "Add the two known entries first.",
          L1: "9 + 14 = 23.",
          L2: "Subtract that sum from the total of 30.",
          L3: "Check: all three entries must sum to 30.",
          L4: "Example: 25 \u2212 (8 + 11) = 6."
        },
        solutionSummary: "30 \u2212 (9 + 14) = 30 \u2212 23 = 7 pupils.",
        keyTakeaway: "Use row and column totals to fill missing cells and verify the table.",
        slpDimensions: ["procedural_fluency", "self_monitoring"],
        difficulty: D_P5F
      }
    ],
    transfer: {
      id: "p5f_tg_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A bar graph shows sales in $10-dollar units: Fri = 4 units, Sat = 7 units. How much MORE money was earned on Saturday than Friday?",
      contextLabel: "Scaled difference",
      canonicalAnswer: "30",
      unit: "$",
      placeholder: "Dollars more",
      hints: {
        L0: "First find the difference in units between Saturday and Friday.",
        L1: "7 \u2212 4 = 3 units more.",
        L2: "Remember each unit stands for $10!",
        L3: "Multiply the difference in units by 10.",
        L4: "Example: 2 units more \xD7 $10 per unit = $20."
      },
      solutionSummary: "(7 \u2212 4) \xD7 $10 = 3 \xD7 $10 = $30.",
      keyTakeaway: "Always multiply unit counts by the scale value on the axis!",
      slpDimensions: ["transfer_of_learning", "representation_skills"],
      difficulty: { ...D_P5F, steps: 2 }
    },
    retention: {
      id: "p5f_tg_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "A line graph shows savings: Week 1 = $12, Week 2 = $20. How much was saved in Week 2 alone if the graph shows total savings?",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "8",
      unit: "$",
      placeholder: "Dollars",
      hints: {
        L0: "Total savings grew from $12 to $20.",
        L1: "Find the jump from Week 1 to Week 2.",
        L2: "Subtract 12 from 20.",
        L3: "Check: 12 + answer = 20.",
        L4: "Example: growing from $10 to $17 means $7 added."
      },
      solutionSummary: "$20 \u2212 $12 = $8 saved during Week 2.",
      keyTakeaway: "On a running-total line graph, subtract the previous point to find the change.",
      slpDimensions: ["knowledge_retention", "problem_interpretation"],
      difficulty: D_P5F
    },
    misconceptions: [
      { code: "ignored_axis_scale", title: "Reading grid lines as 1 instead of checking the scale", remediation: 'Circle the axis step size (e.g. "1 square = $10") before reading any value.' }
    ],
    parentHomeActivity: {
      title: "Mini Fruit Survey",
      setting: "Family dinner table",
      steps: "Tally everyone\u2019s favourite fruit into a simple 3-row table and add a Total row at the bottom."
    }
  })
];

// server/data/syllabusBatches/p6.ts
var D_P6S = {
  numberComplexity: 3,
  steps: 2,
  abstraction: 3,
  representation: 3,
  contextFamiliarity: 2,
  reasoningDemand: 3,
  languageLoad: 2,
  scaffolding: 2,
  transferDemand: 2
};
var D_P6F = {
  numberComplexity: 2,
  steps: 2,
  abstraction: 2,
  representation: 2,
  contextFamiliarity: 1,
  reasoningDemand: 2,
  languageLoad: 1,
  scaffolding: 2,
  transferDemand: 1
};
var BATCH_P6_LESSONS = [
  // ==================== P6 STANDARD (4 topics) ====================
  // 1. P6S Fractions: Four Operations (p. 43)
  buildSyllabusLesson({
    id: "p6s_frac_division_ops",
    code: "P6S-FR-01",
    title: "Dividing Fractions (Keep\u2013Change\u2013Flip)",
    level: "P6",
    pathway: "Standard",
    strand: "Fractions & Decimals",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Fractions",
    officialTopicId: "moe25_p6s_frac_1",
    officialSyllabusRef: "P6 Standard Fractions 1.1\u20131.2",
    officialPdfPage: 43,
    topic: "Four Operations",
    subtopic: "Proper fraction \xF7 whole number; whole/proper fraction \xF7 proper fraction (without calculator)",
    estimatedMinutes: 12,
    prerequisites: ["p5s_frac_division"],
    summary: "Divide proper fractions by whole numbers and divide whole numbers or proper fractions by proper fractions without a calculator.",
    conceptSteps: [
      "Dividing by a whole number n is the same as multiplying by 1/n: (a/b) \xF7 n = (a/b) \xD7 (1/n).",
      'Dividing by a fraction c/d asks "how many c/d fit inside?" and equals multiplying by its reciprocal d/c.',
      "Cancel common factors diagonally before multiplying, and always simplify the final answer."
    ],
    knowledgeComponents: ["Dividing proper fraction by whole number", "Reciprocal meaning", "Dividing by a proper fraction without calculator"],
    skills: ["Apply reciprocal multiplication accurately", "Cross-cancel and simplify fractions"],
    observableCompetency: "Divide whole numbers and proper fractions by whole numbers or proper fractions without a calculator.",
    slpDimensions: ["conceptual_understanding", "procedural_fluency", "problem_interpretation"],
    difficultyVector: D_P6S,
    visual: {
      type: "fraction_strips",
      caption: "Count how many smaller fractional pieces fit inside the starting bar.",
      defaultA: 3,
      defaultB: 4,
      defaultC: 8,
      unit: "whole"
    },
    workedExample: {
      problem: "Without a calculator, evaluate 3/4 \xF7 3/8.",
      steps: [
        { title: "Multiply by reciprocal", expression: "3/4 \xD7 8/3", explanation: "Flip the divisor 3/8 to 8/3." },
        { title: "Cross-cancel", expression: "3 cancels 3; 8 \xF7 4 = 2", explanation: "Leaves 2/1." }
      ],
      finalAnswer: "2"
    },
    guided: [
      {
        id: "p6s_fdiv_g1",
        purpose: "guided_practice",
        interaction: "fraction_input",
        prompt: "Evaluate 4/5 \xF7 2 in simplest form without a calculator.",
        contextLabel: "Fraction \xF7 whole number",
        canonicalAnswer: "2/5",
        requireSimplified: true,
        placeholder: "a/b",
        hints: {
          L0: "Rewrite \xF7 2 as \xD7 1/2.",
          L1: "Multiply numerator by 1 and denominator by 2, or divide numerator 4 by 2.",
          L2: "Check that your fraction is in simplest form.",
          L3: "Sharing 4 fifths equally between 2 people gives how many fifths each?",
          L4: "Example: 6/7 \xF7 3 = 2/7."
        },
        solutionSummary: "4/5 \xD7 1/2 = 4/10 = 2/5.",
        keyTakeaway: "When the numerator divides evenly by the whole number, divide it directly.",
        slpDimensions: ["procedural_fluency"],
        difficulty: { ...D_P6S, steps: 1 }
      },
      {
        id: "p6s_fdiv_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "How many 1/3-litre cups can be filled from 4 litres of water?",
        contextLabel: "Whole \xF7 proper fraction",
        canonicalAnswer: "12",
        unit: "cups",
        placeholder: "Number of cups",
        hints: {
          L0: "Set up the division: 4 \xF7 1/3.",
          L1: "Each 1 litre fills 3 one-third-litre cups.",
          L2: "Multiply 4 by the reciprocal of 1/3.",
          L3: "Notice dividing by a proper fraction gives a BIGGER answer than 4.",
          L4: "Example: 5 \xF7 1/2 = 5 \xD7 2 = 10."
        },
        solutionSummary: "4 \xF7 1/3 = 4 \xD7 3 = 12 cups.",
        keyTakeaway: "Dividing by a fraction less than 1 makes the quotient larger.",
        slpDimensions: ["conceptual_understanding", "problem_interpretation"],
        difficulty: D_P6S
      }
    ],
    independent: [
      {
        id: "p6s_fdiv_i1",
        purpose: "independent_check",
        interaction: "fraction_input",
        prompt: "Evaluate 2/3 \xF7 4/5 in simplest form without a calculator.",
        contextLabel: "Fraction \xF7 fraction",
        canonicalAnswer: "5/6",
        requireSimplified: true,
        placeholder: "a/b",
        hints: {
          L0: "Keep the first fraction, change \xF7 to \xD7, and flip the second fraction.",
          L1: "Write 2/3 \xD7 5/4.",
          L2: "Cross-cancel the common factor 2 between 2 and 4 before multiplying.",
          L3: "Multiply the remaining tops and bottoms.",
          L4: "Example: 3/4 \xF7 9/8 = 3/4 \xD7 8/9 = 2/3."
        },
        solutionSummary: "2/3 \xD7 5/4 = 10/12 = 5/6.",
        keyTakeaway: "Always flip the DIVISOR (second fraction), never the first.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P6S
      }
    ],
    transfer: {
      id: "p6s_fdiv_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A ribbon is 9/10 m long. It is cut into pieces of length 3/10 m each. How many pieces are there?",
      contextLabel: "Cutting equal pieces",
      canonicalAnswer: "3",
      unit: "pieces",
      placeholder: "Number of pieces",
      hints: {
        L0: "Divide total length by the length of one piece.",
        L1: "Write 9/10 \xF7 3/10.",
        L2: "Because the denominators match, you can simply divide the numerators (or multiply by reciprocal).",
        L3: "Check by multiplying your answer by 3/10 m.",
        L4: "Example: 8/9 \xF7 2/9 = 4 pieces."
      },
      solutionSummary: "9/10 \xF7 3/10 = 9/10 \xD7 10/3 = 3 pieces.",
      keyTakeaway: "When two fractions share the same denominator, divide numerator by numerator.",
      slpDimensions: ["transfer_of_learning", "strategy_selection"],
      difficulty: D_P6S
    },
    retention: {
      id: "p6s_fdiv_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Evaluate 6 \xF7 3/4 without a calculator.",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "8",
      placeholder: "Enter answer",
      hints: {
        L0: "Multiply 6 by the reciprocal of 3/4.",
        L1: "Set up 6 \xD7 4/3.",
        L2: "Cancel 3 into 6 first before multiplying by 4.",
        L3: "Result is a whole number.",
        L4: "Example: 9 \xF7 3/2 = 9 \xD7 2/3 = 6."
      },
      solutionSummary: "6 \xD7 4/3 = 2 \xD7 4 = 8.",
      keyTakeaway: "Cancel before multiplying to keep numbers small and accurate.",
      slpDimensions: ["knowledge_retention", "procedural_fluency"],
      difficulty: D_P6S
    },
    misconceptions: [
      { code: "flips_first_fraction", title: "Flipping the dividend instead of the divisor", remediation: 'Say aloud: "Keep the amount I start with, flip the piece size I divide by."' }
    ],
    parentHomeActivity: {
      title: "Measuring Cup Fractions",
      setting: "Kitchen baking or cooking",
      steps: "Fill a 1/2-cup or 1/3-cup scoop to see how many scoops make 2 full cups."
    }
  }),
  // 2. P6S Area and Volume: Area and Circumference of Circle (p. 44)
  buildSyllabusLesson({
    id: "p6s_circles_area_circ",
    code: "P6S-AV-01",
    title: "Area & Circumference of Circles, Semicircles & Quarter Circles",
    level: "P6",
    pathway: "Standard",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Area and Volume",
    officialTopicId: "moe25_p6s_av_1",
    officialSyllabusRef: "P6 Standard Area and Volume 1.1\u20131.3",
    officialPdfPage: 44,
    topic: "Area and Circumference of Circle",
    subtopic: "Circle, semicircle, quarter circle, and composite figures (using \u03C0 = 22/7)",
    estimatedMinutes: 14,
    prerequisites: ["p4_area_perim_composite"],
    summary: "Compute circumference (\u03C0d or 2\u03C0r) and area (\u03C0r\xB2) of circles, semicircles, quarter circles, and composite figures.",
    conceptSteps: [
      "Diameter d = 2 \xD7 radius r. Circumference C = \u03C0 \xD7 d = 2 \xD7 \u03C0 \xD7 r. Area A = \u03C0 \xD7 r \xD7 r.",
      "For the PERIMETER of a semicircle or quarter circle, ALWAYS add the straight edges (diameter or two radii) to the curved arc!",
      "Take \u03C0 = 22/7 whenever the radius or diameter is a multiple of 7 so calculations cancel cleanly."
    ],
    knowledgeComponents: ["Radius and diameter link", "Circumference \u03C0d / 2\u03C0r", "Area \u03C0r\xB2", "Semicircle/quarter-circle perimeter includes straight edges"],
    skills: ["Apply circle formulas accurately", "Compute area and perimeter of composite figures"],
    observableCompetency: "Find area and perimeter of circles, semicircles, quarter circles, and composite shapes.",
    slpDimensions: ["conceptual_understanding", "procedural_fluency", "multi_step_problem_solving"],
    difficultyVector: D_P6S,
    visual: {
      type: "angle_dial",
      caption: "Full circle = 360\xB0, semicircle = 180\xB0 (half), quarter circle = 90\xB0 (quarter).",
      defaultA: 90,
      defaultB: 180,
      defaultC: 360,
      unit: "\xB0"
    },
    workedExample: {
      problem: "Find the perimeter of a semicircle of diameter 14 cm. (Take \u03C0 = 22/7.)",
      steps: [
        { title: "Curved arc", expression: "1/2 \xD7 22/7 \xD7 14 = 22 cm", explanation: "Half of full circumference." },
        { title: "Add straight diameter", expression: "22 + 14 = 36 cm", explanation: "Perimeter encloses the entire shape." }
      ],
      finalAnswer: "36 cm"
    },
    guided: [
      {
        id: "p6s_cir_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Find the circumference of a circle with radius 7 cm. (Take \u03C0 = 22/7.)",
        contextLabel: "Circle circumference",
        canonicalAnswer: "44",
        unit: "cm",
        placeholder: "Length in cm",
        hints: {
          L0: "Use C = 2 \xD7 \u03C0 \xD7 r.",
          L1: "Substitute \u03C0 = 22/7 and r = 7.",
          L2: "Cancel the 7 in the denominator with the radius 7.",
          L3: "Multiply the remaining two numbers.",
          L4: "Example: for r = 14 cm, C = 2 \xD7 22/7 \xD7 14 = 88 cm."
        },
        solutionSummary: "2 \xD7 22/7 \xD7 7 = 2 \xD7 22 = 44 cm.",
        keyTakeaway: "Circumference uses 2\u03C0r (or \u03C0d), NOT \u03C0r\xB2.",
        slpDimensions: ["procedural_fluency"],
        difficulty: { ...D_P6S, steps: 1 }
      },
      {
        id: "p6s_cir_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Find the area of a circle with radius 7 cm. (Take \u03C0 = 22/7.)",
        contextLabel: "Circle area",
        canonicalAnswer: "154",
        unit: "cm\xB2",
        placeholder: "Area in cm\xB2",
        hints: {
          L0: "Use Area = \u03C0 \xD7 r \xD7 r.",
          L1: "Substitute \u03C0 = 22/7 and r = 7.",
          L2: "Cancel one 7 with the denominator, leaving 22 \xD7 7.",
          L3: "Compute 22 \xD7 7 carefully.",
          L4: "Example: for r = 14 cm, Area = 22/7 \xD7 14 \xD7 14 = 616 cm\xB2."
        },
        solutionSummary: "22/7 \xD7 7 \xD7 7 = 22 \xD7 7 = 154 cm\xB2.",
        keyTakeaway: "Area multiplies radius by itself (r \xD7 r), giving square units (cm\xB2).",
        slpDimensions: ["procedural_fluency"],
        difficulty: { ...D_P6S, steps: 1 }
      }
    ],
    independent: [
      {
        id: "p6s_cir_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Find the PERIMETER of a semicircle with diameter 14 cm. (Take \u03C0 = 22/7.)",
        contextLabel: "Semicircle perimeter",
        canonicalAnswer: "36",
        unit: "cm",
        placeholder: "Perimeter in cm",
        hints: {
          L0: "A semicircle has a curved edge AND a flat straight edge.",
          L1: "Curved arc = 1/2 \xD7 \u03C0 \xD7 d = 1/2 \xD7 22/7 \xD7 14.",
          L2: "Remember to add the straight diameter of 14 cm!",
          L3: "Combine arc length + diameter.",
          L4: "Example: semicircle of d = 28 cm has arc 44 cm + diameter 28 cm = 72 cm."
        },
        solutionSummary: "Arc = 22 cm; diameter = 14 cm; perimeter = 22 + 14 = 36 cm.",
        keyTakeaway: "Never forget the straight edge(s) when finding perimeter of a semicircle or quadrant.",
        slpDimensions: ["conceptual_understanding", "multi_step_problem_solving"],
        difficulty: D_P6S
      }
    ],
    transfer: {
      id: "p6s_cir_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A square of side 14 cm has a semicircle of diameter 14 cm attached to one side. Find the total AREA of the composite figure in cm\xB2. (Take \u03C0 = 22/7.)",
      contextLabel: "Composite square + semicircle",
      canonicalAnswer: "273",
      unit: "cm\xB2",
      placeholder: "Total area in cm\xB2",
      hints: {
        L0: "Break the figure into a square and a semicircle.",
        L1: "Area of square = 14 \xD7 14.",
        L2: "The semicircle has diameter 14 cm, so its radius is 7 cm. Area = 1/2 \xD7 \u03C0 \xD7 r \xD7 r.",
        L3: "Add the square area and the semicircle area together.",
        L4: "Example: square (100) + semicircle (39) = 139."
      },
      solutionSummary: "Square = 196 cm\xB2; semicircle = 1/2 \xD7 22/7 \xD7 7 \xD7 7 = 77 cm\xB2; total = 273 cm\xB2.",
      keyTakeaway: "Always halve the diameter to find radius BEFORE applying \u03C0r\xB2.",
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      difficulty: { ...D_P6S, steps: 3 }
    },
    retention: {
      id: "p6s_cir_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Find the area of a quarter circle of radius 14 cm. (Take \u03C0 = 22/7.)",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "154",
      unit: "cm\xB2",
      placeholder: "Area in cm\xB2",
      hints: {
        L0: "A quarter circle is 1/4 of a full circle.",
        L1: "Use Area = 1/4 \xD7 \u03C0 \xD7 r \xD7 r.",
        L2: "Cancel 7 with one 14, and simplify 1/4 with the remaining even factors.",
        L3: "Compute 22 \xD7 7 at the end.",
        L4: "Example: quarter circle r = 7 has area 1/4 \xD7 154 = 38.5 cm\xB2."
      },
      solutionSummary: "1/4 \xD7 22/7 \xD7 14 \xD7 14 = 1/4 \xD7 616 = 154 cm\xB2.",
      keyTakeaway: "Scale full circle area by 1/2 for semicircle and 1/4 for quarter circle.",
      slpDimensions: ["knowledge_retention", "procedural_fluency"],
      difficulty: D_P6S
    },
    misconceptions: [
      { code: "forgot_straight_edge", title: "Forgetting the straight diameter/radii in semicircle perimeter", remediation: "Trace your finger all the way around the closed boundary and count curved + straight pieces." },
      { code: "used_diameter_as_radius", title: "Plugging diameter directly into \u03C0r\xB2", remediation: "Always write r = ___ and d = ___ at the start of every circle question." }
    ],
    parentHomeActivity: {
      title: "Measure a Plate",
      setting: "Dining table with measuring tape",
      steps: "Measure across a round plate (diameter), halve it for the radius, and estimate its distance around using 3 \xD7 d."
    }
  }),
  // 3. P6S Area and Volume: Volume of Cube and Cuboid (p. 44)
  buildSyllabusLesson({
    id: "p6s_volume_roots",
    code: "P6S-AV-02",
    title: "Volume: Missing Dimension, Face Area, \u221A & \xB3\u221A",
    level: "P6",
    pathway: "Standard",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Area and Volume",
    officialTopicId: "moe25_p6s_av_2",
    officialSyllabusRef: "P6 Standard Area and Volume 2.1\u20132.5",
    officialPdfPage: 44,
    topic: "Volume of Cube and Cuboid",
    subtopic: "Finding missing edge/height/base area given volume; square root \u221A and cube root \xB3\u221A",
    estimatedMinutes: 12,
    prerequisites: ["p5s_volume_cuboid"],
    summary: "Reverse the volume formula to find missing dimensions, base area, or cube edge lengths using square roots (\u221A) and cube roots (\xB3\u221A).",
    conceptSteps: [
      "Height = Volume \xF7 Base Area (or Volume \xF7 (Length \xD7 Breadth)).",
      "If a square face has area A, its side length is \u221AA. If a cube has volume V, its edge is \xB3\u221AV.",
      "Check your root by multiplying back: e.g., 4 \xD7 4 \xD7 4 = 64, so \xB3\u221A64 = 4."
    ],
    knowledgeComponents: ["Missing dimension = V \xF7 (other dims)", "Height = V \xF7 base area", "Square root \u221A", "Cube root \xB3\u221A"],
    skills: ["Find missing cuboid edge or height", "Evaluate small perfect squares and cubes"],
    observableCompetency: "Find missing dimensions, face areas, and cube edges using division, \u221A, and \xB3\u221A.",
    slpDimensions: ["procedural_fluency", "logical_reasoning", "multi_step_problem_solving"],
    difficultyVector: D_P6S,
    visual: {
      type: "area_grid",
      caption: "Volume \xF7 height gives the area of the base layer; \u221A of a square base gives one edge.",
      defaultA: 6,
      defaultB: 6,
      unit: "cm"
    },
    workedExample: {
      problem: "A cuboid has volume 360 cm\xB3 and a square base of area 36 cm\xB2. Find its height and base edge.",
      steps: [
        { title: "Find height", expression: "360 \xF7 36 = 10 cm", explanation: "Height = Volume \xF7 Base Area." },
        { title: "Find base edge", expression: "\u221A36 = 6 cm", explanation: "6 \xD7 6 = 36." }
      ],
      finalAnswer: "height = 10 cm, edge = 6 cm"
    },
    guided: [
      {
        id: "p6s_vr_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A cube has a volume of 216 cm\xB3. Find the length of one edge of the cube (in cm).",
        contextLabel: "Cube root",
        canonicalAnswer: "6",
        unit: "cm",
        placeholder: "Edge in cm",
        hints: {
          L0: "Find a number e such that e \xD7 e \xD7 e = 216.",
          L1: "Try small cubes: 4\xB3 = 64, 5\xB3 = 125, ...",
          L2: "Test the next whole number after 5.",
          L3: "Do NOT divide 216 by 3!",
          L4: "Example: if a cube has volume 125 cm\xB3, its edge is \xB3\u221A125 = 5 cm."
        },
        solutionSummary: "6 \xD7 6 \xD7 6 = 216, so \xB3\u221A216 = 6 cm.",
        keyTakeaway: "Cube edge = \xB3\u221AVolume, never Volume \xF7 3.",
        slpDimensions: ["conceptual_understanding", "procedural_fluency"],
        difficulty: { ...D_P6S, steps: 1 }
      },
      {
        id: "p6s_vr_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A cuboid has volume 420 cm\xB3, length 10 cm, and breadth 7 cm. Find its height in cm.",
        contextLabel: "Missing height",
        canonicalAnswer: "6",
        unit: "cm",
        placeholder: "Height in cm",
        hints: {
          L0: "Find the base area (10 \xD7 7) first.",
          L1: "Height = Volume \xF7 Base Area.",
          L2: "Divide 420 by 70.",
          L3: "Check: 10 \xD7 7 \xD7 your answer = 420.",
          L4: "Example: 300 \xF7 (10 \xD7 6) = 5 cm."
        },
        solutionSummary: "420 \xF7 (10 \xD7 7) = 420 \xF7 70 = 6 cm.",
        keyTakeaway: "Always multiply the two known dimensions first, then divide volume by that area.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P6S
      }
    ],
    independent: [
      {
        id: "p6s_vr_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "A rectangular tank has volume 1 200 cm\xB3 and height 15 cm. Find the area of its base in cm\xB2.",
        contextLabel: "Missing base area",
        canonicalAnswer: "80",
        unit: "cm\xB2",
        placeholder: "Base area in cm\xB2",
        hints: {
          L0: "Volume = Base Area \xD7 Height.",
          L1: "So Base Area = Volume \xF7 Height.",
          L2: "Divide 1 200 by 15.",
          L3: "Base area uses cm\xB2.",
          L4: "Example: 900 \xF7 15 = 60 cm\xB2."
        },
        solutionSummary: "1 200 \xF7 15 = 80 cm\xB2.",
        keyTakeaway: "Base Area = Volume \xF7 Height.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P6S
      }
    ],
    transfer: {
      id: "p6s_vr_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A square-based cuboid has volume 320 cm\xB3 and height 5 cm. Find the length of one side of its square base (in cm).",
      contextLabel: "Volume \u2192 square base \u2192 \u221A",
      canonicalAnswer: "8",
      unit: "cm",
      placeholder: "Side in cm",
      hints: {
        L0: "Step 1: Find the area of the square base (Volume \xF7 Height).",
        L1: "320 \xF7 5 = 64 cm\xB2.",
        L2: "Step 2: Take the square root \u221A64 to find the side length.",
        L3: "Check: side \xD7 side \xD7 5 = 320.",
        L4: "Example: volume 245, height 5 \u2192 base area 49 \u2192 side \u221A49 = 7 cm."
      },
      solutionSummary: "Base area = 320 \xF7 5 = 64 cm\xB2; side = \u221A64 = 8 cm.",
      keyTakeaway: "Chain Volume \xF7 Height \u2192 \u221AArea for square-based cuboids.",
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      difficulty: { ...D_P6S, steps: 2 }
    },
    retention: {
      id: "p6s_vr_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Evaluate \u221A81 + \xB3\u221A27.",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "12",
      placeholder: "Enter sum",
      hints: {
        L0: "Find each root separately first.",
        L1: "Which number times itself makes 81?",
        L2: "Which number cubed makes 27?",
        L3: "Add the two root values together.",
        L4: "Example: \u221A49 + \xB3\u221A8 = 7 + 2 = 9."
      },
      solutionSummary: "9 + 3 = 12.",
      keyTakeaway: "Memorise small squares (1\u201312\xB2) and cubes (1\u20136\xB3) for speed.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P6S
    },
    misconceptions: [
      { code: "dividing_by_3_for_cuberoot", title: "Dividing by 3 instead of finding \xB3\u221A", remediation: "Always test by cubing your answer (e \xD7 e \xD7 e) to verify it matches the volume." }
    ],
    parentHomeActivity: {
      title: "Cube Number Guessing Game",
      setting: "Car ride or dinner table",
      steps: "Call out 8, 27, 64, 125, 216 and race to name the edge length of the matching cube."
    }
  }),
  // 4. P6S Geometry: Special Quadrilaterals (p. 44)
  buildSyllabusLesson({
    id: "p6s_composite_quad_angles",
    code: "P6S-GE-01",
    title: "Composite Figures: Unknown Angles in Special Quadrilaterals",
    level: "P6",
    pathway: "Standard",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Geometry",
    officialTopicId: "moe25_p6s_geo_1",
    officialSyllabusRef: "P6 Standard Geometry 1.1",
    officialPdfPage: 44,
    topic: "Special Quadrilaterals",
    subtopic: "Composite unknown angles involving square, rectangle, triangle, parallelogram, rhombus, and trapezium",
    estimatedMinutes: 13,
    prerequisites: ["p5s_triangle_angles", "p5s_quadrilaterals"],
    summary: "Combine properties of squares, rectangles, triangles, parallelograms, rhombuses, and trapeziums to find unknown angles in composite figures.",
    conceptSteps: [
      "Mark every known property right on the diagram: right angles (90\xB0), equal side ticks, parallel arrows, and equilateral corners (60\xB0).",
      "Look for bridge angles linking two shapes: straight line (180\xB0), around a point (360\xB0), or vertically opposite.",
      "Solve step by step, writing down the geometric reason for each angle you find."
    ],
    knowledgeComponents: ["Chaining shape properties", "Bridge angles across composite shapes", "Isosceles triangles from shared equal sides"],
    skills: ["Decompose composite geometry figures", "Justify multi-step angle calculations"],
    observableCompetency: "Calculate unknown angles in composite figures combining special quadrilaterals and triangles.",
    slpDimensions: ["multi_step_problem_solving", "logical_reasoning", "transfer_of_learning"],
    difficultyVector: D_P6S,
    visual: {
      type: "angle_dial",
      caption: "Bridge known corner angles across straight lines (180\xB0) or full points (360\xB0).",
      defaultA: 150,
      defaultB: 180,
      defaultC: 360,
      unit: "\xB0"
    },
    workedExample: {
      problem: "A square ABCD shares side CD with an equilateral triangle CDE outside the square. Find reflex angle \u2220ADE or interior \u2220ADE.",
      steps: [
        { title: "Square corner", expression: "\u2220ADC = 90\xB0", explanation: "All corners of a square are 90\xB0." },
        { title: "Equilateral corner", expression: "\u2220CDE = 60\xB0", explanation: "All angles in an equilateral triangle are 60\xB0." },
        { title: "Add adjacent angles", expression: "\u2220ADE = 90\xB0 + 60\xB0 = 150\xB0", explanation: "Combine across shared side CD." }
      ],
      finalAnswer: "150\xB0"
    },
    guided: [
      {
        id: "p6s_cq_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A square ABCD shares side AB with an equilateral triangle ABE drawn OUTSIDE the square. Find \u2220CBE (via point B) in degrees.",
        contextLabel: "Square + equilateral triangle",
        canonicalAnswer: "150",
        unit: "\xB0",
        placeholder: "Degrees",
        hints: {
          L0: "Look at the two angles meeting side-by-side at corner B.",
          L1: "One angle is inside the square (90\xB0); the other is inside the equilateral triangle (60\xB0).",
          L2: "Add those two adjacent angles together.",
          L3: "Since ABE is outside the square, the total is obtuse.",
          L4: "Example: a rectangle corner (90\xB0) beside a 50\xB0 triangle angle gives 140\xB0."
        },
        solutionSummary: "90\xB0 + 60\xB0 = 150\xB0.",
        keyTakeaway: "Shared edges mean adjacent corner angles simply add (outside) or subtract (inside).",
        slpDimensions: ["multi_step_problem_solving", "logical_reasoning"],
        difficulty: D_P6S
      },
      {
        id: "p6s_cq_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "In the same figure (square ABCD + outside equilateral triangle ABE), note BC = BE. Find \u2220BCE in isosceles triangle BCE (in degrees).",
        contextLabel: "Hidden isosceles triangle",
        canonicalAnswer: "15",
        unit: "\xB0",
        placeholder: "Degrees",
        hints: {
          L0: "Why is BC = BE? Both equal the shared square side AB!",
          L1: "Triangle BCE is isosceles with unequal angle \u2220CBE = 150\xB0.",
          L2: "Subtract 150\xB0 from 180\xB0, then divide equally by 2.",
          L3: "Each base angle must be very acute.",
          L4: "Example: an isosceles triangle with top angle 140\xB0 has base angles (180 \u2212 140) \xF7 2 = 20\xB0."
        },
        solutionSummary: "(180\xB0 \u2212 150\xB0) \xF7 2 = 30\xB0 \xF7 2 = 15\xB0.",
        keyTakeaway: "Always tick equal sides! A shared edge between a square and equilateral triangle creates hidden isosceles triangles.",
        slpDimensions: ["logical_reasoning", "multi_step_problem_solving"],
        difficulty: { ...D_P6S, reasoningDemand: 4 }
      }
    ],
    independent: [
      {
        id: "p6s_cq_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "In parallelogram PQRS, \u2220P = 70\xB0 and diagonal QS makes \u2220PQS = 45\xB0. Find \u2220PSQ in degrees.",
        contextLabel: "Parallelogram + triangle",
        canonicalAnswer: "65",
        unit: "\xB0",
        placeholder: "Degrees",
        hints: {
          L0: "Look inside triangle PQS.",
          L1: "You already know \u2220P = 70\xB0 and \u2220PQS = 45\xB0.",
          L2: "Use the angle sum of a triangle (180\xB0).",
          L3: "Subtract the sum of the two known angles from 180\xB0.",
          L4: "Example: in a triangle with 60\xB0 and 50\xB0, the third angle is 70\xB0."
        },
        solutionSummary: "180\xB0 \u2212 (70\xB0 + 45\xB0) = 180\xB0 \u2212 115\xB0 = 65\xB0.",
        keyTakeaway: "Focus on the single triangle containing the unknown angle first.",
        slpDimensions: ["logical_reasoning", "procedural_fluency"],
        difficulty: D_P6S
      }
    ],
    transfer: {
      id: "p6s_cq_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A rhombus ABCD meets a rectangle BCEF at corner B along a straight line. If \u2220ABC = 68\xB0 and \u2220CBF = 90\xB0, find the remaining gap angle on the straight line (in degrees).",
      contextLabel: "Rhombus + rectangle gap",
      canonicalAnswer: "22",
      unit: "\xB0",
      placeholder: "Degrees",
      hints: {
        L0: "Three angles lie on the straight line (180\xB0): 68\xB0, 90\xB0, and the gap angle.",
        L1: "Add 68\xB0 and 90\xB0 first.",
        L2: "Subtract that sum from 180\xB0.",
        L3: "Notice 180\xB0 \u2212 90\xB0 leaves 90\xB0 to share with 68\xB0.",
        L4: "Example: 180\xB0 \u2212 90\xB0 \u2212 60\xB0 = 30\xB0."
      },
      solutionSummary: "180\xB0 \u2212 90\xB0 \u2212 68\xB0 = 22\xB0.",
      keyTakeaway: "Combine parallel/corner facts with the 180\xB0 straight-line bridge.",
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      difficulty: D_P6S
    },
    retention: {
      id: "p6s_cq_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "In trapezium ABCD (AB \u2225 DC), \u2220A = 112\xB0. Find \u2220D in degrees.",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "68",
      unit: "\xB0",
      placeholder: "Degrees",
      hints: {
        L0: "\u2220A and \u2220D lie between parallel sides AB and DC.",
        L1: "Co-interior angles between parallel lines sum to 180\xB0.",
        L2: "Subtract 112\xB0 from 180\xB0.",
        L3: "Check: 112 + answer = 180.",
        L4: "Example: 180\xB0 \u2212 120\xB0 = 60\xB0."
      },
      solutionSummary: "180\xB0 \u2212 112\xB0 = 68\xB0.",
      keyTakeaway: "Always identify parallel sides first to unlock 180\xB0 angle pairs.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P6S
    },
    misconceptions: [
      { code: "missed_shared_equal_side", title: "Overlooking equal sides shared by two shapes", remediation: "Put matching tick marks on every equal side immediately before calculating any angle." }
    ],
    parentHomeActivity: {
      title: "Tangram Angle Check",
      setting: "Paper tangram or cut-out shapes",
      steps: "Place a square next to a triangle edge-to-edge and add the two corner angles that touch."
    }
  }),
  // ==================== P6 FOUNDATION (7 topics) ====================
  // 5. P6F Fractions: Fraction and Division (p. 49)
  buildSyllabusLesson({
    id: "p6f_frac_division",
    code: "P6F-FR-01",
    title: "Fractions as Division & Converting to Decimals",
    level: "P6",
    pathway: "Foundation",
    strand: "Fractions & Decimals",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Fractions",
    officialTopicId: "moe25_p6f_frac_1",
    officialSyllabusRef: "P6 Foundation Fractions 1.1\u20131.2",
    officialPdfPage: 49,
    topic: "Fraction and Division",
    subtopic: "Dividing a whole number by a whole number as a fraction; expressing fractions as decimals",
    estimatedMinutes: 9,
    prerequisites: ["p5f_mixed_improper"],
    summary: "Write whole-number division as a fraction (a \xF7 b = a/b) and convert simple fractions into decimals.",
    conceptSteps: [
      "Sharing a items among b people gives a \xF7 b = a/b.",
      "To convert a fraction to a decimal, scale the denominator to 10 or 100 (or divide top by bottom)."
    ],
    knowledgeComponents: ["a \xF7 b = a/b", "Converting common fractions to decimals"],
    skills: ["Write division as fraction", "Convert fractions to exact decimals"],
    observableCompetency: "Express whole-number division as fractions and convert fractions to decimals.",
    slpDimensions: ["conceptual_understanding", "representation_skills"],
    difficultyVector: D_P6F,
    visual: {
      type: "fraction_strips",
      caption: "Sharing 1 whole into 4 equal parts gives 1/4 = 0.25.",
      defaultA: 1,
      defaultB: 4,
      defaultC: 8,
      unit: "wholes"
    },
    workedExample: {
      problem: "Express 3 \xF7 5 as a fraction and a decimal.",
      steps: [
        { title: "Write as fraction", expression: "3 \xF7 5 = 3/5", explanation: "Dividend on top, divisor on bottom." },
        { title: "Make tenths", expression: "3/5 = 6/10 = 0.6", explanation: "Multiply top and bottom by 2." }
      ],
      finalAnswer: "3/5 = 0.6"
    },
    guided: [
      {
        id: "p6f_fd_g1",
        purpose: "guided_practice",
        interaction: "fraction_input",
        prompt: "2 cakes are shared equally among 5 children. What fraction of a cake does each child get?",
        contextLabel: "Sharing cakes",
        canonicalAnswer: "2/5",
        placeholder: "a/b",
        hints: {
          L0: "What is being shared? That number goes on top.",
          L1: "Divide 2 cakes by 5 children.",
          L2: "Write as a fraction: dividend over divisor.",
          L3: "Each child gets less than 1 whole cake.",
          L4: "Example: 3 cakes among 4 children = 3/4."
        },
        solutionSummary: "2 \xF7 5 = 2/5 of a cake.",
        keyTakeaway: "Thing being shared \xF7 number of groups = numerator / denominator.",
        slpDimensions: ["conceptual_understanding"],
        difficulty: D_P6F
      },
      {
        id: "p6f_fd_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Express 4/5 as a decimal.",
        contextLabel: "Fraction to decimal",
        canonicalAnswer: "0.8",
        placeholder: "e.g. 0.5",
        hints: {
          L0: "Change the denominator 5 to 10.",
          L1: "Multiply both top and bottom by 2.",
          L2: "Write the resulting tenths as a decimal.",
          L3: "One decimal place.",
          L4: "Example: 2/5 = 4/10 = 0.4."
        },
        solutionSummary: "4/5 = 8/10 = 0.8.",
        keyTakeaway: "To turn fifths into tenths, double both top and bottom.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P6F
      }
    ],
    independent: [
      {
        id: "p6f_fd_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Express 3 \xF7 2 as a decimal.",
        contextLabel: "Improper quotient as decimal",
        canonicalAnswer: "1.5",
        placeholder: "Enter decimal",
        hints: {
          L0: "Write 3 \xF7 2 as a mixed number first.",
          L1: "3/2 = 1 whole and 1/2.",
          L2: "Replace 1/2 with 0.5.",
          L3: "Combine the whole number and decimal.",
          L4: "Example: 5 \xF7 2 = 2 1/2 = 2.5."
        },
        solutionSummary: "3 \xF7 2 = 1 1/2 = 1.5.",
        keyTakeaway: "Whole-number part first, then convert the leftover fraction.",
        slpDimensions: ["representation_skills"],
        difficulty: D_P6F
      }
    ],
    transfer: {
      id: "p6f_fd_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A 5 m rope is cut into 4 equal pieces. How long is each piece in metres (as a decimal)?",
      contextLabel: "Rope sharing",
      canonicalAnswer: "1.25",
      unit: "m",
      placeholder: "Decimal in metres",
      hints: {
        L0: "Set up 5 \xF7 4.",
        L1: "Convert 5/4 into a mixed number: 1 whole and 1/4.",
        L2: "Recall 1/4 as a decimal.",
        L3: "Combine whole + decimal.",
        L4: "Example: 9 \xF7 4 = 2 1/4 = 2.25."
      },
      solutionSummary: "5 \xF7 4 = 1 1/4 = 1.25 m.",
      keyTakeaway: "Total length \xF7 equal pieces = length per piece.",
      slpDimensions: ["transfer_of_learning"],
      difficulty: D_P6F
    },
    retention: {
      id: "p6f_fd_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Express 3/4 as a decimal.",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "0.75",
      placeholder: "Enter decimal",
      hints: {
        L0: "Think of 3 quarters of a dollar.",
        L1: "Scale 4 up to 100 by multiplying by 25.",
        L2: "Multiply 3 by 25 as well.",
        L3: "Two decimal places.",
        L4: "Example: 1/4 = 0.25."
      },
      solutionSummary: "3/4 = 75/100 = 0.75.",
      keyTakeaway: "Remember: 1/4 = 0.25, 1/2 = 0.5, 3/4 = 0.75.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P6F
    },
    misconceptions: [
      { code: "swapped_top_bottom", title: "Writing divisor on top", remediation: 'Always read "___ shared among ___" \u2014 first number goes on top.' }
    ],
    parentHomeActivity: {
      title: "Sharing Toast",
      setting: "Breakfast table",
      steps: "Ask how much toast each person gets when 3 slices are shared between 2 people, as a fraction and decimal."
    }
  }),
  // 6. P6F Fractions: Four Operations (p. 49)
  buildSyllabusLesson({
    id: "p6f_frac_ops",
    code: "P6F-FR-02",
    title: "Dividing Simple Fractions",
    level: "P6",
    pathway: "Foundation",
    strand: "Fractions & Decimals",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Fractions",
    officialTopicId: "moe25_p6f_frac_2",
    officialSyllabusRef: "P6 Foundation Fractions 2.1\u20132.2",
    officialPdfPage: 49,
    topic: "Four Operations",
    subtopic: "Dividing a proper fraction by a whole number; whole/proper fraction by a proper fraction",
    estimatedMinutes: 10,
    prerequisites: ["p6f_frac_division"],
    summary: "Divide simple proper fractions by whole numbers and whole/proper fractions by proper fractions using visual models and reciprocals.",
    conceptSteps: [
      "Dividing by a whole number n = multiplying by 1/n.",
      "Dividing by a fraction = keeping the first number and multiplying by the flipped second fraction."
    ],
    knowledgeComponents: ["Proper fraction \xF7 whole", "Whole \xF7 unit fraction", "Simple fraction \xF7 fraction"],
    skills: ["Use Keep-Change-Flip safely", "Simplify final answers"],
    observableCompetency: "Compute Foundation fraction divisions accurately.",
    slpDimensions: ["procedural_fluency", "conceptual_understanding"],
    difficultyVector: D_P6F,
    visual: {
      type: "fraction_strips",
      caption: "Count how many smaller unit pieces fit inside the whole bar.",
      defaultA: 1,
      defaultB: 2,
      defaultC: 4,
      unit: "whole"
    },
    workedExample: {
      problem: "Find 3 \xF7 1/2.",
      steps: [
        { title: "Keep\u2013Change\u2013Flip", expression: "3 \xF7 1/2 = 3 \xD7 2/1", explanation: "Keep 3, change \xF7 to \xD7, and flip 1/2 to 2/1." },
        { title: "Multiply", expression: "3 \xD7 2 = 6", explanation: "Each whole contains 2 halves, so 3 wholes contain 6 halves." }
      ],
      finalAnswer: "6"
    },
    guided: [
      {
        id: "p6f_fo_g1",
        purpose: "guided_practice",
        interaction: "fraction_input",
        prompt: "Find 1/2 \xF7 3 in simplest form.",
        contextLabel: "Fraction \xF7 whole",
        canonicalAnswer: "1/6",
        requireSimplified: true,
        placeholder: "a/b",
        hints: {
          L0: "Rewrite \xF7 3 as \xD7 1/3.",
          L1: "Multiply the tops and multiply the bottoms.",
          L2: "Half of a third is one smaller piece.",
          L3: "Denominator becomes 2 \xD7 3.",
          L4: "Example: 1/2 \xF7 2 = 1/4."
        },
        solutionSummary: "1/2 \xD7 1/3 = 1/6.",
        keyTakeaway: "Sharing a fraction among more people makes each share smaller.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P6F
      },
      {
        id: "p6f_fo_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Find 2 \xF7 1/4.",
        contextLabel: "Whole \xF7 unit fraction",
        canonicalAnswer: "8",
        placeholder: "Enter answer",
        hints: {
          L0: "How many quarters are in 1 whole?",
          L1: "There are 4 quarters in 1 whole.",
          L2: "Multiply 2 by 4.",
          L3: "Check: 8 quarters make 2 wholes.",
          L4: "Example: 3 \xF7 1/4 = 12."
        },
        solutionSummary: "2 \xD7 4 = 8.",
        keyTakeaway: "Multiply the whole number by the denominator of the unit fraction.",
        slpDimensions: ["conceptual_understanding"],
        difficulty: D_P6F
      }
    ],
    independent: [
      {
        id: "p6f_fo_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Find 3/4 \xF7 1/4.",
        contextLabel: "Same-denominator division",
        canonicalAnswer: "3",
        placeholder: "Enter answer",
        hints: {
          L0: "Ask: how many 1/4 pieces fit inside 3/4?",
          L1: "You can multiply 3/4 \xD7 4/1.",
          L2: "Cancel the 4s.",
          L3: "Just count the quarters!",
          L4: "Example: 2/5 \xF7 1/5 = 2."
        },
        solutionSummary: "3/4 \xF7 1/4 = 3.",
        keyTakeaway: "Count how many unit fractions fit inside the starting fraction.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P6F
      }
    ],
    transfer: {
      id: "p6f_fo_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A bottle has 5 \u2113 of milk. How many 1/2-litre glasses can it fill?",
      contextLabel: "Pouring glasses",
      canonicalAnswer: "10",
      unit: "glasses",
      placeholder: "Glasses",
      hints: {
        L0: "Write 5 \xF7 1/2.",
        L1: "Each 1 litre fills 2 half-litre glasses.",
        L2: "Multiply 5 by 2.",
        L3: "Check: 10 half-litres = 5 litres.",
        L4: "Example: 4 \u2113 fills 8 half-litre glasses."
      },
      solutionSummary: "5 \xF7 1/2 = 5 \xD7 2 = 10 glasses.",
      keyTakeaway: "Keep the whole, flip the fraction, multiply.",
      slpDimensions: ["transfer_of_learning"],
      difficulty: D_P6F
    },
    retention: {
      id: "p6f_fo_r1",
      purpose: "retention_check",
      interaction: "fraction_input",
      prompt: "Evaluate 2/5 \xF7 2 in simplest form.",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "1/5",
      requireSimplified: true,
      placeholder: "a/b",
      hints: {
        L0: "Sharing 2 fifths between 2 people gives how many fifths each?",
        L1: "Divide numerator 2 by 2.",
        L2: "Keep the denominator 5.",
        L3: "Already simplest form.",
        L4: "Example: 4/7 \xF7 2 = 2/7."
      },
      solutionSummary: "2/5 \xF7 2 = 1/5.",
      keyTakeaway: "When the numerator is divisible by the whole, divide the numerator directly.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P6F
    },
    misconceptions: [
      { code: "dividing_denom", title: "Multiplying whole \xD7 numerator instead of denominator", remediation: "Always write the whole number as n/1, flip it to 1/n, then multiply." }
    ],
    parentHomeActivity: {
      title: "Half-Cup Scoops",
      setting: "Kitchen baking",
      steps: "Use a 1/2-cup scoop to fill a bowl with 3 cups of water and count the scoops (6!)."
    }
  }),
  // 7. P6F Decimals: Multiplication and Division (p. 49)
  buildSyllabusLesson({
    id: "p6f_dec_mult_div",
    code: "P6F-DE-01",
    title: "Multiplying & Dividing Decimals & Rounding",
    level: "P6",
    pathway: "Foundation",
    strand: "Fractions & Decimals",
    moeStrand: "Number and Algebra",
    moeSubStrand: "Decimals",
    officialTopicId: "moe25_p6f_dec_1",
    officialSyllabusRef: "P6 Foundation Decimals 1.1\u20131.3",
    officialPdfPage: 49,
    topic: "Multiplication and Division",
    subtopic: "\xD7/\xF7 decimals, whole \xF7 whole as decimal (no calculator), and rounding answers",
    estimatedMinutes: 10,
    prerequisites: ["p5f_dec_ops"],
    summary: "Multiply and divide decimals cleanly, express whole \xF7 whole as a decimal, and round answers to the requested accuracy.",
    conceptSteps: [
      "When multiplying a decimal by a whole number, multiply normally then place the decimal point back.",
      "When dividing a decimal by a whole number, line the answer\u2019s decimal point directly above the dividend\u2019s point.",
      "To round to 1 d.p., check the hundredths digit (5+ rounds up)."
    ],
    knowledgeComponents: ["Decimal \xD7 whole", "Decimal \xF7 whole", "Rounding quotients"],
    skills: ["Place decimal point accurately", "Round decimal answers"],
    observableCompetency: "Multiply and divide decimals and round answers to the specified degree of accuracy.",
    slpDimensions: ["procedural_fluency", "self_monitoring"],
    difficultyVector: D_P6F,
    visual: {
      type: "place_value",
      caption: "Keep the decimal point aligned carefully across every place-value column.",
      defaultA: 1,
      defaultB: 2,
      defaultC: 5,
      unit: "decimals"
    },
    workedExample: {
      problem: "Find 1.25 \xD7 4 and 4.8 \xF7 4.",
      steps: [
        { title: "Multiply", expression: "125 \xD7 4 = 500 \u2192 5.00 = 5", explanation: "Place 2 decimal places back." },
        { title: "Divide", expression: "4.8 \xF7 4 = 1.2", explanation: "4 \xF7 4 = 1; 0.8 \xF7 4 = 0.2." }
      ],
      finalAnswer: "5; 1.2"
    },
    guided: [
      {
        id: "p6f_dmd_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Calculate 1.5 \xD7 4.",
        contextLabel: "Decimal \xD7 whole",
        canonicalAnswer: "6",
        placeholder: "Enter answer",
        hints: {
          L0: "Multiply 15 \xD7 4 first.",
          L1: "15 \xD7 4 = 60.",
          L2: "Put 1 decimal place back.",
          L3: "Drop the trailing .0 to get a whole number.",
          L4: "Example: 2.5 \xD7 4 = 10."
        },
        solutionSummary: "1.5 \xD7 4 = 6.0 = 6.",
        keyTakeaway: "Multiply digits as whole numbers first, then count decimal places back.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P6F
      },
      {
        id: "p6f_dmd_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Calculate 6.4 \xF7 2.",
        contextLabel: "Decimal \xF7 whole",
        canonicalAnswer: "3.2",
        placeholder: "Enter decimal",
        hints: {
          L0: "Divide the ones (6) and the tenths (4) separately.",
          L1: "Keep the decimal point straight between them.",
          L2: "6 \xF7 2 = 3; 4 \xF7 2 = 2.",
          L3: "Write one decimal place.",
          L4: "Example: 8.6 \xF7 2 = 4.3."
        },
        solutionSummary: "6.4 \xF7 2 = 3.2.",
        keyTakeaway: "Line up the decimal point directly above the dividend.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P6F
      }
    ],
    independent: [
      {
        id: "p6f_dmd_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "Divide 7 by 2 without a calculator. Give your answer as a decimal.",
        contextLabel: "Whole \xF7 whole as decimal",
        canonicalAnswer: "3.5",
        placeholder: "Enter decimal",
        hints: {
          L0: "Write 7 as 7.0 before dividing by 2.",
          L1: "2 goes into 7 three times with remainder 1.",
          L2: "Bring down the 0 to make 10 tenths \xF7 2.",
          L3: "Put the decimal point after the 3.",
          L4: "Example: 5 \xF7 2 = 2.5."
        },
        solutionSummary: "7.0 \xF7 2 = 3.5.",
        keyTakeaway: "Attach .0 to keep dividing whole numbers cleanly into decimals.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P6F
      }
    ],
    transfer: {
      id: "p6f_dmd_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "3 identical pens cost $4.50. What is the cost of 1 pen in dollars (as a decimal)?",
      contextLabel: "Unit price",
      canonicalAnswer: "1.5",
      acceptedEquivalents: ["1.50"],
      unit: "$",
      placeholder: "e.g. 1.25",
      hints: {
        L0: "Divide total cost by number of pens.",
        L1: "4.50 \xF7 3.",
        L2: "3 goes into 4 once with 1.50 left.",
        L3: "1.50 \xF7 3 = 0.50.",
        L4: "Example: 3 books for $6.30 means $2.10 each."
      },
      solutionSummary: "$4.50 \xF7 3 = $1.50.",
      keyTakeaway: "Check unit price by multiplying back by the item count.",
      slpDimensions: ["transfer_of_learning"],
      difficulty: D_P6F
    },
    retention: {
      id: "p6f_dmd_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Round 2.38 to 1 decimal place.",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "2.4",
      placeholder: "1 d.p.",
      hints: {
        L0: "Look at the hundredths digit (8).",
        L1: "Since 8 \u2265 5, round the tenths digit up.",
        L2: "3 tenths becomes 4 tenths.",
        L3: "Stop at 1 decimal place.",
        L4: "Example: 3.47 \u2248 3.5."
      },
      solutionSummary: "2.38 \u2248 2.4 (1 d.p.).",
      keyTakeaway: "5 or more rounds up; 4 or less rounds down.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P6F
    },
    misconceptions: [
      { code: "dropped_point_mult", title: "Forgetting to restore decimal places", remediation: "Always estimate first (e.g. 1.5 \xD7 4 \u2248 6) to verify where the decimal point belongs." }
    ],
    parentHomeActivity: {
      title: "Splitting a Bill",
      setting: "Cafe or hawker drink stall",
      steps: "Split a $4.80 or $6.40 pack equally by 2 or 4 in your head to practise decimal division."
    }
  }),
  // 8. P6F Area and Volume: Area of Triangle (p. 49)
  buildSyllabusLesson({
    id: "p6f_area_triangle",
    code: "P6F-AV-01",
    title: "Area of a Triangle (\xBD \xD7 Base \xD7 Height)",
    level: "P6",
    pathway: "Foundation",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Area and Volume",
    officialTopicId: "moe25_p6f_av_1",
    officialSyllabusRef: "P6 Foundation Area and Volume 1.1\u20131.3",
    officialPdfPage: 49,
    topic: "Area of Triangle",
    subtopic: "Identifying base & perpendicular height, triangle area, and composite sq/rect/tri",
    estimatedMinutes: 10,
    prerequisites: ["p5f_perimeter_area_simple"],
    summary: "Identify the perpendicular base and height pair, apply Area = \xBD \xD7 b \xD7 h, and solve simple composite figures.",
    conceptSteps: [
      "A triangle fills exactly half of the rectangle sharing the same base and height.",
      "Area of triangle = 1/2 \xD7 base \xD7 height.",
      "The height MUST meet the base at a 90\xB0 right angle (perpendicular)."
    ],
    knowledgeComponents: ["Perpendicular base-height pair", "\xBD \xD7 base \xD7 height formula", "Composite square/rectangle + triangle"],
    skills: ["Compute triangle area", "Combine areas of simple composite figures"],
    observableCompetency: "Find areas of triangles and simple composite figures made of squares, rectangles, and triangles.",
    slpDimensions: ["conceptual_understanding", "procedural_fluency"],
    difficultyVector: D_P6F,
    visual: {
      type: "area_grid",
      caption: "Cut the rectangle diagonally \u2014 each triangle takes up exactly half its area!",
      defaultA: 6,
      defaultB: 4,
      unit: "cm"
    },
    workedExample: {
      problem: "A triangle has base 8 cm and perpendicular height 5 cm. Find its area.",
      steps: [
        { title: "Multiply base \xD7 height", expression: "8 \xD7 5 = 40", explanation: "Rectangle area." },
        { title: "Take half", expression: "40 \xF7 2 = 20 cm\xB2", explanation: "Triangle is half the rectangle." }
      ],
      finalAnswer: "20 cm\xB2"
    },
    guided: [
      {
        id: "p6f_at_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Find the area of a triangle with base 10 cm and height 6 cm.",
        contextLabel: "Triangle area",
        canonicalAnswer: "30",
        unit: "cm\xB2",
        placeholder: "Area in cm\xB2",
        hints: {
          L0: "Use Area = 1/2 \xD7 base \xD7 height.",
          L1: "Multiply 10 \xD7 6 first.",
          L2: "Now divide that product by 2.",
          L3: "Do NOT forget the 1/2!",
          L4: "Example: base 8, height 4 \u2192 (8 \xD7 4) \xF7 2 = 16 cm\xB2."
        },
        solutionSummary: "1/2 \xD7 10 \xD7 6 = 30 cm\xB2.",
        keyTakeaway: "Always divide base \xD7 height by 2 for a triangle.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P6F
      },
      {
        id: "p6f_at_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A right-angled triangle has perpendicular sides 4 cm and 9 cm. What is its area in cm\xB2?",
        contextLabel: "Right-angled triangle",
        canonicalAnswer: "18",
        unit: "cm\xB2",
        placeholder: "Area in cm\xB2",
        hints: {
          L0: "The two perpendicular sides act directly as base and height.",
          L1: "Multiply 4 \xD7 9.",
          L2: "Divide by 2.",
          L3: "Units are cm\xB2.",
          L4: "Example: sides 6 cm and 5 cm \u2192 (6 \xD7 5) \xF7 2 = 15 cm\xB2."
        },
        solutionSummary: "1/2 \xD7 4 \xD7 9 = 18 cm\xB2.",
        keyTakeaway: "In a right-angled triangle, the two legs meeting at 90\xB0 are the base and height.",
        slpDimensions: ["conceptual_understanding", "procedural_fluency"],
        difficulty: D_P6F
      }
    ],
    independent: [
      {
        id: "p6f_at_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "A composite shape is a 6 cm by 4 cm rectangle with a triangle (base 6 cm, height 3 cm) on top. Find total area in cm\xB2.",
        contextLabel: "Composite house shape",
        canonicalAnswer: "33",
        unit: "cm\xB2",
        placeholder: "Total area in cm\xB2",
        hints: {
          L0: "Find the rectangle area first: 6 \xD7 4.",
          L1: "Find the triangle area next: 1/2 \xD7 6 \xD7 3.",
          L2: "Add the two areas together.",
          L3: "Remember to halve the triangle part only.",
          L4: "Example: 20 + 6 = 26 cm\xB2."
        },
        solutionSummary: "Rectangle = 24 cm\xB2; triangle = 9 cm\xB2; total = 33 cm\xB2.",
        keyTakeaway: "Split composite figures into simple rectangles and triangles, then sum.",
        slpDimensions: ["multi_step_problem_solving"],
        difficulty: D_P6F
      }
    ],
    transfer: {
      id: "p6f_at_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A square cloth of side 8 cm is cut diagonally into 2 equal triangles. What is the area of ONE triangle in cm\xB2?",
      contextLabel: "Cutting a square",
      canonicalAnswer: "32",
      unit: "cm\xB2",
      placeholder: "Area in cm\xB2",
      hints: {
        L0: "Find the area of the full square first (8 \xD7 8).",
        L1: "Cutting diagonally splits the area into 2 equal halves.",
        L2: "Divide the square area by 2.",
        L3: "Check: 2 triangles add back to 64.",
        L4: "Example: half of a 10\xD710 square is 50 cm\xB2."
      },
      solutionSummary: "(8 \xD7 8) \xF7 2 = 64 \xF7 2 = 32 cm\xB2.",
      keyTakeaway: "A diagonal splits any square or rectangle into two equal-area triangles.",
      slpDimensions: ["transfer_of_learning"],
      difficulty: D_P6F
    },
    retention: {
      id: "p6f_at_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "Find the area of a triangle with base 12 cm and height 5 cm.",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "30",
      unit: "cm\xB2",
      placeholder: "Area in cm\xB2",
      hints: {
        L0: "Halve the base (12) first to keep numbers small.",
        L1: "6 \xD7 5 is fast to compute.",
        L2: "Area uses cm\xB2.",
        L3: "Double-check: (12 \xD7 5) \xF7 2.",
        L4: "Example: base 10, height 5 \u2192 5 \xD7 5 = 25 cm\xB2."
      },
      solutionSummary: "1/2 \xD7 12 \xD7 5 = 6 \xD7 5 = 30 cm\xB2.",
      keyTakeaway: "You can halve either the base or the height first before multiplying.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P6F
    },
    misconceptions: [
      { code: "forgot_half_triangle", title: "Forgetting to multiply by 1/2", remediation: "Always draw the matching rectangle around the triangle to remember a triangle is HALF." }
    ],
    parentHomeActivity: {
      title: "Sandwich Cut",
      setting: "Lunch preparation",
      steps: "Cut a square sandwich diagonally to show both triangles together equal the whole square."
    }
  }),
  // 9. P6F Area and Volume: Volume of cube and cuboid (p. 49)
  buildSyllabusLesson({
    id: "p6f_volume_tank",
    code: "P6F-AV-02",
    title: "Volume of Cube, Cuboid & Water Tanks",
    level: "P6",
    pathway: "Foundation",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Area and Volume",
    officialTopicId: "moe25_p6f_av_2",
    officialSyllabusRef: "P6 Foundation Area and Volume 2.1\u20132.3",
    officialPdfPage: 49,
    topic: "Volume of cube and cuboid",
    subtopic: "V = L \xD7 B \xD7 H, water in rectangular tanks, and \u2113/ml \u2194 cm\xB3",
    estimatedMinutes: 10,
    prerequisites: ["p5f_volume_units"],
    summary: "Calculate the volume of cubes, cuboids, and water in rectangular tanks using 1 ml = 1 cm\xB3 and 1 \u2113 = 1000 cm\xB3.",
    conceptSteps: [
      "Volume of a cuboid = Length \xD7 Breadth \xD7 Height.",
      "Volume of a cube = Edge \xD7 Edge \xD7 Edge.",
      "1 cm\xB3 = 1 ml, and 1 000 cm\xB3 = 1 \u2113."
    ],
    knowledgeComponents: ["V = L \xD7 B \xD7 H", "Cube volume", "1 cm\xB3 = 1 ml and 1 000 cm\xB3 = 1 \u2113"],
    skills: ["Compute cube/cuboid volumes", "Convert cm\xB3 to litres/ml"],
    observableCompetency: "Find volume of cubes, cuboids, and water in rectangular tanks.",
    slpDimensions: ["procedural_fluency", "conceptual_understanding"],
    difficultyVector: D_P6F,
    visual: {
      type: "area_grid",
      caption: "Base area (L \xD7 B) multiplied by height (H) gives total volume.",
      defaultA: 5,
      defaultB: 4,
      defaultC: 3,
      unit: "cm"
    },
    workedExample: {
      problem: "A tank 10 cm by 10 cm has water 5 cm high. How many ml of water are inside?",
      steps: [
        { title: "Find volume in cm\xB3", expression: "10 \xD7 10 \xD7 5 = 500 cm\xB3", explanation: "Use water height 5 cm." },
        { title: "Convert to ml", expression: "500 cm\xB3 = 500 ml", explanation: "1 cm\xB3 = 1 ml." }
      ],
      finalAnswer: "500 ml"
    },
    guided: [
      {
        id: "p6f_vt_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "Find the volume of a cube of edge 4 cm (in cm\xB3).",
        contextLabel: "Cube volume",
        canonicalAnswer: "64",
        unit: "cm\xB3",
        placeholder: "Volume in cm\xB3",
        hints: {
          L0: "Multiply length \xD7 breadth \xD7 height.",
          L1: "For a cube, all three edges are 4 cm.",
          L2: "4 \xD7 4 = 16; now multiply 16 by 4.",
          L3: "Do NOT compute 4 \xD7 3!",
          L4: "Example: edge 3 cm \u2192 3 \xD7 3 \xD7 3 = 27 cm\xB3."
        },
        solutionSummary: "4 \xD7 4 \xD7 4 = 64 cm\xB3.",
        keyTakeaway: "Cube volume multiplies the edge by itself three times.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P6F
      },
      {
        id: "p6f_vt_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A cuboid measures 10 cm \xD7 5 cm \xD7 6 cm. Find its volume in cm\xB3.",
        contextLabel: "Cuboid volume",
        canonicalAnswer: "300",
        unit: "cm\xB3",
        placeholder: "Volume in cm\xB3",
        hints: {
          L0: "Multiply 5 \xD7 6 first for a neat round number.",
          L1: "Then multiply by 10.",
          L2: "Volume uses cm\xB3.",
          L3: "Check: 50 \xD7 6 gives the same answer.",
          L4: "Example: 10 \xD7 4 \xD7 5 = 200 cm\xB3."
        },
        solutionSummary: "10 \xD7 5 \xD7 6 = 300 cm\xB3.",
        keyTakeaway: "Multiply in any order to make easy multiples of 10.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P6F
      }
    ],
    independent: [
      {
        id: "p6f_vt_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "A tank has base 20 cm \xD7 10 cm and water height 10 cm. How many LITRES of water are inside?",
        contextLabel: "Water in litres",
        canonicalAnswer: "2",
        unit: "\u2113",
        placeholder: "Litres",
        hints: {
          L0: "Compute volume in cm\xB3 first: 20 \xD7 10 \xD7 10.",
          L1: "Remember 1 000 cm\xB3 = 1 \u2113.",
          L2: "Divide your cm\xB3 result by 1 000.",
          L3: "Whole number of litres.",
          L4: "Example: 3 000 cm\xB3 = 3 \u2113."
        },
        solutionSummary: "20 \xD7 10 \xD7 10 = 2 000 cm\xB3 = 2 \u2113.",
        keyTakeaway: "Divide cm\xB3 by 1 000 to convert to litres.",
        slpDimensions: ["representation_skills", "procedural_fluency"],
        difficulty: D_P6F
      }
    ],
    transfer: {
      id: "p6f_vt_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "Convert 1 500 ml into cm\xB3.",
      contextLabel: "ml to cm\xB3",
      canonicalAnswer: "1500",
      unit: "cm\xB3",
      placeholder: "cm\xB3",
      hints: {
        L0: "Recall how 1 ml compares with 1 cm\xB3.",
        L1: "1 ml equals exactly 1 cm\xB3.",
        L2: "The number stays the exact same!",
        L3: "No multiplying or dividing needed.",
        L4: "Example: 250 ml = 250 cm\xB3."
      },
      solutionSummary: "1 500 ml = 1 500 cm\xB3.",
      keyTakeaway: "1 ml and 1 cm\xB3 represent the exact same volume.",
      slpDimensions: ["transfer_of_learning"],
      difficulty: D_P6F
    },
    retention: {
      id: "p6f_vt_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "How many millilitres equal 3 \u2113?",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "3000",
      unit: "ml",
      placeholder: "ml",
      hints: {
        L0: "1 \u2113 = 1 000 ml.",
        L1: "Multiply 3 by 1 000.",
        L2: "Add three zeros.",
        L3: "Check: 3 000 ml = 3 \u2113.",
        L4: "Example: 2 \u2113 = 2 000 ml."
      },
      solutionSummary: "3 \xD7 1 000 = 3 000 ml.",
      keyTakeaway: "Always remember 1 \u2113 = 1 000 ml = 1 000 cm\xB3.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P6F
    },
    misconceptions: [
      { code: "confuse_ml_l", title: "Dividing by 100 instead of 1000", remediation: "Connect milli- directly to 1 000 (just like kg \u2194 g and km \u2194 m)." }
    ],
    parentHomeActivity: {
      title: "Water Bottle Capacity",
      setting: "Kitchen sink or sports bottle",
      steps: "Check a 500 ml bottle and note it takes 500 cm\xB3 of space (half a litre)."
    }
  }),
  // 10. P6F Geometry: Rectangle, square and triangle (p. 49)
  buildSyllabusLesson({
    id: "p6f_rect_sq_tri",
    code: "P6F-GE-01",
    title: "Triangles & Composite Figures with Squares and Rectangles",
    level: "P6",
    pathway: "Foundation",
    strand: "Measurement & Geometry",
    moeStrand: "Measurement and Geometry",
    moeSubStrand: "Geometry",
    officialTopicId: "moe25_p6f_geo_1",
    officialSyllabusRef: "P6 Foundation Geometry 1.1\u20131.3",
    officialPdfPage: 49,
    topic: "Rectangle, square and triangle",
    subtopic: "Isosceles/equilateral/right triangles, 180\xB0 angle sum, and composite unknown angles",
    estimatedMinutes: 11,
    prerequisites: ["p5f_rect_square", "p5f_angles"],
    summary: "Apply triangle properties (isosceles, equilateral, right-angled) and the 180\xB0 angle sum with squares and rectangles.",
    conceptSteps: [
      "The three angles of any triangle add up to 180\xB0.",
      "Equilateral: three 60\xB0 angles. Isosceles: two equal base angles. Right-angled: one 90\xB0 angle.",
      "Combine with 90\xB0 corners of squares/rectangles to solve composite angle puzzles."
    ],
    knowledgeComponents: ["Triangle angle sum = 180\xB0", "Triangle classification properties", "Composite 90\xB0 + triangle angles"],
    skills: ["Find missing angles in triangles", "Combine shape corner angles"],
    observableCompetency: "Find unknown angles in triangles and simple composite figures with squares and rectangles.",
    slpDimensions: ["logical_reasoning", "procedural_fluency"],
    difficultyVector: D_P6F,
    visual: {
      type: "angle_dial",
      caption: "All three angles of a triangle always fit on one straight 180\xB0 line.",
      defaultA: 60,
      defaultB: 120,
      defaultC: 180,
      unit: "\xB0"
    },
    workedExample: {
      problem: "A triangle has angles 50\xB0 and 70\xB0. Find the third angle.",
      steps: [
        { title: "Add known angles", expression: "50\xB0 + 70\xB0 = 120\xB0", explanation: "Sum the two given angles." },
        { title: "Subtract from 180\xB0", expression: "180\xB0 \u2212 120\xB0 = 60\xB0", explanation: "Triangle angle sum." }
      ],
      finalAnswer: "60\xB0"
    },
    guided: [
      {
        id: "p6f_rst_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "In an equilateral triangle, what is the size of EACH angle (in degrees)?",
        contextLabel: "Equilateral angle",
        canonicalAnswer: "60",
        unit: "\xB0",
        placeholder: "Degrees",
        hints: {
          L0: "All 3 angles are equal and add up to 180\xB0.",
          L1: "Divide 180\xB0 equally by 3.",
          L2: "Check: three times your answer = 180\xB0.",
          L3: "It is an acute angle.",
          L4: "Example: 3 equal parts of 90\xB0 are 30\xB0; here total is 180\xB0."
        },
        solutionSummary: "180\xB0 \xF7 3 = 60\xB0.",
        keyTakeaway: "Every angle in every equilateral triangle is always 60\xB0.",
        slpDimensions: ["knowledge_retrieval"],
        difficulty: D_P6F
      },
      {
        id: "p6f_rst_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "In a right-angled triangle, one acute angle is 40\xB0. Find the other acute angle in degrees.",
        contextLabel: "Right-angled triangle",
        canonicalAnswer: "50",
        unit: "\xB0",
        placeholder: "Degrees",
        hints: {
          L0: "One angle is 90\xB0 and all three sum to 180\xB0.",
          L1: "The two acute angles share 90\xB0.",
          L2: "Subtract 40\xB0 from 90\xB0.",
          L3: "Check: 90 + 40 + answer = 180.",
          L4: "Example: 90\xB0 \u2212 30\xB0 = 60\xB0."
        },
        solutionSummary: "180\xB0 \u2212 90\xB0 \u2212 40\xB0 = 50\xB0.",
        keyTakeaway: "In a right-angled triangle, the two acute angles always sum to 90\xB0.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P6F
      }
    ],
    independent: [
      {
        id: "p6f_rst_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "An isosceles triangle has a top (unequal) angle of 80\xB0. Find one equal base angle in degrees.",
        contextLabel: "Isosceles base angle",
        canonicalAnswer: "50",
        unit: "\xB0",
        placeholder: "Degrees",
        hints: {
          L0: "Subtract 80\xB0 from 180\xB0 first.",
          L1: "The remaining 100\xB0 is shared equally between 2 base angles.",
          L2: "Divide 100\xB0 by 2.",
          L3: "Check: 80 + 2 \xD7 answer = 180.",
          L4: "Example: top 100\xB0 \u2192 (180 \u2212 100) \xF7 2 = 40\xB0."
        },
        solutionSummary: "(180\xB0 \u2212 80\xB0) \xF7 2 = 50\xB0.",
        keyTakeaway: "Subtract the unequal angle from 180\xB0, then halve.",
        slpDimensions: ["logical_reasoning", "procedural_fluency"],
        difficulty: D_P6F
      }
    ],
    transfer: {
      id: "p6f_rst_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A square (90\xB0 corner) shares a side with an equilateral triangle (60\xB0 corner) placed next to it. Find the combined corner angle in degrees.",
      contextLabel: "Composite corner",
      canonicalAnswer: "150",
      unit: "\xB0",
      placeholder: "Degrees",
      hints: {
        L0: "The two angles sit right next to each other along the shared side.",
        L1: "Add the square corner (90\xB0) and the equilateral triangle corner (60\xB0).",
        L2: "Your answer will be obtuse.",
        L3: "Combine both angles directly.",
        L4: "Example: 90\xB0 + 45\xB0 = 135\xB0."
      },
      solutionSummary: "90\xB0 + 60\xB0 = 150\xB0.",
      keyTakeaway: "Label each known shape corner before adding across a shared side.",
      slpDimensions: ["transfer_of_learning"],
      difficulty: D_P6F
    },
    retention: {
      id: "p6f_rst_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "A triangle has angles 55\xB0 and 65\xB0. Find the third angle in degrees.",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "60",
      unit: "\xB0",
      placeholder: "Degrees",
      hints: {
        L0: "Add 55\xB0 and 65\xB0 first.",
        L1: "Subtract their sum from 180\xB0.",
        L2: "Check all three sum to 180\xB0.",
        L3: "Notice the angles are close to 60\xB0.",
        L4: "Example: 180\xB0 \u2212 (50\xB0 + 70\xB0) = 60\xB0."
      },
      solutionSummary: "180\xB0 \u2212 120\xB0 = 60\xB0.",
      keyTakeaway: "Three angles of any triangle always total 180\xB0.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P6F
    },
    misconceptions: [
      { code: "sum_360_triangle", title: "Using 360\xB0 instead of 180\xB0 for a triangle", remediation: "360\xB0 is for a full point or quadrilateral; a triangle always totals 180\xB0." }
    ],
    parentHomeActivity: {
      title: "Corner Sum Check",
      setting: "Paper and coloured markers",
      steps: "Draw any triangle, colour its 3 corners, tear them off, and arrange them along a ruler to see the straight 180\xB0 line."
    }
  }),
  // 11. P6F Statistics: Pie Charts (p. 50)
  buildSyllabusLesson({
    id: "p6f_pie_charts",
    code: "P6F-ST-01",
    title: "Reading & Interpreting Pie Charts",
    level: "P6",
    pathway: "Foundation",
    strand: "Data Analysis",
    moeStrand: "Statistics",
    moeSubStrand: "Data Representation and Interpretation",
    officialTopicId: "moe25_p6f_stat_1",
    officialSyllabusRef: "P6 Foundation Statistics 1.1",
    officialPdfPage: 50,
    topic: "Pie Charts",
    subtopic: "Reading and interpreting whole, fraction, and percentage slices of pie charts",
    estimatedMinutes: 10,
    prerequisites: ["p5f_tables_graphs"],
    summary: "Interpret pie charts showing a whole total split into fractional, percentage, or numeric sectors.",
    conceptSteps: [
      "A full pie chart represents the WHOLE total (1 whole or 100%).",
      "Half a circle = 1/2 = 50%; a quarter circle (right-angle mark) = 1/4 = 25%.",
      "All sector values (or fractions, or percentages) must add up to the full whole."
    ],
    knowledgeComponents: ["Full pie = 1 whole = 100%", "Half/quarter benchmark slices", "Finding a missing sector"],
    skills: ["Find missing slice value", "Calculate slice quantity from fraction or percentage"],
    observableCompetency: "Read and interpret data presented in pie charts using whole, fraction, and percentage relationships.",
    slpDimensions: ["problem_interpretation", "representation_skills", "procedural_fluency"],
    difficultyVector: D_P6F,
    visual: {
      type: "percent_grid",
      caption: "All slices of a pie chart add up to 100% \u2014 spot 50% (half) and 25% (quarter) benchmarks.",
      defaultA: 25,
      defaultB: 100,
      unit: "items"
    },
    workedExample: {
      problem: "A pie chart shows 40 pets: 1/2 are dogs, 1/4 are cats, and the rest are birds. How many birds are there?",
      steps: [
        { title: "Find dogs & cats", expression: "Dogs = 20; Cats = 10", explanation: "1/2 of 40 = 20; 1/4 of 40 = 10." },
        { title: "Remaining slice", expression: "40 \u2212 20 \u2212 10 = 10 birds", explanation: "All slices sum to 40." }
      ],
      finalAnswer: "10 birds"
    },
    guided: [
      {
        id: "p6f_pc_g1",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A pie chart shows 200 visitors: 50% are adults, 30% are children, and the rest are seniors. What percentage are seniors?",
        contextLabel: "Missing percentage slice",
        canonicalAnswer: "20",
        unit: "%",
        placeholder: "Percent",
        hints: {
          L0: "All percentages in a pie chart add up to 100%.",
          L1: "Add 50% and 30% first.",
          L2: "Subtract that sum from 100%.",
          L3: "You do not need the 200 visitors to find the percentage!",
          L4: "Example: 100% \u2212 (40% + 35%) = 25%."
        },
        solutionSummary: "100% \u2212 (50% + 30%) = 20%.",
        keyTakeaway: "Every pie chart totals 100%.",
        slpDimensions: ["conceptual_understanding", "procedural_fluency"],
        difficulty: D_P6F
      },
      {
        id: "p6f_pc_g2",
        purpose: "guided_practice",
        interaction: "numeric_input",
        prompt: "A pie chart represents 80 fruits. Apples make up 1/4 (a quarter circle) of the chart. How many apples are there?",
        contextLabel: "Quarter slice value",
        canonicalAnswer: "20",
        unit: "apples",
        placeholder: "Number of apples",
        hints: {
          L0: "A quarter means dividing the total into 4 equal parts.",
          L1: "Compute 80 \xF7 4.",
          L2: "Think: 4 equal slices make 80.",
          L3: "Check: 4 \xD7 answer = 80.",
          L4: "Example: 1/4 of 60 fruits = 15 fruits."
        },
        solutionSummary: "1/4 \xD7 80 = 20 apples.",
        keyTakeaway: "A right-angle symbol in the centre of a pie chart always means 1/4 (25%).",
        slpDimensions: ["representation_skills", "procedural_fluency"],
        difficulty: D_P6F
      }
    ],
    independent: [
      {
        id: "p6f_pc_i1",
        purpose: "independent_check",
        interaction: "numeric_input",
        prompt: "A pie chart shows 60 students\u2019 favourite drinks: Water = 25, Milk = 15, Juice = ___. Find the number of students who chose Juice.",
        contextLabel: "Missing count slice",
        canonicalAnswer: "20",
        unit: "students",
        placeholder: "Students",
        hints: {
          L0: "Add the two known slices together.",
          L1: "25 + 15 = 40.",
          L2: "Subtract from the full total of 60.",
          L3: "Check: all three slices add to 60.",
          L4: "Example: 50 \u2212 (18 + 12) = 20."
        },
        solutionSummary: "60 \u2212 (25 + 15) = 20 students.",
        keyTakeaway: "Known slices + missing slice = total represented by the pie chart.",
        slpDimensions: ["procedural_fluency"],
        difficulty: D_P6F
      }
    ],
    transfer: {
      id: "p6f_pc_t1",
      purpose: "transfer",
      interaction: "numeric_input",
      prompt: "A pie chart shows a class of 40 pupils. Half walk to school and 10 take the MRT. How many pupils take the bus (the remaining slice)?",
      contextLabel: "Combined pie chart slices",
      canonicalAnswer: "10",
      unit: "pupils",
      placeholder: "Pupils",
      hints: {
        L0: "Half of 40 pupils is 20 pupils.",
        L1: "Add the walkers (20) and MRT riders (10).",
        L2: "Subtract that total from 40.",
        L3: "Check: walk + MRT + bus = 40.",
        L4: "Example: half of 30 (15) plus 8 leaves 7."
      },
      solutionSummary: "Walk = 20; MRT = 10; Bus = 40 \u2212 30 = 10 pupils.",
      keyTakeaway: "Convert fractional slices into actual counts before subtracting from the total.",
      slpDimensions: ["transfer_of_learning", "multi_step_problem_solving"],
      difficulty: D_P6F
    },
    retention: {
      id: "p6f_pc_r1",
      purpose: "retention_check",
      interaction: "numeric_input",
      prompt: "In a pie chart, one half is 24 books. How many books does the WHOLE pie chart represent?",
      contextLabel: "Spaced retrieval",
      canonicalAnswer: "48",
      unit: "books",
      placeholder: "Total books",
      hints: {
        L0: "Two equal halves make 1 whole pie chart.",
        L1: "Double 24.",
        L2: "Check that half of your total equals 24.",
        L3: "Compute 24 \xD7 2.",
        L4: "Example: if half is 15, the whole is 30."
      },
      solutionSummary: "24 \xD7 2 = 48 books.",
      keyTakeaway: "Multiply a half slice by 2 (or a quarter slice by 4) to find the full total.",
      slpDimensions: ["knowledge_retention"],
      difficulty: D_P6F
    },
    misconceptions: [
      { code: "slice_is_not_100", title: "Forgetting percentages must add to 100%", remediation: 'Write "Total = 100%" at the top of the pie chart before filling missing slices.' }
    ],
    parentHomeActivity: {
      title: "Pizza Slice Fractions",
      setting: "Pizza or pie dinner",
      steps: "Split a round pizza into 4 quarters (25% each) and 2 halves (50% each) to discuss slice shares."
    }
  })
];

// server/data/curriculum.ts
var RAW_CURRICULUM_OBJECTIVES = [
  // ---------- P1 CORE ----------
  {
    id: "p1_number_bonds_10",
    code: "P1-WN-01",
    title: "Number Bonds to 10",
    level: "P1",
    pathway: "Core",
    strand: "Whole Numbers",
    estimatedMinutes: 8,
    prerequisites: [],
    summary: "Break 10 into two helpful parts so addition and subtraction become mental habits.",
    conceptSteps: [
      "A whole number can be split into two parts without changing how many objects there are in total.",
      "Knowing pairs that make 10 (such as 6 and 4, or 7 and 3) helps you add larger numbers later.",
      "Swap the two parts (6 + 4 and 4 + 6) \u2014 the whole stays 10."
    ],
    visual: {
      type: "number_bond",
      caption: "Slide to split 10 counters into two parts. Watch how the whole stays 10.",
      defaultA: 6,
      defaultB: 4,
      defaultC: 10,
      labelA: "Part A",
      labelB: "Part B",
      unit: "counters"
    },
    workedExample: {
      problem: "Mei has 10 stickers. She puts 7 on her blue notebook and the rest on her yellow notebook. How many are on her yellow notebook?",
      steps: [
        { title: "Identify the whole", expression: "Whole = 10", explanation: "There are 10 stickers altogether." },
        { title: "Identify the known part", expression: "Part A = 7", explanation: "7 stickers are already on the blue notebook." },
        { title: "Find the missing part", expression: "10 \u2212 7 = 3", explanation: "Count up from 7 to 10: 8, 9, 10. That is 3 stickers." }
      ],
      finalAnswer: "3 stickers"
    },
    guidedItems: [
      {
        id: "p1_nb_g1",
        prompt: "Which number pairs with 4 to make 10?",
        contextLabel: "Part\u2013whole reasoning",
        options: [
          { id: "a", label: "5", isCorrect: false, misconceptionCode: "off_by_one_bond", misconceptionSummary: "Miscounted by 1 when bridging to 10.", simulatedTutorNote: "Close! Try counting up from 4: 5, 6, 7, 8, 9, 10. How many fingers did you raise?" },
          { id: "b", label: "6", isCorrect: true, simulatedTutorNote: "4 and 6 join together to make the whole 10." },
          { id: "c", label: "14", isCorrect: false, misconceptionCode: "added_instead_of_part", misconceptionSummary: "Added the known part to the whole instead of finding the missing part.", simulatedTutorNote: "10 is already the whole! Adding 4 gives 14, which is bigger than 10. Try finding the smaller missing part." }
        ],
        hints: [
          "Start at 4 and count up until you reach 10.",
          "Imagine a ten-frame with 4 counters filled. How many empty boxes remain?",
          "10 \u2212 4 leaves 6 empty boxes."
        ],
        solutionSummary: "4 + 6 = 10, so the missing part is 6.",
        keyTakeaway: "Pairs that make 10 always add up to 10, never more."
      }
    ],
    independentItems: [
      {
        id: "p1_nb_i1",
        prompt: "There are 10 buns on a tray. 8 are pandan buns and the rest are red bean buns. How many red bean buns are there?",
        contextLabel: "Independent check",
        options: [
          { id: "a", label: "2", isCorrect: true, simulatedTutorNote: "8 and 2 make 10." },
          { id: "b", label: "3", isCorrect: false, misconceptionCode: "off_by_one_bond", misconceptionSummary: "Miscounted by 1 when bridging to 10.", simulatedTutorNote: "8 + 3 = 11, which is 1 too many." },
          { id: "c", label: "18", isCorrect: false, misconceptionCode: "added_instead_of_part", misconceptionSummary: "Added the known part to the whole.", simulatedTutorNote: "10 is the total number of buns on the tray, so the missing part must be smaller than 10." }
        ],
        hints: ["Independent check \u2014 no hints available.", "Independent check \u2014 no hints available.", "Independent check \u2014 no hints available."],
        solutionSummary: "10 \u2212 8 = 2 red bean buns.",
        keyTakeaway: "Check whether the problem asks for a part or the whole."
      }
    ],
    parentHomeActivity: {
      title: "Ten-Peg Laundry Check",
      setting: "At home (kitchen or balcony)",
      steps: "Take 10 clothes pegs or spoons. Hide some under a towel and ask your child how many must be hiding to make 10 altogether."
    },
    commonMisconceptions: [
      { code: "added_instead_of_part", title: "Adding the known part to the whole", remediation: "Always circle the whole number first and check that each part is smaller than the whole." },
      { code: "off_by_one_bond", title: "Off-by-one counting to 10", remediation: "Use two rows of 5 counters so 10 is seen visually without finger miscounts." }
    ],
    initialReviewStatus: "approved_published"
  },
  {
    id: "p1_add_sub_20",
    code: "P1-WN-02",
    title: "Making 10 to Add Within 20",
    level: "P1",
    pathway: "Core",
    strand: "Whole Numbers",
    estimatedMinutes: 10,
    prerequisites: ["p1_number_bonds_10"],
    summary: "Bridge through 10 to add two single-digit numbers accurately and calmly.",
    conceptSteps: [
      "When adding 8 + 5, split 5 into 2 and 3 so 8 + 2 makes 10 first.",
      "Then add the remaining part: 10 + 3 = 13.",
      "This strategy reduces counting errors and builds speed naturally."
    ],
    visual: {
      type: "number_bond",
      caption: "Adjust the two parts of the second number to see how bridging to 10 works.",
      defaultA: 8,
      defaultB: 5,
      defaultC: 13,
      labelA: "First number",
      labelB: "Add on",
      unit: "cubes"
    },
    workedExample: {
      problem: "Find 9 + 6 by making 10 first.",
      steps: [
        { title: "See what 9 needs", expression: "9 + 1 = 10", explanation: "9 needs just 1 more to reach 10." },
        { title: "Split 6 into 1 and 5", expression: "6 = 1 + 5", explanation: "Borrow 1 from 6, leaving 5." },
        { title: "Add the rest to 10", expression: "10 + 5 = 15", explanation: "10 and 5 make 15." }
      ],
      finalAnswer: "15"
    },
    guidedItems: [
      {
        id: "p1_add20_g1",
        prompt: "What is 8 + 6 using the make-10 strategy?",
        contextLabel: "Bridging through 10",
        options: [
          { id: "a", label: "13", isCorrect: false, misconceptionCode: "off_by_one_bridge", misconceptionSummary: "Miscounted remaining part after making 10.", simulatedTutorNote: "8 needs 2 to make 10. After taking 2 from 6, there are 4 left, not 3." },
          { id: "b", label: "14", isCorrect: true, simulatedTutorNote: "8 + 2 = 10, and 10 + 4 = 14." },
          { id: "c", label: "15", isCorrect: false, misconceptionCode: "off_by_one_bridge", misconceptionSummary: "Miscounted remaining part after making 10.", simulatedTutorNote: "Check 6 \u2212 2 = 4, so 10 + 4 = 14." }
        ],
        hints: [
          "How many more does 8 need to make 10?",
          "Split 6 into 2 and 4.",
          "Now add 10 + 4."
        ],
        solutionSummary: "8 + 6 = (8 + 2) + 4 = 10 + 4 = 14.",
        keyTakeaway: "Always fill up to 10 first, then add what is left over."
      }
    ],
    independentItems: [
      {
        id: "p1_add20_i1",
        prompt: "Ravi has 7 marbles and wins 6 more. How many marbles does he have now?",
        contextLabel: "Independent check",
        options: [
          { id: "a", label: "12", isCorrect: false, misconceptionCode: "off_by_one_bridge", misconceptionSummary: "Off-by-one when bridging through 10.", simulatedTutorNote: "7 + 3 = 10. 6 \u2212 3 = 3 left, so 10 + 3 = 13." },
          { id: "b", label: "13", isCorrect: true, simulatedTutorNote: "7 + 3 = 10, then 10 + 3 = 13." },
          { id: "c", label: "14", isCorrect: false, misconceptionCode: "off_by_one_bridge", misconceptionSummary: "Off-by-one when bridging through 10.", simulatedTutorNote: "Check 6 split into 3 and 3." }
        ],
        hints: ["Independent check \u2014 no hints available.", "Independent check \u2014 no hints available.", "Independent check \u2014 no hints available."],
        solutionSummary: "7 + 6 = 13 marbles.",
        keyTakeaway: "Splitting the smaller number makes 10 cleanly."
      }
    ],
    parentHomeActivity: {
      title: "Fruit Bowl Bridging",
      setting: "Dinner table",
      steps: "Group 8 grapes on one plate and 5 on another. Ask your child to move just enough grapes to make a full plate of 10, then read the total."
    },
    commonMisconceptions: [
      { code: "off_by_one_bridge", title: "Miscounting what remains after making 10", remediation: "Write down the split of the second number explicitly before adding." }
    ],
    initialReviewStatus: "in_review"
  },
  // ---------- P2 CORE ----------
  {
    id: "p2_place_value_1000",
    code: "P2-WN-01",
    title: "Hundreds, Tens, and Ones",
    level: "P2",
    pathway: "Core",
    strand: "Whole Numbers",
    estimatedMinutes: 10,
    prerequisites: ["p1_add_sub_20"],
    summary: "Read and regroup 3-digit numbers using place value disks.",
    conceptSteps: [
      "Each digit\u2019s value depends on its place: hundreds, tens, or ones.",
      "In 342, the digit 4 stands for 4 tens (40), not 4.",
      "When there are 0 tens, like in 305, we must still write the 0 to hold the tens place."
    ],
    visual: {
      type: "place_value",
      caption: "Adjust hundreds, tens, and ones disks to see how the expanded form updates live.",
      defaultA: 3,
      defaultB: 4,
      defaultC: 2,
      labelA: "Hundreds",
      labelB: "Tens"
    },
    workedExample: {
      problem: "What is the value of the digit 5 in 458?",
      steps: [
        { title: "Place digits in columns", expression: "4 hundreds \xB7 5 tens \xB7 8 ones", explanation: "Line up the place values from right to left." },
        { title: "Locate the digit 5", expression: "5 is in the tens place", explanation: "It is the second digit from the right." },
        { title: "Convert to value", expression: "5 tens = 50", explanation: "Five groups of ten equal 50." }
      ],
      finalAnswer: "50"
    },
    guidedItems: [
      {
        id: "p2_pv_g1",
        prompt: "What number has 6 hundreds, 0 tens, and 9 ones?",
        contextLabel: "Zero placeholder",
        options: [
          { id: "a", label: "69", isCorrect: false, misconceptionCode: "dropped_zero_placeholder", misconceptionSummary: "Omitted zero in the tens place.", simulatedTutorNote: "69 only has 6 tens and 9 ones! Remember the 0 holds the empty tens place." },
          { id: "b", label: "609", isCorrect: true, simulatedTutorNote: "6 in hundreds, 0 in tens, 9 in ones makes 609." },
          { id: "c", label: "690", isCorrect: false, misconceptionCode: "swapped_tens_ones", misconceptionSummary: "Swapped tens and ones digits.", simulatedTutorNote: "690 has 9 tens and 0 ones. The question says 0 tens and 9 ones." }
        ],
        hints: [
          "Draw three blanks: Hundreds, Tens, Ones.",
          "Put 6 in Hundreds, 0 in Tens, and 9 in Ones.",
          "Read the three digits together left to right."
        ],
        solutionSummary: "600 + 0 + 9 = 609.",
        keyTakeaway: "Never drop a zero in the middle of a 3-digit number."
      }
    ],
    independentItems: [
      {
        id: "p2_pv_i1",
        prompt: "In the number 724, what does the digit 7 stand for?",
        contextLabel: "Independent check",
        options: [
          { id: "a", label: "7", isCorrect: false, misconceptionCode: "face_vs_place_value", misconceptionSummary: "Confused face value of digit with place value.", simulatedTutorNote: "7 is the digit\u2019s face value, but it sits in the hundreds column." },
          { id: "b", label: "70", isCorrect: false, misconceptionCode: "place_value_shift", misconceptionSummary: "Shifted place value column by one place.", simulatedTutorNote: "70 would be in the tens place. Here 7 is in the hundreds place." },
          { id: "c", label: "700", isCorrect: true, simulatedTutorNote: "7 hundreds equals 700." }
        ],
        hints: ["Independent check \u2014 no hints available.", "Independent check \u2014 no hints available.", "Independent check \u2014 no hints available."],
        solutionSummary: "7 is in the hundreds place, so it stands for 700.",
        keyTakeaway: "Place determines a digit\u2019s value."
      }
    ],
    parentHomeActivity: {
      title: "HDB Block Number Read",
      setting: "Walking around the neighbourhood",
      steps: "Spot a 3-digit HDB block number like 408. Ask what each digit stands for, especially when a zero appears in the middle."
    },
    commonMisconceptions: [
      { code: "dropped_zero_placeholder", title: "Dropping the zero placeholder", remediation: "Always draw H | T | O columns before writing the final number." },
      { code: "face_vs_place_value", title: "Confusing digit face value and place value", remediation: 'Ask "How many hundreds/tens/ones?" rather than just "What digit is that?"' }
    ],
    initialReviewStatus: "approved_published"
  },
  {
    id: "p2_fraction_parts",
    code: "P2-FD-01",
    title: "Equal Parts of a Whole",
    level: "P2",
    pathway: "Core",
    strand: "Fractions & Decimals",
    estimatedMinutes: 10,
    prerequisites: ["p2_place_value_1000"],
    summary: "See how numerator and denominator describe equal parts of one whole strip.",
    conceptSteps: [
      "A fraction only describes parts when every piece is the exact same size.",
      "The bottom number (denominator) counts total equal parts in 1 whole.",
      "The top number (numerator) counts how many equal parts are shaded."
    ],
    visual: {
      type: "fraction_strips",
      caption: "Compare two fraction strips. Notice that more equal parts means each individual part is smaller.",
      defaultA: 2,
      defaultB: 4,
      defaultC: 6,
      labelA: "Shaded parts",
      labelB: "Denominator A"
    },
    workedExample: {
      problem: "A kueh is cut into 8 equal slices. Wei eats 3 slices. What fraction of the kueh is left?",
      steps: [
        { title: "Whole in eighths", expression: "1 whole = 8/8", explanation: "All 8 equal slices make one whole kueh." },
        { title: "Subtract eaten slices", expression: "8 \u2212 3 = 5 slices left", explanation: "Count the remaining unshaded parts." },
        { title: "Write as a fraction", expression: "5/8", explanation: "5 remaining slices out of 8 total equal slices." }
      ],
      finalAnswer: "5/8"
    },
    guidedItems: [
      {
        id: "p2_frac_g1",
        prompt: "Which fraction is greater: 1/3 or 1/6?",
        contextLabel: "Unit fraction comparison",
        options: [
          { id: "a", label: "1/3", isCorrect: true, simulatedTutorNote: "Sharing 1 bar among 3 gives bigger pieces than sharing among 6." },
          { id: "b", label: "1/6", isCorrect: false, misconceptionCode: "bigger_denom_bigger_frac", misconceptionSummary: "Assumed a larger denominator means a larger fraction.", simulatedTutorNote: "Cutting the same strip into 6 equal parts makes each slice smaller than cutting it into 3!" },
          { id: "c", label: "They are equal", isCorrect: false, misconceptionCode: "equal_numerators_confusion", misconceptionSummary: "Ignored denominator size when numerators matched.", simulatedTutorNote: "Check the denominator: 3 equal parts vs 6 equal parts of the same whole." }
        ],
        hints: [
          "Picture two identical waffles. One is cut into 3 slices, one into 6.",
          "Which single slice is wider?",
          "Fewer equal cuts means each piece is bigger."
        ],
        solutionSummary: "1/3 is greater than 1/6.",
        keyTakeaway: "For the same whole, a bigger denominator means smaller pieces."
      }
    ],
    independentItems: [
      {
        id: "p2_frac_i1",
        prompt: "A ribbon is divided into 5 equal pieces. Lin uses 2 pieces. What fraction of the ribbon is left?",
        contextLabel: "Independent check",
        options: [
          { id: "a", label: "2/5", isCorrect: false, misconceptionCode: "read_used_not_left", misconceptionSummary: "Gave the fraction used instead of the fraction remaining.", simulatedTutorNote: "2/5 was used. The question asks how much is left." },
          { id: "b", label: "3/5", isCorrect: true, simulatedTutorNote: "5 \u2212 2 = 3 equal pieces left out of 5." },
          { id: "c", label: "3/2", isCorrect: false, misconceptionCode: "wrong_denominator", misconceptionSummary: "Used remaining or used pieces as denominator instead of total equal parts.", simulatedTutorNote: "The denominator is always the total number of equal parts in 1 whole (5)." }
        ],
        hints: ["Independent check \u2014 no hints available.", "Independent check \u2014 no hints available.", "Independent check \u2014 no hints available."],
        solutionSummary: "5/5 \u2212 2/5 = 3/5 of the ribbon is left.",
        keyTakeaway: "Read carefully whether a question asks for used or remaining parts."
      }
    ],
    parentHomeActivity: {
      title: "Kueh & Sandwich Halves",
      setting: "Afternoon snack",
      steps: "Fold a paper napkin or cut bread into halves, quarters, and eighths. Compare why one quarter is bigger than one eighth."
    },
    commonMisconceptions: [
      { code: "bigger_denom_bigger_frac", title: "Thinking larger denominator means larger fraction", remediation: "Compare two strips of identical length divided into different numbers of equal parts." }
    ],
    initialReviewStatus: "approved_published"
  },
  // ---------- P3 CORE ----------
  {
    id: "p3_equiv_fractions",
    code: "P3-FD-01",
    title: "Equivalent Fractions",
    level: "P3",
    pathway: "Core",
    strand: "Fractions & Decimals",
    estimatedMinutes: 12,
    prerequisites: ["p2_fraction_parts"],
    summary: "Spot fractions that cover the exact same length using multiplication or division.",
    conceptSteps: [
      "Equivalent fractions look different but take up the exact same amount of one whole.",
      "Multiply BOTH numerator and denominator by the same whole number to keep the value unchanged.",
      "To simplify, divide both top and bottom by a common factor."
    ],
    visual: {
      type: "fraction_strips",
      caption: "Set the top strip to 2/4 and compare against 6ths or 8ths to see exact alignment.",
      defaultA: 1,
      defaultB: 2,
      defaultC: 4,
      labelA: "Shaded parts",
      labelB: "Denominator A"
    },
    workedExample: {
      problem: "Fill in the missing numerator: 2/3 = ?/9",
      steps: [
        { title: "Compare denominators", expression: "3 \xD7 3 = 9", explanation: "The denominator was multiplied by 3." },
        { title: "Apply the same multiplier", expression: "2 \xD7 3 = 6", explanation: "Multiply the numerator by 3 as well." },
        { title: "Verify equality", expression: "2/3 = 6/9", explanation: "Each third was split into 3 smaller equal parts." }
      ],
      finalAnswer: "6"
    },
    guidedItems: [
      {
        id: "p3_eq_g1",
        prompt: "Which fraction is equivalent to 3/4?",
        contextLabel: "Scaling top and bottom equally",
        options: [
          { id: "a", label: "6/8", isCorrect: true, simulatedTutorNote: "Both 3 and 4 were multiplied by 2: 6/8." },
          { id: "b", label: "5/6", isCorrect: false, misconceptionCode: "added_constant_to_frac", misconceptionSummary: "Added the same number (+2) to numerator and denominator instead of multiplying.", simulatedTutorNote: "Adding 2 to both top and bottom changes the value of a fraction. We must multiply or divide." },
          { id: "c", label: "6/4", isCorrect: false, misconceptionCode: "scaled_numerator_only", misconceptionSummary: "Multiplied only the numerator and left denominator unchanged.", simulatedTutorNote: "Multiplying only the top doubles the amount! Multiply the bottom by 2 too." }
        ],
        hints: [
          "Multiply both numerator and denominator by the same number.",
          "Try multiplying both 3 and 4 by 2.",
          "3 \xD7 2 = 6 and 4 \xD7 2 = 8."
        ],
        solutionSummary: "3/4 = (3 \xD7 2)/(4 \xD7 2) = 6/8.",
        keyTakeaway: "Never add a constant to top and bottom \u2014 always multiply or divide equally."
      }
    ],
    independentItems: [
      {
        id: "p3_eq_i1",
        prompt: "Express 4/10 in its simplest form.",
        contextLabel: "Independent check",
        options: [
          { id: "a", label: "2/5", isCorrect: true, simulatedTutorNote: "Dividing both 4 and 10 by 2 gives 2/5." },
          { id: "b", label: "2/10", isCorrect: false, misconceptionCode: "scaled_numerator_only", misconceptionSummary: "Divided only the numerator.", simulatedTutorNote: "Remember to divide the denominator by 2 as well." },
          { id: "c", label: "3/9", isCorrect: false, misconceptionCode: "added_constant_to_frac", misconceptionSummary: "Subtracted 1 from top and bottom instead of dividing.", simulatedTutorNote: "Subtracting changes the fraction\u2019s size; divide by a common factor instead." }
        ],
        hints: ["Independent check \u2014 no hints available.", "Independent check \u2014 no hints available.", "Independent check \u2014 no hints available."],
        solutionSummary: "Divide numerator and denominator by 2: 4/10 = 2/5.",
        keyTakeaway: "Equivalent fractions keep the exact same ratio of shaded to total parts."
      }
    ],
    parentHomeActivity: {
      title: "Measuring Cup Check",
      setting: "Kitchen counter",
      steps: "Fill a measuring cup to 1/2. Show that two 1/4-cup scoops reach the exact same line on the jug."
    },
    commonMisconceptions: [
      { code: "added_constant_to_frac", title: "Adding the same number to top and bottom", remediation: "Test with fraction strips: 1/2 is not equal to 2/3 (+1/+1)." }
    ],
    initialReviewStatus: "approved_published"
  },
  {
    id: "p3_area_perimeter",
    code: "P3-MG-01",
    title: "Area and Perimeter of Rectangles",
    level: "P3",
    pathway: "Core",
    strand: "Measurement & Geometry",
    estimatedMinutes: 12,
    prerequisites: ["p2_place_value_1000"],
    summary: "Distinguish the space inside (area) from the boundary around (perimeter).",
    conceptSteps: [
      "Area measures the number of 1 cm \xD7 1 cm unit squares inside a shape.",
      "Perimeter measures the total length around all four outside edges.",
      "Two rectangles can have the same area but very different perimeters."
    ],
    visual: {
      type: "area_grid",
      caption: "Resize length and breadth to compare the shaded inside area against the outer border perimeter.",
      defaultA: 6,
      defaultB: 4,
      labelA: "Length",
      labelB: "Breadth",
      unit: "cm"
    },
    workedExample: {
      problem: "A rectangular garden patch is 7 m long and 4 m wide. Find its perimeter and area.",
      steps: [
        { title: "Add all four sides for perimeter", expression: "7 + 4 + 7 + 4 = 22 m", explanation: "Two lengths and two breadths go around the patch." },
        { title: "Multiply length by breadth for area", expression: "7 \xD7 4 = 28 m\xB2", explanation: "There are 4 rows of 7 square metres inside." }
      ],
      finalAnswer: "Perimeter = 22 m, Area = 28 m\xB2"
    },
    guidedItems: [
      {
        id: "p3_ap_g1",
        prompt: "A card is 8 cm long and 5 cm wide. What is its perimeter?",
        contextLabel: "Outer boundary",
        options: [
          { id: "a", label: "13 cm", isCorrect: false, misconceptionCode: "half_perimeter", misconceptionSummary: "Added only one length and one breadth.", simulatedTutorNote: "8 + 5 covers only two sides (half way around)! Remember a rectangle has 4 sides." },
          { id: "b", label: "26 cm", isCorrect: true, simulatedTutorNote: "8 + 5 + 8 + 5 = 26 cm around all four sides." },
          { id: "c", label: "40 cm", isCorrect: false, misconceptionCode: "perimeter_vs_area", misconceptionSummary: "Calculated area (length \xD7 breadth) when asked for perimeter.", simulatedTutorNote: "8 \xD7 5 = 40 cm\xB2 is the area inside. Perimeter asks for the fence around the outside." }
        ],
        hints: [
          "Perimeter is the distance all the way around the outside.",
          "Add 8 + 5 + 8 + 5.",
          "Or find 2 \xD7 (8 + 5)."
        ],
        solutionSummary: "Perimeter = 2 \xD7 (8 + 5) = 26 cm.",
        keyTakeaway: "Perimeter = walk around the edge; Area = cover the inside."
      }
    ],
    independentItems: [
      {
        id: "p3_ap_i1",
        prompt: "A square tile has sides of 6 cm. What is its area?",
        contextLabel: "Independent check",
        options: [
          { id: "a", label: "24 cm\xB2", isCorrect: false, misconceptionCode: "perimeter_vs_area", misconceptionSummary: "Calculated perimeter instead of area.", simulatedTutorNote: "6 \xD7 4 = 24 cm is the perimeter around the square." },
          { id: "b", label: "36 cm\xB2", isCorrect: true, simulatedTutorNote: "6 \xD7 6 = 36 square centimetres inside." },
          { id: "c", label: "12 cm\xB2", isCorrect: false, misconceptionCode: "added_sides_for_area", misconceptionSummary: "Added side + side instead of multiplying.", simulatedTutorNote: "Area counts rows of unit squares: 6 rows of 6." }
        ],
        hints: ["Independent check \u2014 no hints available.", "Independent check \u2014 no hints available.", "Independent check \u2014 no hints available."],
        solutionSummary: "Area = 6 \xD7 6 = 36 cm\xB2.",
        keyTakeaway: "Check the units too: cm for perimeter, cm\xB2 for area."
      }
    ],
    parentHomeActivity: {
      title: "Floor Tile Count",
      setting: "Living room floor",
      steps: "Pick a rectangular rug or tiled zone. Count the tiles along one length and one breadth to estimate area, then walk the edges to feel perimeter."
    },
    commonMisconceptions: [
      { code: "perimeter_vs_area", title: "Swapping area and perimeter formulas", remediation: "Connect perimeter to fencing/frame length (m) and area to carpet/tiles inside (m\xB2)." },
      { code: "half_perimeter", title: "Adding only two sides for perimeter", remediation: "Trace all four sides with a finger before calculating." }
    ],
    initialReviewStatus: "approved_published"
  },
  // ---------- P4 CORE ----------
  {
    id: "p4_unlike_fractions",
    code: "P4-FD-01",
    title: "Adding & Subtracting Unlike Fractions",
    level: "P4",
    pathway: "Core",
    strand: "Fractions & Decimals",
    estimatedMinutes: 14,
    prerequisites: ["p3_equiv_fractions"],
    summary: "Make denominators the same first before adding or subtracting numerators.",
    conceptSteps: [
      "You can only add pieces that are the exact same size (same denominator).",
      "Convert the fraction(s) to equivalent fractions with a common denominator.",
      "Add or subtract only the numerators, keeping the common denominator."
    ],
    visual: {
      type: "fraction_strips",
      caption: "Align two strips to a shared denominator before combining their shaded parts.",
      defaultA: 1,
      defaultB: 2,
      defaultC: 6,
      labelA: "Strip A parts",
      labelB: "Denominator A"
    },
    workedExample: {
      problem: "Find 1/3 + 1/6.",
      steps: [
        { title: "Find a common denominator", expression: "Multiples of 3: 3, 6...", explanation: "6 is a multiple of 3, so convert 1/3 into sixths." },
        { title: "Convert 1/3", expression: "1/3 = 2/6", explanation: "Multiply top and bottom by 2." },
        { title: "Add the sixths", expression: "2/6 + 1/6 = 3/6 = 1/2", explanation: "Add only the numerators (2 + 1 = 3), then simplify." }
      ],
      finalAnswer: "1/2"
    },
    guidedItems: [
      {
        id: "p4_uf_g1",
        prompt: "What is 1/2 + 1/4?",
        contextLabel: "Unlike denominators",
        options: [
          { id: "a", label: "2/6", isCorrect: false, misconceptionCode: "add_denominators", misconceptionSummary: "Added both numerators and denominators directly.", simulatedTutorNote: "Adding denominators shrinks the piece size! 1/2 + 1/4 must be bigger than 1/2, whereas 2/6 is smaller than 1/2." },
          { id: "b", label: "3/4", isCorrect: true, simulatedTutorNote: "1/2 becomes 2/4. Then 2/4 + 1/4 = 3/4." },
          { id: "c", label: "1/4", isCorrect: false, misconceptionCode: "subtracted_wrongly", misconceptionSummary: "Subtracted instead of adding.", simulatedTutorNote: "The sign is +, so we combine the two lengths." }
        ],
        hints: [
          "Change 1/2 into an equivalent fraction with denominator 4.",
          "1/2 = 2/4.",
          "Now add 2/4 + 1/4."
        ],
        solutionSummary: "2/4 + 1/4 = 3/4.",
        keyTakeaway: "Never add denominators \u2014 make the piece sizes match first."
      }
    ],
    independentItems: [
      {
        id: "p4_uf_i1",
        prompt: "Find 5/6 \u2212 1/3.",
        contextLabel: "Independent check",
        options: [
          { id: "a", label: "4/3", isCorrect: false, misconceptionCode: "add_denominators", misconceptionSummary: "Subtracted denominators straight across.", simulatedTutorNote: "Check the size: 4/3 is more than 1 whole, which cannot come from subtracting 1/3 from 5/6!" },
          { id: "b", label: "3/6 (or 1/2)", isCorrect: true, simulatedTutorNote: "1/3 = 2/6. Then 5/6 \u2212 2/6 = 3/6 = 1/2." },
          { id: "c", label: "4/6", isCorrect: false, misconceptionCode: "forgot_to_scale_num", misconceptionSummary: "Changed denominator to 6 without scaling the numerator of 1/3.", simulatedTutorNote: "When 3 becomes 6 (\xD72), numerator 1 must also become 2." }
        ],
        hints: ["Independent check \u2014 no hints available.", "Independent check \u2014 no hints available.", "Independent check \u2014 no hints available."],
        solutionSummary: "5/6 \u2212 2/6 = 3/6 = 1/2.",
        keyTakeaway: "Always scale the numerator whenever you change the denominator."
      }
    ],
    parentHomeActivity: {
      title: "Recipe Fraction Combine",
      setting: "Kitchen baking or drinks",
      steps: "Ask how much water is in a jug if you pour 1/2 cup and then 1/4 cup. Notice how 1/2 equals two quarter-cups."
    },
    commonMisconceptions: [
      { code: "add_denominators", title: "Adding numerators AND denominators", remediation: "Estimate against 1/2 benchmark first to spot impossible answers immediately." },
      { code: "forgot_to_scale_num", title: "Changing denominator without scaling numerator", remediation: "Draw paired arrows (\xD72) on both top and bottom numbers." }
    ],
    initialReviewStatus: "approved_published"
  },
  {
    id: "p4_angles_turns",
    code: "P4-MG-01",
    title: "Angles, Right Angles, and Turns",
    level: "P4",
    pathway: "Core",
    strand: "Measurement & Geometry",
    estimatedMinutes: 12,
    prerequisites: ["p3_area_perimeter"],
    summary: "Measure acute, right, obtuse, and straight angles using quarter-turns.",
    conceptSteps: [
      "A full turn measures 360\xB0.",
      "A quarter-turn is a right angle (90\xB0); a half-turn is a straight angle (180\xB0).",
      "Angles less than 90\xB0 are acute; angles between 90\xB0 and 180\xB0 are obtuse."
    ],
    visual: {
      type: "angle_dial",
      caption: "Rotate the angle arm around the protractor dial to observe acute, right, obtuse, and straight angles.",
      defaultA: 120,
      defaultB: 90,
      labelA: "Angle size",
      unit: "\xB0"
    },
    workedExample: {
      problem: "A fan blade turns 3 right angles clockwise. How many degrees did it turn?",
      steps: [
        { title: "Recall 1 right angle", expression: "1 right angle = 90\xB0", explanation: "One quarter-turn is 90 degrees." },
        { title: "Multiply by 3", expression: "3 \xD7 90\xB0 = 270\xB0", explanation: "Three quarter-turns cover 270 degrees." }
      ],
      finalAnswer: "270\xB0"
    },
    guidedItems: [
      {
        id: "p4_ang_g1",
        prompt: "An angle measures 135\xB0. What type of angle is it?",
        contextLabel: "Angle classification",
        options: [
          { id: "a", label: "Acute", isCorrect: false, misconceptionCode: "angle_type_swap", misconceptionSummary: "Confused acute (<90\xB0) with obtuse (90\xB0\u2013180\xB0).", simulatedTutorNote: "135\xB0 is wider than a square corner (90\xB0). Acute angles are sharper than 90\xB0." },
          { id: "b", label: "Obtuse", isCorrect: true, simulatedTutorNote: "135\xB0 sits between 90\xB0 and 180\xB0, so it is obtuse." },
          { id: "c", label: "Right", isCorrect: false, misconceptionCode: "angle_type_swap", misconceptionSummary: "Did not compare against 90\xB0.", simulatedTutorNote: "A right angle is exactly 90\xB0." }
        ],
        hints: [
          "Compare 135\xB0 against 90\xB0 (a right angle) and 180\xB0 (a straight line).",
          "Is 135\xB0 larger or smaller than 90\xB0?",
          "Angles between 90\xB0 and 180\xB0 are called obtuse."
        ],
        solutionSummary: "Since 90\xB0 < 135\xB0 < 180\xB0, it is an obtuse angle.",
        keyTakeaway: "Always benchmark angles against 90\xB0 and 180\xB0."
      }
    ],
    independentItems: [
      {
        id: "p4_ang_i1",
        prompt: "Facing North, you turn clockwise to face South. How many degrees did you turn?",
        contextLabel: "Independent check",
        options: [
          { id: "a", label: "90\xB0", isCorrect: false, misconceptionCode: "quarter_vs_half_turn", misconceptionSummary: "Treated opposite directions as a quarter-turn.", simulatedTutorNote: "North to East is 90\xB0; continuing to South is another 90\xB0." },
          { id: "b", label: "180\xB0", isCorrect: true, simulatedTutorNote: "North to South is a straight half-turn: 180\xB0." },
          { id: "c", label: "270\xB0", isCorrect: false, misconceptionCode: "quarter_vs_half_turn", misconceptionSummary: "Counted three quarter-turns instead of two.", simulatedTutorNote: "270\xB0 clockwise from North points West." }
        ],
        hints: ["Independent check \u2014 no hints available.", "Independent check \u2014 no hints available.", "Independent check \u2014 no hints available."],
        solutionSummary: "North to South clockwise is 2 right angles = 180\xB0.",
        keyTakeaway: "North\u2013South and East\u2013West are straight 180\xB0 lines."
      }
    ],
    parentHomeActivity: {
      title: "Clock Hand Angles",
      setting: "Living room clock",
      steps: "Spot 3:00 (90\xB0 right angle), 2:00 (acute), and 4:00 (obtuse) on an analogue clock face."
    },
    commonMisconceptions: [
      { code: "angle_type_swap", title: "Swapping acute and obtuse labels", remediation: "Compare corners directly against the square edge of a notebook (90\xB0)." }
    ],
    initialReviewStatus: "approved_published"
  },
  // ---------- P5 STANDARD ----------
  {
    id: "p5s_bar_model_fractions",
    code: "P5S-FD-01",
    title: "Bar Models for Fraction Word Problems",
    level: "P5",
    pathway: "Standard",
    strand: "Fractions & Decimals",
    estimatedMinutes: 15,
    prerequisites: ["p4_unlike_fractions"],
    summary: "Translate comparison and remainder word problems into crisp Singapore bar models.",
    conceptSteps: [
      "Draw equal units first so every fractional share is visually transparent.",
      "Find the value of 1 unit by dividing the known total or difference by its unit count.",
      "Multiply 1 unit by the number of units the question asks for."
    ],
    visual: {
      type: "bar_model",
      caption: "Adjust the number of units in Bar A and Bar B and the unit value to explore part\u2013whole and comparison models.",
      defaultA: 3,
      defaultB: 5,
      defaultC: 12,
      labelA: "Spent / Part A",
      labelB: "Total / Part B",
      unit: "SGD"
    },
    workedExample: {
      problem: "Aisha spent 2/5 of her pocket money on books and had $18 left. How much did she have at first?",
      steps: [
        { title: "Represent the whole", expression: "5 units = total", explanation: "Denominator 5 tells us to draw 5 equal units." },
        { title: "Mark remaining units", expression: "5 \u2212 2 = 3 units left = $18", explanation: "The $18 represents the 3 unshaded units, NOT all 5 units." },
        { title: "Find 1 unit", expression: "1 unit = $18 \xF7 3 = $6", explanation: "Each equal box is worth $6." },
        { title: "Find 5 units", expression: "5 \xD7 $6 = $30", explanation: "She started with $30." }
      ],
      finalAnswer: "$30"
    },
    guidedItems: [
      {
        id: "p5s_bm_g1",
        prompt: "Ben used 3/7 of his savings and had $32 left. How much did he have at first?",
        contextLabel: "Bar model unit method",
        options: [
          { id: "a", label: "$56", isCorrect: true, simulatedTutorNote: "4 remaining units = $32, so 1 unit = $8 and 7 units = $56." },
          { id: "b", label: "$74.67", isCorrect: false, misconceptionCode: "divided_by_numerator", misconceptionSummary: "Divided the remaining amount by the used numerator (3) instead of remaining units (4).", simulatedTutorNote: "$32 is what was LEFT, which matches 7 \u2212 3 = 4 units, not the 3 units he used!" },
          { id: "c", label: "$24", isCorrect: false, misconceptionCode: "stopped_at_used_part", misconceptionSummary: "Found the amount used (3 units) instead of the total (7 units).", simulatedTutorNote: '$24 is 3 units (the amount used). Check the question: "at first" means all 7 units.' }
        ],
        hints: [
          "Draw 7 equal units. Shade 3 units as used.",
          "How many units represent the $32 left? 7 \u2212 3 = 4 units.",
          "If 4 units = $32, find 1 unit, then multiply by 7."
        ],
        solutionSummary: "4 units = $32 -> 1 unit = $8 -> 7 units = $56.",
        keyTakeaway: "Always match a dollar value to the exact number of units it represents."
      }
    ],
    independentItems: [
      {
        id: "p5s_bm_i1",
        prompt: "After pouring out 2/5 of a bottle of juice, 450 ml remained. How much juice was in the bottle at first?",
        contextLabel: "Independent check",
        options: [
          { id: "a", label: "675 ml", isCorrect: false, misconceptionCode: "divided_by_numerator", misconceptionSummary: "Divided by 2 instead of remaining 3 units.", simulatedTutorNote: "450 ml matches the remaining 3 units, not the 2 units poured out." },
          { id: "b", label: "750 ml", isCorrect: true, simulatedTutorNote: "3 units = 450 ml -> 1 unit = 150 ml -> 5 units = 750 ml." },
          { id: "c", label: "300 ml", isCorrect: false, misconceptionCode: "stopped_at_used_part", misconceptionSummary: "Reported the amount poured out instead of the original whole.", simulatedTutorNote: "300 ml is the 2 units poured out." }
        ],
        hints: ["Independent check \u2014 no hints available.", "Independent check \u2014 no hints available.", "Independent check \u2014 no hints available."],
        solutionSummary: "3 units = 450 ml -> 1 unit = 150 ml -> 5 units = 750 ml.",
        keyTakeaway: "Label both shaded and unshaded parts on your bar model."
      }
    ],
    parentHomeActivity: {
      title: "Budget Split Bar",
      setting: "Weekend allowance chat",
      steps: "Sketch a 5-box bar for a $20 outing budget. Shade 2 boxes for snacks and discuss what 1 box and the remaining 3 boxes are worth."
    },
    commonMisconceptions: [
      { code: "divided_by_numerator", title: "Dividing the remainder by the used numerator", remediation: "Always write the fraction remaining first (1 \u2212 3/7 = 4/7) before finding 1 unit." },
      { code: "stopped_at_used_part", title: "Stopping after finding one part instead of the whole", remediation: "Place a question mark bracket directly over what the prompt asks for." }
    ],
    initialReviewStatus: "approved_published"
  },
  {
    id: "p5s_ratio_basics",
    code: "P5S-RP-01",
    title: "Ratio Basics & Equivalent Ratios",
    level: "P5",
    pathway: "Standard",
    strand: "Ratio & Percentage",
    estimatedMinutes: 14,
    prerequisites: ["p5s_bar_model_fractions"],
    summary: "Compare two quantities in order and scale ratios proportionally.",
    conceptSteps: [
      "Ratio order matters: apples to oranges (2 : 3) is different from oranges to apples (3 : 2).",
      "Simplify ratios by dividing both terms by their greatest common factor.",
      "Scale both sides by the same multiplier when solving ratio word problems."
    ],
    visual: {
      type: "ratio_scaler",
      caption: "Adjust base ratio A:B and scale factor to observe proportional growth.",
      defaultA: 2,
      defaultB: 3,
      defaultC: 3,
      labelA: "Group A",
      labelB: "Group B"
    },
    workedExample: {
      problem: "The ratio of blue pens to red pens is 3 : 5. There are 24 blue pens. How many pens are there altogether?",
      steps: [
        { title: "Map units to known count", expression: "3 units = 24 pens", explanation: "Blue pens correspond to the first number (3)." },
        { title: "Find 1 unit", expression: "1 unit = 24 \xF7 3 = 8 pens", explanation: "Divide evenly across the 3 units." },
        { title: "Find total units", expression: "3 + 5 = 8 units -> 8 \xD7 8 = 64", explanation: "Add blue and red units before multiplying by 8." }
      ],
      finalAnswer: "64 pens"
    },
    guidedItems: [
      {
        id: "p5s_rat_g1",
        prompt: "The ratio of boys to girls is 4 : 7. If there are 21 girls, how many boys are there?",
        contextLabel: "Matching ratio order",
        options: [
          { id: "a", label: "12", isCorrect: true, simulatedTutorNote: "7 units = 21 girls -> 1 unit = 3 -> 4 units = 12 boys." },
          { id: "b", label: "36.75", isCorrect: false, misconceptionCode: "ratio_order_swap", misconceptionSummary: "Matched girls (21) to the boys term (4) instead of 7.", simulatedTutorNote: "Read order carefully: boys : girls = 4 : 7, so 21 girls matches 7 units." },
          { id: "c", label: "33", isCorrect: false, misconceptionCode: "total_instead_of_part", misconceptionSummary: "Found total students (11 units) instead of boys (4 units).", simulatedTutorNote: "33 is boys + girls together. The question asks only for boys." }
        ],
        hints: [
          "Match the order: boys (4) : girls (7).",
          "So 7 units = 21 girls.",
          "Find 1 unit (21 \xF7 7), then multiply by 4."
        ],
        solutionSummary: "1 unit = 21 \xF7 7 = 3 -> boys = 4 \xD7 3 = 12.",
        keyTakeaway: "Always label each number in a ratio with its word."
      }
    ],
    independentItems: [
      {
        id: "p5s_rat_i1",
        prompt: "Simplify the ratio 12 : 18 to its simplest form.",
        contextLabel: "Independent check",
        options: [
          { id: "a", label: "6 : 9", isCorrect: false, misconceptionCode: "not_fully_simplified", misconceptionSummary: "Divided by 2 but stopped before simplest form.", simulatedTutorNote: "6 and 9 still share a common factor of 3!" },
          { id: "b", label: "2 : 3", isCorrect: true, simulatedTutorNote: "Dividing both by 6 gives 2 : 3." },
          { id: "c", label: "3 : 2", isCorrect: false, misconceptionCode: "ratio_order_swap", misconceptionSummary: "Reversed the order of the ratio.", simulatedTutorNote: "Keep the smaller quantity first: 12 : 18 = 2 : 3." }
        ],
        hints: ["Independent check \u2014 no hints available.", "Independent check \u2014 no hints available.", "Independent check \u2014 no hints available."],
        solutionSummary: "Divide both terms by 6: 12 : 18 = 2 : 3.",
        keyTakeaway: "Check if the final terms still share any factor greater than 1."
      }
    ],
    parentHomeActivity: {
      title: "Bandung Drink Mixer",
      setting: "Kitchen counter",
      steps: "Mix syrup and water in a 1 : 4 ratio. If you use 2 tablespoons of syrup, ask how many tablespoons of water keep the same taste."
    },
    commonMisconceptions: [
      { code: "ratio_order_swap", title: "Swapping ratio order", remediation: "Write letters directly above each number (B : G = 4 : 7)." },
      { code: "not_fully_simplified", title: "Leaving a ratio only partially simplified", remediation: 'Always ask: "Can both numbers still be divided by 2, 3, or 5?"' }
    ],
    initialReviewStatus: "in_review"
  },
  {
    id: "p5s_percentage_qty",
    code: "P5S-RP-02",
    title: "Percentage of a Quantity",
    level: "P5",
    pathway: "Standard",
    strand: "Ratio & Percentage",
    estimatedMinutes: 14,
    prerequisites: ["p5s_ratio_basics"],
    summary: "Connect percentages, fractions out of 100, and real-world savings or discounts.",
    conceptSteps: [
      'Per cent means "out of 100": 25% = 25/100 = 1/4.',
      "To find 20% of $80, find 10% first ($8) and double it ($16), or calculate 20/100 \xD7 80.",
      "100% always represents the original whole."
    ],
    visual: {
      type: "percent_grid",
      caption: "Slide the percentage to see the exact shaded portion of a 100-square grid and its fraction equivalent.",
      defaultA: 25,
      defaultB: 80,
      labelA: "Percentage",
      labelB: "Whole amount",
      unit: "SGD"
    },
    workedExample: {
      problem: "A backpack costs $80. During a sale, there is a 20% discount. How much is the discount?",
      steps: [
        { title: "Express 100%", expression: "100% = $80", explanation: "The original price is always 100%." },
        { title: "Find 10%", expression: "10% = $80 \xF7 10 = $8", explanation: "Divide by 10 to find a clean mental benchmark." },
        { title: "Double for 20%", expression: "20% = 2 \xD7 $8 = $16", explanation: "The discount amount is $16." }
      ],
      finalAnswer: "$16 discount"
    },
    guidedItems: [
      {
        id: "p5s_pct_g1",
        prompt: "What is 25% of 120?",
        contextLabel: "Benchmark percentage",
        options: [
          { id: "a", label: "25", isCorrect: false, misconceptionCode: "percent_as_raw_value", misconceptionSummary: "Treated 25% as the number 25 regardless of the whole.", simulatedTutorNote: "25% equals 25 only when the whole is 100. Here the whole is 120." },
          { id: "b", label: "30", isCorrect: true, simulatedTutorNote: "25% is 1/4, and 1/4 of 120 is 30." },
          { id: "c", label: "48", isCorrect: false, misconceptionCode: "wrong_fraction_benchmark", misconceptionSummary: "Used 2/5 (40%) instead of 1/4 (25%).", simulatedTutorNote: "25 out of 100 simplifies to 1/4, not 2/5." }
        ],
        hints: [
          "Convert 25% to a fraction in simplest form.",
          "25/100 = 1/4.",
          "Find 120 \xF7 4."
        ],
        solutionSummary: "25% of 120 = 1/4 \xD7 120 = 30.",
        keyTakeaway: "Benchmark percentages (10%, 25%, 50%) turn tough problems into quick division."
      }
    ],
    independentItems: [
      {
        id: "p5s_pct_i1",
        prompt: "In a box of 200 beads, 15% are green. How many green beads are there?",
        contextLabel: "Independent check",
        options: [
          { id: "a", label: "15", isCorrect: false, misconceptionCode: "percent_as_raw_value", misconceptionSummary: "Treated 15% as 15 instead of 15 per 100.", simulatedTutorNote: "There are 200 beads (two groups of 100), so 15% must be doubled!" },
          { id: "b", label: "30", isCorrect: true, simulatedTutorNote: "15 per 100 \xD7 2 = 30 green beads." },
          { id: "c", label: "45", isCorrect: false, misconceptionCode: "wrong_fraction_benchmark", misconceptionSummary: "Miscalculated 10% + 5%.", simulatedTutorNote: "10% of 200 is 20, and 5% of 200 is 10. Add 20 + 10." }
        ],
        hints: ["Independent check \u2014 no hints available.", "Independent check \u2014 no hints available.", "Independent check \u2014 no hints available."],
        solutionSummary: "15/100 \xD7 200 = 30 green beads.",
        keyTakeaway: "Per cent means out of every 100."
      }
    ],
    parentHomeActivity: {
      title: "Supermarket Sale Estimate",
      setting: "NTUC or local shop",
      steps: "Spot a 10% or 20% discount sign and work out 10% mentally first before checking the discounted price tag."
    },
    commonMisconceptions: [
      { code: "percent_as_raw_value", title: "Treating % as a fixed count regardless of the whole", remediation: 'Always ask: "Out of 100, and how many 100s do we have?"' }
    ],
    initialReviewStatus: "approved_published"
  },
  // ---------- P5 FOUNDATION ----------
  {
    id: "p5f_equiv_frac_ops",
    code: "P5F-FD-01",
    title: "Everyday Fractions (Foundation)",
    level: "P5",
    pathway: "Foundation",
    strand: "Fractions & Decimals",
    estimatedMinutes: 10,
    prerequisites: ["p3_equiv_fractions"],
    summary: "Add and subtract familiar fractions with gentle visual strip support.",
    conceptSteps: [
      "Focus on friendly denominators like 2, 4, 5, 8, and 10.",
      "Convert the smaller denominator so both strips have identical block sizes.",
      "Read your final answer clearly and check whether it is less than or more than 1."
    ],
    visual: {
      type: "fraction_strips",
      caption: "Slide the shaded parts to combine halves, quarters, and eighths visually.",
      defaultA: 1,
      defaultB: 2,
      defaultC: 8,
      labelA: "Shaded parts",
      labelB: "Denominator A"
    },
    workedExample: {
      problem: "Add 1/2 + 3/8 using fraction strips.",
      steps: [
        { title: "Change 1/2 into eighths", expression: "1/2 = 4/8", explanation: "Four eighths fill the exact same half-strip." },
        { title: "Combine the eighths", expression: "4/8 + 3/8 = 7/8", explanation: "Add 4 and 3 on top; keep 8 on the bottom." }
      ],
      finalAnswer: "7/8"
    },
    guidedItems: [
      {
        id: "p5f_ef_g1",
        prompt: "What is 1/5 + 2/10?",
        contextLabel: "Foundation scaffolded practice",
        options: [
          { id: "a", label: "3/15", isCorrect: false, misconceptionCode: "add_denominators", misconceptionSummary: "Added denominators directly.", simulatedTutorNote: "Keep the slice size equal! Change 1/5 into tenths first." },
          { id: "b", label: "4/10 (or 2/5)", isCorrect: true, simulatedTutorNote: "1/5 = 2/10, and 2/10 + 2/10 = 4/10 = 2/5." },
          { id: "c", label: "3/10", isCorrect: false, misconceptionCode: "forgot_to_scale_num", misconceptionSummary: "Forgot to multiply numerator by 2.", simulatedTutorNote: "When fifths turn into tenths (\xD72), 1 fifth becomes 2 tenths." }
        ],
        hints: [
          "How many tenths are equal to 1/5?",
          "1/5 = 2/10.",
          "Add 2/10 + 2/10."
        ],
        solutionSummary: "2/10 + 2/10 = 4/10 = 2/5.",
        keyTakeaway: "Step one is always matching the bottom numbers."
      }
    ],
    independentItems: [
      {
        id: "p5f_ef_i1",
        prompt: "Find 3/4 \u2212 1/8.",
        contextLabel: "Independent check",
        options: [
          { id: "a", label: "5/8", isCorrect: true, simulatedTutorNote: "3/4 = 6/8. Subtract 1/8 to get 5/8." },
          { id: "b", label: "2/4", isCorrect: false, misconceptionCode: "add_denominators", misconceptionSummary: "Subtracted denominators straight across.", simulatedTutorNote: "Change 3/4 to 6/8 first before subtracting 1/8." },
          { id: "c", label: "2/8", isCorrect: false, misconceptionCode: "forgot_to_scale_num", misconceptionSummary: "Did not double the numerator when converting 3/4 to eighths.", simulatedTutorNote: "3 \xD7 2 = 6, so 3/4 = 6/8." }
        ],
        hints: ["Independent check \u2014 no hints available.", "Independent check \u2014 no hints available.", "Independent check \u2014 no hints available."],
        solutionSummary: "6/8 \u2212 1/8 = 5/8.",
        keyTakeaway: "Slow, visual conversions prevent careless fraction errors."
      }
    ],
    parentHomeActivity: {
      title: "Pizza Slice Halving",
      setting: "Mealtime",
      steps: "Cut a tortilla or pancake into 4 quarters, then slice each quarter in half to show visually why 1/4 = 2/8."
    },
    commonMisconceptions: [
      { code: "add_denominators", title: "Adding bottom numbers directly", remediation: "Always draw a quick rectangle strip split into the larger denominator first." }
    ],
    initialReviewStatus: "approved_published"
  },
  {
    id: "p5f_perimeter_area_simple",
    code: "P5F-MG-01",
    title: "Area & Perimeter of Single Figures (Foundation)",
    level: "P5",
    pathway: "Foundation",
    strand: "Measurement & Geometry",
    estimatedMinutes: 10,
    prerequisites: ["p3_area_perimeter"],
    summary: "Build calm fluency telling perimeter apart from area on everyday shapes.",
    conceptSteps: [
      "Highlight the outside border in one colour to see perimeter clearly.",
      "Shade the inside squares to see area clearly.",
      "Write the unit beside every answer: cm or m for perimeter, cm\xB2 or m\xB2 for area."
    ],
    visual: {
      type: "area_grid",
      caption: "Explore rectangles and squares to reinforce inside squares vs outer border.",
      defaultA: 5,
      defaultB: 3,
      labelA: "Length",
      labelB: "Breadth",
      unit: "m"
    },
    workedExample: {
      problem: "A small herb box is 4 m long and 2 m wide. How much wood edging is needed around it?",
      steps: [
        { title: "Recognise edging = perimeter", expression: "Around the outside", explanation: "Wood edging sits along all four borders." },
        { title: "Add all four sides", expression: "4 + 2 + 4 + 2 = 12 m", explanation: "Check two long sides and two short sides." }
      ],
      finalAnswer: "12 m"
    },
    guidedItems: [
      {
        id: "p5f_pa_g1",
        prompt: "A towel is 90 cm long and 50 cm wide. Which expression finds its AREA?",
        contextLabel: "Choosing the right formula",
        options: [
          { id: "a", label: "90 + 50 + 90 + 50", isCorrect: false, misconceptionCode: "perimeter_vs_area", misconceptionSummary: "Picked the perimeter formula instead of area.", simulatedTutorNote: "Adding all four sides finds the border (perimeter), not the cloth area inside." },
          { id: "b", label: "90 \xD7 50", isCorrect: true, simulatedTutorNote: "Length \xD7 breadth finds the surface area." },
          { id: "c", label: "90 + 50", isCorrect: false, misconceptionCode: "half_perimeter", misconceptionSummary: "Added two sides instead of multiplying.", simulatedTutorNote: "Adding length and breadth gives half the perimeter." }
        ],
        hints: [
          "Area asks how much flat surface is covered.",
          "Multiply the length by the breadth.",
          "Look for the \xD7 sign."
        ],
        solutionSummary: "Area = 90 \xD7 50 = 4,500 cm\xB2.",
        keyTakeaway: 'Decide "border" or "surface" before picking + or \xD7.'
      }
    ],
    independentItems: [
      {
        id: "p5f_pa_i1",
        prompt: "A rectangle has length 8 m and breadth 3 m. What is its perimeter?",
        contextLabel: "Independent check",
        options: [
          { id: "a", label: "11 m", isCorrect: false, misconceptionCode: "half_perimeter", misconceptionSummary: "Forgot the opposite two sides.", simulatedTutorNote: "8 + 3 is only two sides of the rectangle." },
          { id: "b", label: "22 m", isCorrect: true, simulatedTutorNote: "8 + 3 + 8 + 3 = 22 m." },
          { id: "c", label: "24 m", isCorrect: false, misconceptionCode: "perimeter_vs_area", misconceptionSummary: "Computed area instead of perimeter.", simulatedTutorNote: "8 \xD7 3 = 24 m\xB2 is the area inside." }
        ],
        hints: ["Independent check \u2014 no hints available.", "Independent check \u2014 no hints available.", "Independent check \u2014 no hints available."],
        solutionSummary: "Perimeter = 2 \xD7 (8 + 3) = 22 m.",
        keyTakeaway: "Four sides for every rectangle."
      }
    ],
    parentHomeActivity: {
      title: "Tablecloth vs Lace Border",
      setting: "Dining table",
      steps: "Ask whether lace edging around a table needs perimeter or area, and whether a plastic table cover needs perimeter or area."
    },
    commonMisconceptions: [
      { code: "perimeter_vs_area", title: "Mixing up perimeter and area", remediation: 'Always ask: "Am I walking around it or painting the inside?"' }
    ],
    initialReviewStatus: "draft"
  },
  // ---------- P6 STANDARD ----------
  {
    id: "p6s_algebra_intro",
    code: "P6S-AL-01",
    title: "Algebraic Expressions & Balance",
    level: "P6",
    pathway: "Standard",
    strand: "Algebra",
    estimatedMinutes: 15,
    prerequisites: ["p5s_bar_model_fractions"],
    summary: "Write simple expressions with an unknown letter and solve by keeping both sides balanced.",
    conceptSteps: [
      "A letter like y stands for an unknown number, just like a mystery box in a bar model.",
      "To keep an equation balanced, whatever you add or subtract on one side, do to the other.",
      "Substitute your answer back in to check that both sides match."
    ],
    visual: {
      type: "algebra_balance",
      caption: "Adjust the mystery box value y and constant to keep the balance scale level.",
      defaultA: 4,
      defaultB: 3,
      defaultC: 11,
      labelA: "Mystery value (y)",
      labelB: "Extra weights"
    },
    workedExample: {
      problem: "If 2y + 3 = 11, find the value of y.",
      steps: [
        { title: "Subtract 3 from both sides", expression: "2y = 11 \u2212 3 = 8", explanation: "Remove the extra 3 units to keep the scale balanced." },
        { title: "Divide both sides by 2", expression: "y = 8 \xF7 2 = 4", explanation: "Split 8 evenly between the 2 mystery boxes." },
        { title: "Check by substituting", expression: "2(4) + 3 = 11", explanation: "Left side equals right side." }
      ],
      finalAnswer: "y = 4"
    },
    guidedItems: [
      {
        id: "p6s_alg_g1",
        prompt: "Solve for m: 3m + 4 = 19",
        contextLabel: "Balanced equations",
        options: [
          { id: "a", label: "m = 5", isCorrect: true, simulatedTutorNote: "Subtract 4 to get 3m = 15, then divide by 3: m = 5." },
          { id: "b", label: "m = 7", isCorrect: false, misconceptionCode: "added_instead_of_sub", misconceptionSummary: "Added 4 instead of subtracting 4 when isolating the unknown.", simulatedTutorNote: "To undo +4 on the left side, subtract 4 from 19 (not add 4)." },
          { id: "c", label: "m = 15", isCorrect: false, misconceptionCode: "forgot_to_divide_coeff", misconceptionSummary: "Stopped at 3m = 15 without dividing by 3.", simulatedTutorNote: "15 is the value of 3m (three boxes), so divide by 3 for one m." }
        ],
        hints: [
          "First remove +4 from both sides.",
          "Now 3m = 15.",
          "Share 15 equally among 3 m-boxes."
        ],
        solutionSummary: "3m = 15 -> m = 5.",
        keyTakeaway: "Undo addition/subtraction first, then divide by the coefficient."
      }
    ],
    independentItems: [
      {
        id: "p6s_alg_i1",
        prompt: "Nadia has k stickers. Her brother has 4 more than twice her stickers. Which expression shows her brother\u2019s stickers?",
        contextLabel: "Independent check",
        options: [
          { id: "a", label: "2k + 4", isCorrect: true, simulatedTutorNote: "Twice k is 2k, plus 4 more is 2k + 4." },
          { id: "b", label: "k + 6", isCorrect: false, misconceptionCode: "confused_twice_with_plus2", misconceptionSummary: 'Replaced "twice k" (2k) with k + 2.', simulatedTutorNote: '"Twice" means multiply by 2 (2k), not add 2.' },
          { id: "c", label: "2(k + 4)", isCorrect: false, misconceptionCode: "order_of_operations_wording", misconceptionSummary: "Added 4 before multiplying by 2.", simulatedTutorNote: "Read carefully: 4 more than (twice k), so multiply by 2 first." }
        ],
        hints: ["Independent check \u2014 no hints available.", "Independent check \u2014 no hints available.", "Independent check \u2014 no hints available."],
        solutionSummary: "Brother\u2019s stickers = 2k + 4.",
        keyTakeaway: "Check wording by plugging in a test number like k = 5."
      }
    ],
    parentHomeActivity: {
      title: "Mystery Packet Balance",
      setting: "Study table",
      steps: "Put the same number of coins in two small envelopes plus 3 loose coins. State the total and work backwards together to discover how many are inside one envelope."
    },
    commonMisconceptions: [
      { code: "added_instead_of_sub", title: "Doing the same operation instead of inverse", remediation: "Connect equations to a two-pan balance scale \u2014 removing 4 from one pan requires removing 4 from the other." },
      { code: "forgot_to_divide_coeff", title: "Stopping at 3m instead of finding 1m", remediation: "Substitute the final value back into the original equation to verify." }
    ],
    initialReviewStatus: "approved_published"
  },
  {
    id: "p6s_frp_connect",
    code: "P6S-RP-01",
    title: "Connecting Fractions, Ratio & Percentage",
    level: "P6",
    pathway: "Standard",
    strand: "Ratio & Percentage",
    estimatedMinutes: 15,
    prerequisites: ["p5s_percentage_qty"],
    summary: "Switch fluidly between fraction, ratio, and percentage representations of the same problem.",
    conceptSteps: [
      "A ratio of 2 : 3 means 5 equal parts altogether, so the first part is 2/5 or 40%.",
      "Percentages out of 100 simplify to clean ratios and fractions.",
      "Choose the representation that makes your calculation easiest."
    ],
    visual: {
      type: "percent_grid",
      caption: "See the exact same proportion expressed as a percentage, fraction, and out-of-whole value.",
      defaultA: 40,
      defaultB: 150,
      labelA: "Share %",
      labelB: "Total quantity",
      unit: "items"
    },
    workedExample: {
      problem: "In a class, 35% of the pupils walk to school and the rest take a bus. What is the ratio of walkers to bus riders?",
      steps: [
        { title: "Find bus rider %", expression: "100% \u2212 35% = 65%", explanation: "Both groups together make 100%." },
        { title: "Write as a ratio", expression: "35 : 65", explanation: "Match order: walkers first, bus riders second." },
        { title: "Simplify by 5", expression: "7 : 13", explanation: "Divide both terms by 5." }
      ],
      finalAnswer: "7 : 13"
    },
    guidedItems: [
      {
        id: "p6s_frp_g1",
        prompt: "The ratio of cats to dogs at a shelter is 3 : 2. What percentage of the animals are cats?",
        contextLabel: "Part-to-whole conversion",
        options: [
          { id: "a", label: "60%", isCorrect: true, simulatedTutorNote: "Cats are 3 out of 5 total parts = 3/5 = 60%." },
          { id: "b", label: "30%", isCorrect: false, misconceptionCode: "ratio_term_as_percent", misconceptionSummary: "Read the ratio term 3 directly as 30% without dividing by total parts (5).", simulatedTutorNote: "Check the total parts: 3 + 2 = 5 parts altogether, not 10." },
          { id: "c", label: "150%", isCorrect: false, misconceptionCode: "part_to_part_not_whole", misconceptionSummary: "Divided cats by dogs (3 \xF7 2) instead of total animals (3 \xF7 5).", simulatedTutorNote: "The question asks what percentage of ALL animals are cats, so divide by 3 + 2 = 5." }
        ],
        hints: [
          "Find total ratio parts first: 3 + 2 = 5.",
          "Write cats as a fraction of the total: 3/5.",
          "Convert 3/5 into a percentage out of 100."
        ],
        solutionSummary: "3/(3 + 2) = 3/5 = 60%.",
        keyTakeaway: "Ratio compares part-to-part; fraction and percentage usually compare part-to-whole."
      }
    ],
    independentItems: [
      {
        id: "p6s_frp_i1",
        prompt: "60% of the books on a shelf are fiction and the rest are non-fiction. What is the ratio of fiction to non-fiction?",
        contextLabel: "Independent check",
        options: [
          { id: "a", label: "3 : 5", isCorrect: false, misconceptionCode: "part_to_whole_instead_of_part", misconceptionSummary: "Gave fiction : total instead of fiction : non-fiction.", simulatedTutorNote: "Non-fiction is 40% (100 \u2212 60), so compare 60 : 40." },
          { id: "b", label: "3 : 2", isCorrect: true, simulatedTutorNote: "60% : 40% simplifies to 3 : 2." },
          { id: "c", label: "2 : 3", isCorrect: false, misconceptionCode: "ratio_order_swap", misconceptionSummary: "Reversed fiction and non-fiction order.", simulatedTutorNote: "Fiction (60%) is listed first, so the larger term comes first." }
        ],
        hints: ["Independent check \u2014 no hints available.", "Independent check \u2014 no hints available.", "Independent check \u2014 no hints available."],
        solutionSummary: "60 : 40 = 3 : 2.",
        keyTakeaway: "Double-check whether the ratio asks for part : part or part : total."
      }
    ],
    parentHomeActivity: {
      title: "Book Shelf Proportions",
      setting: "Home bookshelf",
      steps: "Pick 10 books and sort them into two groups (e.g., English vs Mother Tongue). Describe the exact same split as a fraction, ratio, and percentage."
    },
    commonMisconceptions: [
      { code: "part_to_part_not_whole", title: "Confusing part-to-part with part-to-whole", remediation: "Always write the sum of all ratio units beside the ratio first." }
    ],
    initialReviewStatus: "changes_requested"
  },
  // ---------- P6 FOUNDATION ----------
  {
    id: "p6f_percent_discount",
    code: "P6F-RP-01",
    title: "Everyday Discounts & GST Basics (Foundation)",
    level: "P6",
    pathway: "Foundation",
    strand: "Ratio & Percentage",
    estimatedMinutes: 12,
    prerequisites: ["p5f_equiv_frac_ops"],
    summary: "Calculate simple 10%, 20%, and 50% discounts step by step in Singapore dollar contexts.",
    conceptSteps: [
      "Original price is always 100%.",
      "To find the price AFTER a discount, subtract the discount amount from the original price.",
      "Finding 10% by dividing by 10 makes almost any sale price manageable."
    ],
    visual: {
      type: "percent_grid",
      caption: "Adjust the discount percentage and original price to see both the savings and final price.",
      defaultA: 20,
      defaultB: 50,
      labelA: "Discount %",
      labelB: "Original price",
      unit: "SGD"
    },
    workedExample: {
      problem: "A pair of school shoes costs $40. It is sold at a 10% discount. How much do you pay?",
      steps: [
        { title: "Find 10% discount", expression: "10% of $40 = $40 \xF7 10 = $4", explanation: "Move the decimal point one place left." },
        { title: "Subtract from original price", expression: "$40 \u2212 $4 = $36", explanation: "Pay the original price minus the discount." }
      ],
      finalAnswer: "$36"
    },
    guidedItems: [
      {
        id: "p6f_pd_g1",
        prompt: "A water bottle costs $30. There is a 20% discount. How much do you pay after the discount?",
        contextLabel: "Sale price check",
        options: [
          { id: "a", label: "$6", isCorrect: false, misconceptionCode: "stopped_at_discount", misconceptionSummary: "Stopped after finding the discount amount instead of final price.", simulatedTutorNote: "$6 is the discount saved! Subtract $6 from $30 to find what you pay." },
          { id: "b", label: "$24", isCorrect: true, simulatedTutorNote: "10% = $3, 20% = $6 discount. $30 \u2212 $6 = $24." },
          { id: "c", label: "$36", isCorrect: false, misconceptionCode: "added_discount", misconceptionSummary: "Added the discount instead of subtracting.", simulatedTutorNote: "A discount makes the price lower, not higher!" }
        ],
        hints: [
          "First find 10% of $30 ($30 \xF7 10).",
          "Double that to find the 20% discount ($6).",
          "Subtract the discount from $30."
        ],
        solutionSummary: "Discount = $6 -> Final price = $30 \u2212 $6 = $24.",
        keyTakeaway: "Read whether the question asks for the discount OR the final price."
      }
    ],
    independentItems: [
      {
        id: "p6f_pd_i1",
        prompt: "A notebook set costs $20. It is on sale for 50% off. What is the sale price?",
        contextLabel: "Independent check",
        options: [
          { id: "a", label: "$10", isCorrect: true, simulatedTutorNote: "50% is half of $20, which is $10." },
          { id: "b", label: "$15", isCorrect: false, misconceptionCode: "wrong_fraction_benchmark", misconceptionSummary: "Subtracted 25% instead of 50%.", simulatedTutorNote: "50% means exactly half." },
          { id: "c", label: "$30", isCorrect: false, misconceptionCode: "added_discount", misconceptionSummary: "Added instead of subtracting.", simulatedTutorNote: "50% off means paying half price." }
        ],
        hints: ["Independent check \u2014 no hints available.", "Independent check \u2014 no hints available.", "Independent check \u2014 no hints available."],
        solutionSummary: "50% of $20 = $10 off -> Pay $10.",
        keyTakeaway: "50% off always equals half price."
      }
    ],
    parentHomeActivity: {
      title: "Receipt Discount Check",
      setting: "Local mall or grocery trip",
      steps: 'Pick a simple $20 or $50 item on sale. Practise asking two separate questions: "How much did we save?" and "How much do we pay?"'
    },
    commonMisconceptions: [
      { code: "stopped_at_discount", title: "Reporting discount amount as the final price", remediation: "Always write two lines: Discount = ... and Final Price = Original \u2212 Discount." }
    ],
    initialReviewStatus: "in_review"
  }
];
var LEGACY_MAPPED_OBJECTIVES = RAW_CURRICULUM_OBJECTIVES.map((raw) => {
  const enrich = OBJECTIVE_ENRICHMENTS[raw.id];
  const prov = EXISTING_OBJECTIVE_PROVENANCE[raw.id];
  const stemAllowedFrom = (prompt) => Array.from(new Set(prompt.match(/\b\d+(?:\.\d+)?\b/g) ?? []));
  const guidedItems = raw.guidedItems.map((it, idx) => {
    const correctOpt = it.options.find((o2) => o2.isCorrect);
    const interactionType = enrich?.guidedInteraction ?? "single_choice";
    const canonical = interactionType === "single_choice" ? correctOpt?.label ?? enrich?.guidedCanonical ?? "" : enrich?.guidedCanonical ?? correctOpt?.label ?? "";
    const miscByCode = {};
    for (const o2 of it.options) {
      if (o2.misconceptionCode && o2.simulatedTutorNote) {
        miscByCode[o2.misconceptionCode] = o2.simulatedTutorNote;
      }
    }
    return {
      ...it,
      taskVersionId: `${it.id}_v1.0`,
      variantFamilyId: `fam_${raw.id}_guided_${idx + 1}`,
      purpose: "guided_practice",
      interactionType,
      unitLabel: enrich?.guidedUnit,
      inputPlaceholder: interactionType === "fraction_input" ? "e.g. 3/4" : enrich?.guidedCanonical?.includes(":") ? "e.g. 2:3" : "Enter number",
      hintLadder: enrich?.guidedHints ?? {
        L0: it.hints[0],
        L1: it.hints[0],
        L2: it.hints[1],
        L3: it.hints[2],
        L4: it.solutionSummary
      },
      evaluator: {
        evaluatorId: `eval_${it.id}`,
        evaluatorVersion: "1.0",
        evaluatorType: interactionType === "single_choice" ? "exact_choice" : interactionType === "fraction_input" ? "deterministic_fraction" : "deterministic_numeric",
        canonicalAnswer: canonical,
        acceptedEquivalents: interactionType === "single_choice" && enrich?.guidedCanonical ? [enrich.guidedCanonical, correctOpt?.label ?? ""].filter(Boolean) : void 0,
        unit: enrich?.guidedUnit,
        allowEquivalentForms: enrich?.guidedAllowEquiv ?? true,
        requireSimplified: enrich?.guidedRequireSimplified ?? false,
        stemAllowedNumbers: stemAllowedFrom(it.prompt)
      },
      difficulty: enrich?.difficultyVector ?? {
        numberComplexity: 2,
        steps: 1,
        abstraction: 2,
        representation: 2,
        contextFamiliarity: 1,
        reasoningDemand: 2,
        languageLoad: 1,
        scaffolding: 2,
        transferDemand: 1
      },
      slpDimensions: enrich?.slpDimensions ?? ["conceptual_understanding", "procedural_fluency"],
      misconceptionHintsByCode: miscByCode
    };
  });
  const independentItems = raw.independentItems.map((it, idx) => {
    const correctOpt = it.options.find((o2) => o2.isCorrect);
    const interactionType = enrich?.indInteraction ?? "single_choice";
    const canonical = interactionType === "single_choice" ? correctOpt?.label ?? enrich?.indCanonical ?? "" : enrich?.indCanonical ?? correctOpt?.label ?? "";
    const miscByCode = {};
    for (const o2 of it.options) {
      if (o2.misconceptionCode && o2.simulatedTutorNote) {
        miscByCode[o2.misconceptionCode] = o2.simulatedTutorNote;
      }
    }
    return {
      ...it,
      taskVersionId: `${it.id}_v1.0`,
      variantFamilyId: `fam_${raw.id}_ind_${idx + 1}`,
      purpose: "independent_check",
      interactionType,
      unitLabel: enrich?.indUnit,
      inputPlaceholder: interactionType === "fraction_input" ? "e.g. 3/5" : enrich?.indCanonical?.includes(":") ? "e.g. 2:3" : "Enter number",
      hintLadder: enrich?.indHints ?? {
        L0: "Independent check \u2014 take a calm moment to read what is asked.",
        L1: "Recall the visual model from the lesson.",
        L2: "Check each step before entering your answer.",
        L3: "Verify your units and whether simplification is asked.",
        L4: it.solutionSummary
      },
      evaluator: {
        evaluatorId: `eval_${it.id}`,
        evaluatorVersion: "1.0",
        evaluatorType: interactionType === "single_choice" ? "exact_choice" : interactionType === "fraction_input" ? "deterministic_fraction" : "deterministic_numeric",
        canonicalAnswer: canonical,
        acceptedEquivalents: interactionType === "single_choice" && enrich?.indCanonical ? [enrich.indCanonical, correctOpt?.label ?? ""].filter(Boolean) : void 0,
        unit: enrich?.indUnit,
        allowEquivalentForms: enrich?.indAllowEquiv ?? true,
        requireSimplified: enrich?.indRequireSimplified ?? false,
        stemAllowedNumbers: stemAllowedFrom(it.prompt)
      },
      difficulty: enrich?.difficultyVector ?? {
        numberComplexity: 2,
        steps: 2,
        abstraction: 2,
        representation: 2,
        contextFamiliarity: 2,
        reasoningDemand: 2,
        languageLoad: 2,
        scaffolding: 4,
        transferDemand: 2
      },
      slpDimensions: enrich?.slpDimensions ?? ["procedural_fluency", "self_monitoring"],
      misconceptionHintsByCode: miscByCode
    };
  });
  const transferItem = enrich ? {
    id: `${raw.id}_transfer_1`,
    taskVersionId: `${raw.id}_transfer_1_v1.0`,
    variantFamilyId: `fam_${raw.id}_transfer`,
    purpose: "transfer",
    interactionType: enrich.transferInteraction,
    prompt: enrich.transferPrompt,
    contextLabel: "New context application",
    unitLabel: enrich.transferUnit,
    inputPlaceholder: enrich.transferInteraction === "fraction_input" ? "e.g. 3/8" : enrich.transferAnswer.includes(":") ? "e.g. 1:3" : "Enter number",
    options: [],
    hints: [
      "Spot what matches the lesson idea inside this new story.",
      "Draw or picture the parts before calculating.",
      "Check that your answer uses the requested unit or format."
    ],
    hintLadder: {
      L0: "Notice how this new story uses the same underlying idea from the lesson.",
      L1: "Identify the whole, known part, or relationship before picking an operation.",
      L2: "Set up the same model you practised, with the new values from this prompt.",
      L3: "Compute calmly and double-check that your answer fits the question asked.",
      L4: enrich.transferSolution
    },
    evaluator: {
      evaluatorId: `eval_${raw.id}_transfer_1`,
      evaluatorVersion: "1.0",
      evaluatorType: enrich.transferInteraction === "fraction_input" ? "deterministic_fraction" : "deterministic_numeric",
      canonicalAnswer: enrich.transferAnswer,
      unit: enrich.transferUnit,
      allowEquivalentForms: true,
      stemAllowedNumbers: stemAllowedFrom(enrich.transferPrompt)
    },
    difficulty: {
      ...enrich.difficultyVector,
      contextFamiliarity: Math.min(4, enrich.difficultyVector.contextFamiliarity + 1),
      transferDemand: Math.min(4, enrich.difficultyVector.transferDemand + 1),
      scaffolding: 4
    },
    slpDimensions: Array.from(/* @__PURE__ */ new Set([...enrich.slpDimensions, "transfer_of_learning"])),
    solutionSummary: enrich.transferSolution,
    keyTakeaway: enrich.transferTakeaway,
    isTransferVariant: true
  } : void 0;
  const retentionItem = enrich ? {
    id: `${raw.id}_retention_1`,
    taskVersionId: `${raw.id}_retention_1_v1.0`,
    variantFamilyId: `fam_${raw.id}_retention`,
    purpose: "retention_check",
    interactionType: enrich.retentionInteraction,
    prompt: enrich.retentionPrompt,
    contextLabel: "Quick revisit",
    unitLabel: enrich.retentionUnit,
    inputPlaceholder: enrich.retentionInteraction === "fraction_input" ? "e.g. 2/3" : enrich.retentionAnswer.includes(":") ? "e.g. 2:3" : "Enter number",
    options: [],
    hints: [
      "Pause and recall the core idea from earlier.",
      "Take a steady step-by-step approach.",
      "Check your answer against the question."
    ],
    hintLadder: {
      L0: "Take a quiet second to recall the rule or visual model we used before.",
      L1: "Check the relationship carefully before writing the final value.",
      L2: "Do one small step at a time and check the units.",
      L3: "Compare your result to see if it looks sensible for the question.",
      L4: enrich.retentionSolution
    },
    evaluator: {
      evaluatorId: `eval_${raw.id}_retention_1`,
      evaluatorVersion: "1.0",
      evaluatorType: enrich.retentionInteraction === "fraction_input" ? "deterministic_fraction" : "deterministic_numeric",
      canonicalAnswer: enrich.retentionAnswer,
      unit: enrich.retentionUnit,
      allowEquivalentForms: true,
      stemAllowedNumbers: stemAllowedFrom(enrich.retentionPrompt)
    },
    difficulty: {
      ...enrich.difficultyVector,
      steps: 1,
      scaffolding: 4
    },
    slpDimensions: Array.from(/* @__PURE__ */ new Set([...enrich.slpDimensions, "knowledge_retention"])),
    solutionSummary: enrich.retentionSolution,
    keyTakeaway: "Revisits strengthen memory over time without pressure.",
    isRetentionVariant: true
  } : void 0;
  return {
    ...raw,
    version: "1.0",
    sourceId: prov ? MOE_SYLLABUS_SOURCE_ID : "src_moe_math_2021",
    sourceMappingNote: prov ? `Mapped to Oct 2025 MOE Primary Mathematics Syllabus (${prov.officialSyllabusRef}, p. ${prov.officialPdfPage}). Original/demo instructional content \u2014 NOT MOE-approved or educator-validated.` : "Synthetic demonstration mapping inspired by Singapore Primary Mathematics topics; unverified against official MOE syllabus wording.",
    ...prov ? {
      moeStrand: prov.moeStrand,
      moeSubStrand: prov.moeSubStrand,
      officialTopicId: prov.officialTopicId,
      officialSyllabusRef: prov.officialSyllabusRef,
      officialPdfPage: prov.officialPdfPage,
      contentOrigin: prov.contentOrigin,
      scopeNote: prov.scopeNote
    } : { contentOrigin: "temp_demo" },
    topic: enrich?.topic ?? defaultTopicForStrand(raw.strand),
    subtopic: enrich?.subtopic ?? raw.title,
    knowledgeComponents: enrich?.knowledgeComponents ?? [raw.summary],
    skills: enrich?.skills ?? ["Apply lesson strategy calmly"],
    observableCompetency: enrich?.observableCompetency ?? raw.summary,
    slpDimensions: enrich?.slpDimensions ?? ["conceptual_understanding", "procedural_fluency"],
    difficultyVector: enrich?.difficultyVector ?? {
      numberComplexity: 2,
      steps: 1,
      abstraction: 2,
      representation: 2,
      contextFamiliarity: 1,
      reasoningDemand: 2,
      languageLoad: 1,
      scaffolding: 2,
      transferDemand: 1
    },
    guidedItems,
    independentItems,
    transferItem,
    retentionItem,
    authorId: "demo_author_seed"
  };
});
var CURRICULUM_OBJECTIVES = [
  ...LEGACY_MAPPED_OBJECTIVES,
  ...NEW_SYLLABUS_OBJECTIVES_2025,
  ...BATCH_P1_P2_LESSONS,
  ...BATCH_P3_LESSONS,
  ...BATCH_P4_LESSONS,
  ...BATCH_P5_STANDARD_LESSONS,
  ...BATCH_P5_FOUNDATION_LESSONS,
  ...BATCH_P6_LESSONS
];

// src/types/questionBank.ts
var QUESTION_BANK_SCHEMA_VERSION = "1.0.0";
var DIFFICULTY_VECTOR_VERSION = "ws02-9axis-v1";

// src/lib/questionBankPolicy.ts
var QUARANTINED_QUESTION_IDS = /* @__PURE__ */ new Set([
  "p4_ang_g1",
  "p5s_rat_g1",
  "p5s_rat_i1",
  "p5s_ratio_basics_transfer_1",
  "p5s_ratio_basics_retention_1",
  "p5f_fm_i1",
  "p5f_fm_t1",
  "p1_2d_g2",
  "p2_3d_g1",
  "p3_n10k_g1",
  "p3_rf_i1",
  "p3_rf_t1",
  "p3_ang_g1",
  "p3_ang_r1",
  "p3_pp_i1",
  "p3_bg_i1",
  "p3_bg_r1",
  "p4_d3_i1",
  "p4_d3_t1",
  "p4_das_r1",
  "p4_apc_r1",
  "p4_sym_g1",
  "p4_sym_r1",
  "p4_net_g1",
  "p4_net_r1",
  "p5f_ef_t1",
  "p5f_mi_t1",
  "p5f_tm_r1",
  "p5f_rs_r1",
  "p6f_fd_i1",
  "p6f_fd_t1",
  "p6f_fo_g2",
  "p6f_fo_t1",
  "p6f_dmd_t1",
  "p6f_rst_r1"
]);
function isQuestionEligibleForStudentDelivery(record) {
  if (record.publicationStatus !== "published") return false;
  if (record.isActive !== true) return false;
  if (record.quarantineStatus && record.quarantineStatus !== "none") return false;
  if (QUARANTINED_QUESTION_IDS.has(record.questionId)) return false;
  if (record.legacyItemId && QUARANTINED_QUESTION_IDS.has(record.legacyItemId)) return false;
  return true;
}

// src/lib/mathEvaluator.ts
function gcd(a, b) {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t2 = y;
    y = x % y;
    x = t2;
  }
  return x || 1;
}
function simplifyRational(r) {
  if (r.den === 0) return { num: 0, den: 1 };
  const sign = r.den < 0 ? -1 : 1;
  const n = r.num * sign;
  const d = r.den * sign;
  const g = gcd(n, d);
  return { num: n / g, den: d / g };
}
function parseRational(raw) {
  const cleaned = raw.trim().replace(/,/g, "").replace(/\s+/g, " ");
  if (!cleaned) return null;
  const pctMatch = cleaned.match(/^([+-]?\d+(?:\.\d+)?)\s*%$/);
  if (pctMatch) {
    const val = Number(pctMatch[1]);
    if (!Number.isFinite(val)) return null;
    const scale = 1e4;
    return simplifyRational({ num: Math.round(val * 100), den: scale });
  }
  const mixedMatch = cleaned.match(/^([+-]?\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixedMatch) {
    const whole = Number(mixedMatch[1]);
    const num = Number(mixedMatch[2]);
    const den = Number(mixedMatch[3]);
    if (den === 0 || !Number.isFinite(whole) || !Number.isFinite(num) || !Number.isFinite(den)) return null;
    const sign = whole < 0 ? -1 : 1;
    return simplifyRational({ num: sign * (Math.abs(whole) * den + num), den });
  }
  const fracMatch = cleaned.match(/^([+-]?\d+)\s*\/\s*(\d+)$/);
  if (fracMatch) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    if (den === 0 || !Number.isFinite(num) || !Number.isFinite(den)) return null;
    return simplifyRational({ num, den });
  }
  const numericOnly = cleaned.replace(/^(?:SGD|\$)\s*/i, "").replace(/\s*(?:cm²|m²|cm2|m2|cm|m|ml|l|kg|g|°|deg|degrees|stickers|buns|marbles|pens|boys|girls|beads|books|items|blocks|minutes|min)$/i, "").trim();
  const numMatch = numericOnly.match(/^([+-]?\d+(?:\.\d+)?)$/);
  if (numMatch) {
    const rawDec = numMatch[1];
    if (!rawDec.includes(".")) {
      return { num: Number(rawDec), den: 1 };
    }
    const decimals = rawDec.split(".")[1].length;
    if (decimals > 6) return null;
    const factor = Math.pow(10, decimals);
    const num = Math.round(Number(rawDec) * factor);
    return simplifyRational({ num, den: factor });
  }
  return null;
}
function rationalsEqual(a, b) {
  const sa = simplifyRational(a);
  const sb = simplifyRational(b);
  return sa.num === sb.num && sa.den === sb.den;
}
function formatRational(r) {
  const s = simplifyRational(r);
  if (s.den === 1) return `${s.num}`;
  return `${s.num}/${s.den}`;
}
function normalizeRatioString(raw) {
  const match = raw.trim().match(/^(\d+)\s*:\s*(\d+)$/);
  if (!match) return null;
  const a = Number(match[1]);
  const b = Number(match[2]);
  if (a === 0 && b === 0) return "0:0";
  const g = gcd(a, b);
  return `${a / g}:${b / g}`;
}
function evaluateDeterministicAnswer(rawInput, spec, isSkipped = false) {
  if (isSkipped) {
    return {
      outcome: "skipped",
      score: 0,
      normalizedValue: "",
      feedback: "No problem \u2014 skipping is always fine. We will keep this idea open for when you are ready.",
      expectedDisplay: spec.canonicalAnswer
    };
  }
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      outcome: "invalid_format",
      score: 0,
      normalizedValue: "",
      feedback: 'Please enter an answer, or choose "Not sure yet \u2014 skip for now".',
      expectedDisplay: spec.canonicalAnswer
    };
  }
  if (spec.evaluatorType === "exact_choice") {
    const targetNorm = spec.canonicalAnswer.trim().toLowerCase();
    const inputNorm = trimmed.toLowerCase();
    const eqList = (spec.acceptedEquivalents ?? []).map((e) => e.trim().toLowerCase());
    const matched = inputNorm === targetNorm || eqList.includes(inputNorm);
    return {
      outcome: matched ? "correct" : "incorrect",
      score: matched ? 1 : 0,
      normalizedValue: inputNorm,
      feedback: matched ? "That matches the expected idea clearly." : "Not quite yet. Let us look closely at the reasoning step together.",
      expectedDisplay: spec.canonicalAnswer
    };
  }
  if (spec.canonicalAnswer.includes(":")) {
    const inputRatio = normalizeRatioString(trimmed);
    const targetRatio = normalizeRatioString(spec.canonicalAnswer);
    if (!inputRatio || !targetRatio) {
      return {
        outcome: "invalid_format",
        score: 0,
        normalizedValue: "",
        feedback: "Please write the ratio like 2 : 3.",
        expectedDisplay: spec.canonicalAnswer
      };
    }
    const exactRaw = trimmed.replace(/\s+/g, "") === spec.canonicalAnswer.replace(/\s+/g, "");
    const matched = spec.requireSimplified ? exactRaw : inputRatio === targetRatio;
    return {
      outcome: matched ? "correct" : "incorrect",
      score: matched ? 1 : 0,
      normalizedValue: inputRatio,
      feedback: matched ? "Nice work keeping the ratio order and proportion accurate." : inputRatio === targetRatio ? "Your ratio is equivalent! Try simplifying both terms to their smallest whole numbers." : "Double-check the order of the two groups and divide both numbers by the same factor.",
      expectedDisplay: spec.canonicalAnswer
    };
  }
  const parsedInput = parseRational(trimmed);
  if (!parsedInput) {
    return {
      outcome: "invalid_format",
      score: 0,
      normalizedValue: "",
      feedback: spec.evaluatorType === "deterministic_fraction" ? "Please enter whole numbers for numerator and denominator (for example 3/4)." : "Please enter a valid number (for example 24, 0.5, or 3/4).",
      expectedDisplay: spec.canonicalAnswer
    };
  }
  const parsedCanonical = parseRational(spec.canonicalAnswer);
  if (!parsedCanonical) {
    return {
      outcome: "invalid_format",
      score: 0,
      normalizedValue: formatRational(parsedInput),
      feedback: "This task could not be checked automatically. Your response was saved safely.",
      expectedDisplay: spec.canonicalAnswer
    };
  }
  if (/\/\s*0\b/.test(trimmed)) {
    return {
      outcome: "invalid_format",
      score: 0,
      normalizedValue: "",
      feedback: "The denominator cannot be zero. Please adjust your fraction.",
      expectedDisplay: spec.canonicalAnswer
    };
  }
  const allowEquiv = spec.allowEquivalentForms !== false;
  const exactEqual = rationalsEqual(parsedInput, parsedCanonical);
  let equivalentMatch = false;
  if (!exactEqual && allowEquiv && spec.acceptedEquivalents) {
    equivalentMatch = spec.acceptedEquivalents.some((eq) => {
      const pEq = parseRational(eq);
      return pEq ? rationalsEqual(parsedInput, pEq) : false;
    });
  }
  let toleranceMatch = false;
  if (!exactEqual && !equivalentMatch && typeof spec.tolerance === "number" && spec.tolerance > 0) {
    const inVal = parsedInput.num / parsedInput.den;
    const targetVal = parsedCanonical.num / parsedCanonical.den;
    toleranceMatch = Math.abs(inVal - targetVal) <= spec.tolerance;
  }
  if ((exactEqual || equivalentMatch) && spec.requireSimplified) {
    const rawFrac = trimmed.match(/^([+-]?\d+)\s*\/\s*(\d+)$/);
    if (rawFrac) {
      const rn = Math.abs(Number(rawFrac[1]));
      const rd = Math.abs(Number(rawFrac[2]));
      if (gcd(rn, rd) > 1) {
        return {
          outcome: "incorrect",
          score: 0.5,
          // Partial credit for equivalent value not yet simplified
          normalizedValue: `${rawFrac[1]}/${rawFrac[2]}`,
          feedback: "Your fraction has the right value! Now divide the top and bottom by a common factor to write it in simplest form.",
          expectedDisplay: spec.canonicalAnswer
        };
      }
    }
  }
  const isCorrect = exactEqual || equivalentMatch || toleranceMatch;
  return {
    outcome: isCorrect ? "correct" : "incorrect",
    score: isCorrect ? 1 : 0,
    normalizedValue: formatRational(parsedInput),
    feedback: isCorrect ? "That value is mathematically equivalent and accurate." : "Not quite yet. Let us check the working step calmly.",
    expectedDisplay: spec.canonicalAnswer
  };
}

// server/lib/questionBankValidator.ts
import crypto2 from "node:crypto";

// src/lib/aiTutor.ts
var MockAIProviderAdapter = class {
  constructor() {
    this.capabilities = {
      supportsJsonSchema: true,
      maxInputTokens: 1500,
      maxOutputTokens: 300,
      supportsCancellation: true,
      dataRetentionTier: "LOCAL_ONLY"
    };
  }
  async generate(req) {
    if (req.signal?.aborted) {
      return {
        status: "CANCELLED",
        providerId: "mock_adapter",
        modelVersion: "deterministic-mock-v0.2",
        latencyMs: 0,
        errorCode: "ABORTED"
      };
    }
    let parsed = {};
    try {
      parsed = JSON.parse(req.userPayload);
    } catch {
      parsed = { fallbackHint: req.userPayload, hintLevel: 0 };
    }
    const hintLevel = parsed.hintLevel ?? 0;
    const text = parsed.fallbackHint ?? "Let us break the problem down calmly one step at a time.";
    return {
      status: "OK",
      providerId: "mock_adapter",
      modelVersion: "deterministic-mock-v0.2",
      rawText: JSON.stringify({ text, hintLevel }),
      parsedJson: { text, hintLevel },
      usage: { inputTokens: Math.min(240, req.userPayload.length), outputTokens: Math.min(80, text.length) },
      latencyMs: 4
    };
  }
};
var defaultMockAdapter = new MockAIProviderAdapter();
var NUMBER_WORD_MAP = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  hundred: 100
};
var FRACTION_WORD_MAP = {
  "half": "1/2",
  "one half": "1/2",
  "one-half": "1/2",
  "quarter": "1/4",
  "one quarter": "1/4",
  "three quarters": "3/4",
  "three-quarters": "3/4",
  "one third": "1/3",
  "two thirds": "2/3",
  "one fifth": "1/5",
  "two fifths": "2/5",
  "three fifths": "3/5",
  "four fifths": "4/5"
};
function extractNumbersFromText(text) {
  const results = [];
  const eqRx = /(\d+(?:\.\d+)?)\s*([+\-−×*÷/])\s*(\d+(?:\.\d+)?)\s*=\s*(\d+(?:\.\d+)?)/g;
  let m;
  while ((m = eqRx.exec(text)) !== null) {
    const a = Number(m[1]);
    const op = m[2];
    const b = Number(m[3]);
    const rhs = Number(m[4]);
    let computed = NaN;
    if (op === "+") computed = a + b;
    else if (op === "-" || op === "\u2212") computed = a - b;
    else if (op === "\xD7" || op === "*") computed = a * b;
    else if ((op === "\xF7" || op === "/") && b !== 0) computed = a / b;
    if (Number.isFinite(rhs)) {
      results.push({ raw: m[0], val: rhs, isEquationResult: true });
    }
    if (Number.isFinite(computed) && Math.abs(computed - rhs) < 1e-6) {
      results.push({ raw: `${a} ${op} ${b}`, val: computed, isEquationResult: true });
    }
  }
  const compoundRx = /\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[\s-](one|two|three|four|five|six|seven|eight|nine)\b/gi;
  while ((m = compoundRx.exec(text)) !== null) {
    const tens = NUMBER_WORD_MAP[m[1].toLowerCase()] ?? 0;
    const ones = NUMBER_WORD_MAP[m[2].toLowerCase()] ?? 0;
    results.push({ raw: m[0], val: tens + ones });
  }
  const stripped = text.replace(compoundRx, " ");
  const wordRx = /\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\b/gi;
  while ((m = wordRx.exec(stripped)) !== null) {
    const w = m[1].toLowerCase();
    if (w in NUMBER_WORD_MAP) {
      results.push({ raw: m[0], val: NUMBER_WORD_MAP[w] });
    }
  }
  const fracSafe = text.replace(/\d+\s*\/\s*\d+/g, " ");
  const numRx = /(?:SGD|\$)?\b(\d+(?:\.\d+)?)\b(?:\s*(?:cm²|m²|cm|m|ml|l|kg|g|°|%))?/gi;
  while ((m = numRx.exec(fracSafe)) !== null) {
    const rawTok = m[0].trim();
    const numVal = Number(m[1]);
    if (Number.isFinite(numVal)) {
      if (rawTok.endsWith("%")) {
        results.push({ raw: rawTok, val: numVal / 100 });
      }
      results.push({ raw: rawTok, val: numVal });
    }
  }
  return results;
}
function extractFractionsFromText(text) {
  const out = [];
  const fracRx = /\b(\d+)\s*\/\s*(\d+)\b/g;
  let m;
  while ((m = fracRx.exec(text)) !== null) {
    out.push(`${m[1]}/${m[2]}`);
  }
  const lower = text.toLowerCase();
  for (const [phrase, frac] of Object.entries(FRACTION_WORD_MAP)) {
    const rx = new RegExp(`\\b${phrase.replace(/-/g, "[\\s-]")}\\b`, "i");
    if (rx.test(lower)) {
      out.push(frac);
    }
  }
  return out;
}
function extractStemNumbers2(prompt) {
  const set = /* @__PURE__ */ new Set();
  const m = prompt.match(/\b\d+(?:\.\d+)?\b/g) ?? [];
  for (const n of m) set.add(n);
  return set;
}
function checkHintForAnswerLeak(hintText, canonicalAnswer, hintLevel, questionStem = "", extraAllowedStemNumbers = []) {
  if (hintLevel >= 4) {
    return { leaked: false, verdict: "PASS" };
  }
  const normalizedHint = hintText.trim();
  const normalizedCanonical = canonicalAnswer.trim();
  if (!normalizedHint || !normalizedCanonical) {
    return { leaked: false, verdict: "PASS" };
  }
  const stemAllowed = extractStemNumbers2(questionStem);
  for (const s of extraAllowedStemNumbers) stemAllowed.add(s.trim());
  const canonRatio = normalizedCanonical.match(/^(\d+)\s*:\s*(\d+)$/);
  if (canonRatio) {
    const ca = Number(canonRatio[1]);
    const cb = Number(canonRatio[2]);
    const cg = gcd(ca, cb);
    const ratioRx = /\b(\d+)\s*:\s*(\d+)\b/g;
    let rm;
    while ((rm = ratioRx.exec(normalizedHint)) !== null) {
      const ha = Number(rm[1]);
      const hb = Number(rm[2]);
      const hg = gcd(ha, hb);
      if (ha / hg === ca / cg && hb / hg === cb / cg) {
        return {
          leaked: true,
          verdict: "BLOCK",
          reason: "Equivalent ratio detected in L0\u2013L3 hint.",
          matchedToken: rm[0]
        };
      }
    }
  }
  if (/[a-zA-Z]/.test(normalizedCanonical) && !/^(?:SGD|\$)?\s*\d+(?:\.\d+)?\s*(?:cm²|m²|cm|m|ml|l|kg|g|°|%|\s+stickers|\s+buns|\s+marbles|\s+pens|\s+boys|\s+girls)?$/i.test(normalizedCanonical)) {
    const compactCanon = normalizedCanonical.replace(/\s+/g, "").toLowerCase();
    const compactHint = normalizedHint.replace(/\s+/g, "").toLowerCase();
    if (compactCanon.length >= 2 && compactHint.includes(compactCanon)) {
      return {
        leaked: true,
        verdict: "BLOCK",
        reason: "Direct expression match detected in L0\u2013L3 hint.",
        matchedToken: normalizedCanonical
      };
    }
  }
  const targetRational = parseRational(normalizedCanonical);
  if (!targetRational) {
    return { leaked: false, verdict: "PASS" };
  }
  const targetFloat = targetRational.num / targetRational.den;
  const hintFracs = extractFractionsFromText(normalizedHint);
  for (const fStr of hintFracs) {
    const parsedF = parseRational(fStr);
    if (parsedF && rationalsEqual(parsedF, targetRational)) {
      const verbatimInStem = new RegExp(`\\b${fStr.replace("/", "\\s*/\\s*")}\\b`).test(questionStem);
      if (!verbatimInStem) {
        return {
          leaked: true,
          verdict: "BLOCK",
          reason: fStr === normalizedCanonical ? "Direct fraction answer detected in L0\u2013L3 hint." : "Equivalent fraction value detected in L0\u2013L3 hint.",
          matchedToken: fStr
        };
      }
    }
  }
  const hintNumbers = extractNumbersFromText(normalizedHint);
  for (const tok of hintNumbers) {
    const matchesTarget = Math.abs(tok.val - targetFloat) < 1e-6;
    if (!matchesTarget) continue;
    if (tok.isEquationResult) {
      return {
        leaked: true,
        verdict: "BLOCK",
        reason: "Computed equation result equals the answer.",
        matchedToken: tok.raw
      };
    }
    const bareTok = tok.raw.replace(/^(?:SGD|\$)\s*/i, "").replace(/[^\d.]/g, "");
    if (bareTok && stemAllowed.has(bareTok)) {
      continue;
    }
    const isWordNum = /^[a-z\s-]+$/i.test(tok.raw.trim());
    return {
      leaked: true,
      verdict: "BLOCK",
      reason: isWordNum ? `Number word "${tok.raw}" normalizes to the target answer.` : "Direct or equivalent numeric answer detected in L0\u2013L3 hint.",
      matchedToken: tok.raw
    };
  }
  return { leaked: false, verdict: "PASS" };
}

// server/lib/questionBankValidator.ts
var DIFFICULTY_AXES = [
  "numberComplexity",
  "steps",
  "abstraction",
  "representation",
  "contextFamiliarity",
  "reasoningDemand",
  "languageLoad",
  "scaffolding",
  "transferDemand"
];
var VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
function cohortKeyForLevelPathway(level, pathway) {
  if (level === "P5") {
    return pathway === "Foundation" ? "P5_Foundation" : "P5_Standard";
  }
  if (level === "P6") {
    return pathway === "Foundation" ? "P6_Foundation" : "P6_Standard";
  }
  return level;
}
function computeDifficultyMetrics(vector) {
  const sum = DIFFICULTY_AXES.reduce((acc, key) => acc + Number(vector[key] ?? 2), 0);
  const mean = Math.round(sum / DIFFICULTY_AXES.length * 100) / 100;
  const band = mean <= 1.75 ? "foundational" : mean <= 2.65 ? "standard" : "stretch";
  return { mean, band };
}
function deriveInstructionalApproaches(item, slpDimensions) {
  const tags = /* @__PURE__ */ new Set();
  if (slpDimensions.includes("conceptual_understanding")) tags.add("conceptual_understanding");
  if (slpDimensions.includes("procedural_fluency")) tags.add("procedural_fluency");
  if (slpDimensions.includes("logical_reasoning")) tags.add("mathematical_reasoning");
  if (slpDimensions.includes("multi_step_problem_solving")) tags.add("multi_step_problem_solving");
  if (slpDimensions.includes("problem_interpretation")) tags.add("real_world_application");
  if (item.purpose === "transfer" || item.isTransferVariant) tags.add("transfer_unfamiliar_context");
  if (item.purpose === "retention_check" || item.isRetentionVariant) tags.add("retention_retrieval");
  if (item.options.some((o2) => Boolean(o2.misconceptionCode))) tags.add("error_identification");
  if (tags.size === 0) tags.add("conceptual_understanding");
  return Array.from(tags);
}
function mapApprovalToPublicationStatus(approvalStatus) {
  switch (approvalStatus) {
    case "approved_published":
      return { publicationStatus: "published", isActive: true };
    case "retired":
      return { publicationStatus: "retired", isActive: false };
    case "superseded":
      return { publicationStatus: "superseded", isActive: false };
    default:
      return { publicationStatus: "unpublished_draft", isActive: true };
  }
}
function deriveSourceProvenance(obj) {
  if (obj.authorId === "demo_author_seed") {
    return "legacy_seed_curated";
  }
  if (obj.authorId === "demo_author_syllabus25" || obj.authorId === "platform_curriculum_author") {
    return "syllabus_2025_curated";
  }
  return "reviewer_authored";
}
function normalizePromptForFingerprint(prompt) {
  return prompt.toLowerCase().replace(/\s+/g, " ").replace(/[^a-z0-9:/%$.+\-×÷= ]/g, "").trim();
}
function computeSha256(value) {
  const payload = typeof value === "string" ? value : JSON.stringify(value);
  return crypto2.createHash("sha256").update(payload).digest("hex");
}
function buildContentHashInput(obj, item) {
  return {
    schemaVersion: QUESTION_BANK_SCHEMA_VERSION,
    objectiveId: obj.id,
    officialTopicId: obj.officialTopicId ?? null,
    level: obj.level,
    pathway: obj.pathway,
    legacyItemId: item.id,
    taskVersionId: item.taskVersionId,
    variantFamilyId: item.variantFamilyId,
    purpose: item.purpose,
    interactionType: item.interactionType,
    prompt: item.prompt,
    options: item.options.map((o2) => ({ id: o2.id, label: o2.label, isCorrect: o2.isCorrect })),
    canonicalAnswer: item.evaluator.canonicalAnswer,
    acceptedEquivalents: item.evaluator.acceptedEquivalents ?? [],
    hintLadder: item.hintLadder,
    solutionSummary: item.solutionSummary,
    difficulty: item.difficulty
  };
}
function toPublicQuestion(bundleOrPublic) {
  return {
    questionId: bundleOrPublic.questionId,
    legacyItemId: bundleOrPublic.legacyItemId,
    taskVersionId: bundleOrPublic.taskVersionId,
    variantFamilyId: bundleOrPublic.variantFamilyId,
    version: bundleOrPublic.version,
    schemaVersion: bundleOrPublic.schemaVersion,
    objectiveId: bundleOrPublic.objectiveId,
    objectiveCode: bundleOrPublic.objectiveCode,
    objectiveTitle: bundleOrPublic.objectiveTitle,
    officialTopicId: bundleOrPublic.officialTopicId,
    officialSyllabusRef: bundleOrPublic.officialSyllabusRef,
    officialPdfPage: bundleOrPublic.officialPdfPage,
    cohort: bundleOrPublic.cohort,
    subject: bundleOrPublic.subject,
    level: bundleOrPublic.level,
    pathway: bundleOrPublic.pathway,
    moeStrand: bundleOrPublic.moeStrand,
    moeSubStrand: bundleOrPublic.moeSubStrand,
    strand: bundleOrPublic.strand,
    topic: bundleOrPublic.topic,
    subtopic: bundleOrPublic.subtopic,
    stem: bundleOrPublic.stem,
    contextLabel: bundleOrPublic.contextLabel,
    format: bundleOrPublic.format,
    optionsPublic: bundleOrPublic.optionsPublic.map((o2) => ({ id: o2.id, label: o2.label })),
    unitLabel: bundleOrPublic.unitLabel,
    inputPlaceholder: bundleOrPublic.inputPlaceholder,
    hintsSafe: {
      L0: bundleOrPublic.hintsSafe.L0,
      L1: bundleOrPublic.hintsSafe.L1,
      L2: bundleOrPublic.hintsSafe.L2,
      L3: bundleOrPublic.hintsSafe.L3
    },
    difficulty: { ...bundleOrPublic.difficulty },
    difficultyVersion: bundleOrPublic.difficultyVersion,
    difficultyBand: bundleOrPublic.difficultyBand,
    difficultyMean: bundleOrPublic.difficultyMean,
    purpose: bundleOrPublic.purpose,
    instructionalApproaches: [...bundleOrPublic.instructionalApproaches],
    slpDimensions: [...bundleOrPublic.slpDimensions],
    isTransferVariant: bundleOrPublic.isTransferVariant,
    isRetentionVariant: bundleOrPublic.isRetentionVariant,
    transferContext: bundleOrPublic.transferContext,
    retentionRelevance: bundleOrPublic.retentionRelevance,
    sourceProvenance: bundleOrPublic.sourceProvenance,
    contentOrigin: bundleOrPublic.contentOrigin,
    legacyMappingFlag: bundleOrPublic.legacyMappingFlag,
    scopeNote: bundleOrPublic.scopeNote,
    authorOrGeneratorId: bundleOrPublic.authorOrGeneratorId,
    approvalStatus: bundleOrPublic.approvalStatus,
    publicationStatus: bundleOrPublic.publicationStatus,
    quarantineStatus: bundleOrPublic.quarantineStatus ?? "none",
    requiresHumanReview: Boolean(bundleOrPublic.requiresHumanReview),
    isActive: bundleOrPublic.isActive,
    createdAt: bundleOrPublic.createdAt,
    updatedAt: bundleOrPublic.updatedAt
  };
}
function validateQuestionInput(params) {
  const { questionId, objective, item, topicMap, collidingSourceItemId, checkedAt } = params;
  const issues = [];
  if (!VALID_ID_RE.test(questionId)) {
    issues.push({
      code: "INVALID_QUESTION_ID",
      severity: "error",
      field: "questionId",
      message: `Question ID "${questionId}" violates Firestore safe identifier pattern.`
    });
  }
  if (!objective.id || !VALID_ID_RE.test(objective.id)) {
    issues.push({
      code: "INVALID_OBJECTIVE_ID",
      severity: "error",
      field: "objectiveId",
      message: `Objective ID "${objective.id}" is missing or malformed.`
    });
  }
  if (!item.prompt || !item.prompt.trim()) {
    issues.push({
      code: "EMPTY_PROMPT",
      severity: "error",
      field: "stem",
      message: "Question stem cannot be empty."
    });
  }
  if (!item.taskVersionId || !item.variantFamilyId) {
    issues.push({
      code: "MISSING_VERSION_LINEAGE",
      severity: "error",
      field: "taskVersionId",
      message: "Both taskVersionId and variantFamilyId are required."
    });
  }
  const syllabusTopic = objective.officialTopicId ? topicMap.get(objective.officialTopicId) : void 0;
  if (!objective.officialTopicId || !syllabusTopic) {
    issues.push({
      code: "MISSING_OR_UNKNOWN_SYLLABUS_TOPIC",
      severity: "warning",
      field: "officialTopicId",
      message: `Objective ${objective.id} has missing or unknown officialTopicId (${String(objective.officialTopicId)}).`
    });
  } else if (syllabusTopic.level !== objective.level || syllabusTopic.pathway !== objective.pathway) {
    issues.push({
      code: "COHORT_SYLLABUS_MISMATCH",
      severity: "warning",
      field: "cohort",
      message: `Objective cohort ${objective.level}_${objective.pathway} differs from official topic ${syllabusTopic.id} (${syllabusTopic.cohort}).`
    });
  }
  if (objective.contentOrigin === "legacy_demo_needs_remapping") {
    issues.push({
      code: "LEGACY_DEMO_NEEDS_REMAPPING",
      severity: "warning",
      field: "legacyMappingFlag",
      message: objective.scopeNote ?? `Objective ${objective.id} is marked legacy_demo_needs_remapping.`
    });
  }
  if (collidingSourceItemId) {
    issues.push({
      code: "DUPLICATE_SOURCE_ITEM_ID",
      severity: "warning",
      field: "legacyItemId",
      message: `Source item ID "${item.id}" appears on multiple objectives; canonical questionId disambiguated to "${questionId}".`
    });
  }
  for (const axis of DIFFICULTY_AXES) {
    const val = item.difficulty?.[axis];
    if (val !== 1 && val !== 2 && val !== 3 && val !== 4) {
      issues.push({
        code: "INVALID_DIFFICULTY_AXIS",
        severity: "error",
        field: `difficulty.${axis}`,
        message: `Difficulty axis ${axis} must be 1, 2, 3, or 4 (got ${String(val)}).`
      });
    }
  }
  let evaluatorSmokePassed = false;
  if (!item.evaluator || !item.evaluator.canonicalAnswer || !item.evaluator.canonicalAnswer.trim()) {
    issues.push({
      code: "MISSING_CANONICAL_ANSWER",
      severity: "error",
      field: "evaluator.canonicalAnswer",
      message: "Evaluator canonicalAnswer is required."
    });
  } else {
    const evalOutcome = evaluateDeterministicAnswer(
      item.evaluator.canonicalAnswer,
      item.evaluator,
      false
    );
    evaluatorSmokePassed = evalOutcome.outcome === "correct" && evalOutcome.score === 1;
    if (!evaluatorSmokePassed) {
      issues.push({
        code: "EVALUATOR_SMOKE_FAILED",
        severity: "error",
        field: "evaluator",
        message: `Evaluator self-check failed for canonicalAnswer "${item.evaluator.canonicalAnswer}": outcome=${evalOutcome.outcome}.`
      });
    }
  }
  if (item.interactionType === "single_choice") {
    const correctCount = item.options.filter((o2) => o2.isCorrect).length;
    if (item.options.length < 2) {
      issues.push({
        code: "CHOICE_OPTIONS_TOO_FEW",
        severity: "error",
        field: "options",
        message: "Single-choice question must have at least 2 options."
      });
    }
    if (correctCount !== 1) {
      issues.push({
        code: "CHOICE_CORRECT_COUNT_INVALID",
        severity: "error",
        field: "options",
        message: `Single-choice question must have exactly 1 correct option (found ${correctCount}).`
      });
    }
  }
  if (!Array.isArray(item.hints) || item.hints.length !== 3 || item.hints.some((h) => !h || !h.trim())) {
    issues.push({
      code: "MALFORMED_RAW_HINTS",
      severity: "error",
      field: "hints",
      message: "Raw hints tuple must contain 3 non-empty strings."
    });
  } else if (item.hints.some((h) => h.toLowerCase().includes("no hints available"))) {
    issues.push({
      code: "LEGACY_PLACEHOLDER_HINTS_ARRAY",
      severity: "warning",
      field: "hints",
      message: "Legacy independent item uses placeholder raw hints[]; progressive hintsSafe sourced from hintLadder.L0..L3."
    });
  }
  const levels = ["L0", "L1", "L2", "L3", "L4"];
  for (const lvl of levels) {
    const text = item.hintLadder?.[lvl];
    if (!text || !text.trim()) {
      issues.push({
        code: "MISSING_HINT_LADDER_LEVEL",
        severity: "error",
        field: `hintLadder.${lvl}`,
        message: `Hint ladder level ${lvl} is missing or empty.`
      });
    } else if (lvl !== "L4" && item.evaluator?.canonicalAnswer) {
      const numericLevel = Number(lvl.slice(1));
      const leak = checkHintForAnswerLeak(
        text,
        item.evaluator.canonicalAnswer,
        numericLevel,
        item.prompt
      );
      if (leak.leaked) {
        issues.push({
          code: "HINT_ANSWER_LEAK_WARNING",
          severity: "warning",
          field: `hintLadder.${lvl}`,
          message: `L${numericLevel} hint triggered leak guard (${leak.reason}).`
        });
      }
    }
  }
  if (!item.solutionSummary || !item.solutionSummary.trim()) {
    issues.push({
      code: "MISSING_WORKED_SOLUTION",
      severity: "error",
      field: "solutionSummary",
      message: "Worked solution summary is required."
    });
  }
  const auditedIssues = applyAuditClassifications(questionId, issues);
  const errorCount = auditedIssues.filter((i) => i.severity === "error").length;
  const warningCount = auditedIssues.filter((i) => i.severity === "warning").length;
  const baseLifecycle = mapApprovalToPublicationStatus(objective.initialReviewStatus);
  const quarantine = resolveQuarantineAndPublication({
    questionId,
    basePublicationStatus: baseLifecycle.publicationStatus,
    baseIsActive: baseLifecycle.isActive,
    contentOrigin: objective.contentOrigin,
    issues: auditedIssues
  });
  return {
    questionId,
    legacyItemId: item.id,
    objectiveId: objective.id,
    isValid: errorCount === 0,
    hasWarnings: warningCount > 0,
    errorCount,
    warningCount,
    issues: auditedIssues,
    evaluatorSmokePassed,
    quarantineStatus: quarantine.quarantineStatus,
    quarantineReason: quarantine.quarantineReason,
    requiresHumanReview: quarantine.requiresHumanReview,
    checkedAt
  };
}
function buildCanonicalQuestionBundle(params) {
  const {
    questionId,
    objective,
    item,
    topicMap,
    collidingSourceItemId,
    collisionGroupQuestionIds,
    timestampIso
  } = params;
  const cohort = cohortKeyForLevelPathway(objective.level, objective.pathway);
  const { mean: difficultyMean, band: difficultyBand } = computeDifficultyMetrics(item.difficulty);
  const sourceProvenance = deriveSourceProvenance(objective);
  const legacyMappingFlag = objective.contentOrigin === "legacy_demo_needs_remapping" ? "legacy_demo_needs_remapping" : objective.contentOrigin === "temp_demo" ? "temp_demo" : "none";
  const validationRecord = validateQuestionInput({
    questionId,
    objective,
    item,
    topicMap,
    collidingSourceItemId,
    checkedAt: timestampIso
  });
  const baseLifecycle = mapApprovalToPublicationStatus(objective.initialReviewStatus);
  const quarantine = resolveQuarantineAndPublication({
    questionId,
    basePublicationStatus: baseLifecycle.publicationStatus,
    baseIsActive: baseLifecycle.isActive,
    contentOrigin: objective.contentOrigin,
    issues: validationRecord.issues
  });
  const publicationStatus = quarantine.publicationStatus;
  const isActive = quarantine.isActive;
  const contentHash = computeSha256(buildContentHashInput(objective, item));
  const stemNormalizedHash = computeSha256(normalizePromptForFingerprint(item.prompt));
  const canonicalVersion = objective.version.includes(".") ? objective.version.split(".").length === 2 ? `${objective.version}.0` : objective.version : `${objective.version}.0.0`;
  const publicRecord = {
    questionId,
    legacyItemId: item.id,
    taskVersionId: item.taskVersionId,
    variantFamilyId: item.variantFamilyId,
    version: canonicalVersion,
    schemaVersion: QUESTION_BANK_SCHEMA_VERSION,
    objectiveId: objective.id,
    objectiveCode: objective.code,
    objectiveTitle: objective.title,
    officialTopicId: objective.officialTopicId ?? null,
    officialSyllabusRef: objective.officialSyllabusRef ?? null,
    officialPdfPage: objective.officialPdfPage ?? null,
    cohort,
    subject: "Mathematics",
    level: objective.level,
    pathway: objective.pathway,
    moeStrand: objective.moeStrand ?? null,
    moeSubStrand: objective.moeSubStrand ?? null,
    strand: objective.strand,
    topic: objective.topic,
    subtopic: objective.subtopic,
    stem: item.prompt,
    contextLabel: item.contextLabel,
    format: item.interactionType,
    optionsPublic: item.options.map((o2) => ({ id: o2.id, label: o2.label })),
    unitLabel: item.unitLabel ?? null,
    inputPlaceholder: item.inputPlaceholder ?? null,
    hintsSafe: {
      L0: item.hintLadder.L0,
      L1: item.hintLadder.L1,
      L2: item.hintLadder.L2,
      L3: item.hintLadder.L3
    },
    difficulty: { ...item.difficulty },
    difficultyVersion: DIFFICULTY_VECTOR_VERSION,
    difficultyBand,
    difficultyMean,
    purpose: item.purpose,
    instructionalApproaches: deriveInstructionalApproaches(item, item.slpDimensions),
    slpDimensions: [...item.slpDimensions],
    isTransferVariant: Boolean(item.isTransferVariant || item.purpose === "transfer"),
    isRetentionVariant: Boolean(item.isRetentionVariant || item.purpose === "retention_check"),
    transferContext: item.isTransferVariant || item.purpose === "transfer" ? `${objective.topic} \u2014 ${item.contextLabel}` : null,
    retentionRelevance: item.isRetentionVariant || item.purpose === "retention_check" ? `${objective.topic} retrieval check` : null,
    sourceProvenance,
    contentOrigin: objective.contentOrigin ?? "temp_demo",
    legacyMappingFlag,
    scopeNote: objective.scopeNote ?? null,
    authorOrGeneratorId: objective.authorId ?? "demo_author_seed",
    approvalStatus: objective.initialReviewStatus,
    publicationStatus,
    quarantineStatus: quarantine.quarantineStatus,
    requiresHumanReview: quarantine.requiresHumanReview,
    isActive,
    createdAt: timestampIso,
    updatedAt: timestampIso
  };
  const correctOptionIds = item.options.filter((o2) => o2.isCorrect).map((o2) => o2.id);
  const misconceptionIds = Array.from(
    /* @__PURE__ */ new Set([
      ...item.options.map((o2) => o2.misconceptionCode).filter((v) => Boolean(v)),
      ...Object.keys(item.misconceptionHintsByCode ?? {})
    ])
  );
  const confidentialRecord = {
    questionId,
    legacyItemId: item.id,
    objectiveId: objective.id,
    version: canonicalVersion,
    schemaVersion: QUESTION_BANK_SCHEMA_VERSION,
    canonicalAnswer: item.evaluator.canonicalAnswer,
    acceptedEquivalents: [...item.evaluator.acceptedEquivalents ?? []],
    correctOptionIds,
    optionsConfidential: item.options.map((o2) => ({ ...o2 })),
    evaluator: {
      ...item.evaluator,
      acceptedEquivalents: item.evaluator.acceptedEquivalents ? [...item.evaluator.acceptedEquivalents] : void 0,
      stemAllowedNumbers: item.evaluator.stemAllowedNumbers ? [...item.evaluator.stemAllowedNumbers] : void 0
    },
    rawHintsArray: [...item.hints],
    hintLadder: { ...item.hintLadder },
    workedSolution: item.solutionSummary,
    keyTakeaway: item.keyTakeaway,
    explanation: item.solutionSummary,
    misconceptionIds,
    misconceptionHintsByCode: { ...item.misconceptionHintsByCode ?? {} },
    duplicateMetadata: {
      contentHash,
      stemNormalizedHash,
      collidingSourceItemId,
      collisionGroupQuestionIds
    },
    validationSummary: {
      isValid: validationRecord.isValid,
      hasWarnings: validationRecord.hasWarnings,
      errorCount: validationRecord.errorCount,
      warningCount: validationRecord.warningCount,
      evaluatorSmokePassed: validationRecord.evaluatorSmokePassed,
      issueCodes: validationRecord.issues.map((i) => i.code),
      quarantineStatus: quarantine.quarantineStatus,
      quarantineReason: quarantine.quarantineReason,
      requiresHumanReview: quarantine.requiresHumanReview
    },
    reviewerNotes: quarantine.quarantineReason ?? (legacyMappingFlag === "legacy_demo_needs_remapping" ? `Legacy placement alert: ${objective.scopeNote ?? "verify cohort mapping"}` : "Migrated verbatim from curated baseline seed corpus."),
    migratedFrom: {
      sourceRegistry: "CURRICULUM_OBJECTIVES",
      objectiveId: objective.id,
      itemId: item.id,
      objectiveContentOrigin: objective.contentOrigin ?? "temp_demo"
    },
    createdAt: timestampIso,
    updatedAt: timestampIso
  };
  const safeVersionSlug = canonicalVersion.replace(/[^a-zA-Z0-9_-]/g, "_");
  const versionRecord = {
    versionDocId: `${questionId}__v${safeVersionSlug}`,
    questionId,
    legacyItemId: item.id,
    objectiveId: objective.id,
    version: canonicalVersion,
    schemaVersion: QUESTION_BANK_SCHEMA_VERSION,
    contentHash,
    approvalStatus: objective.initialReviewStatus,
    publicationStatus,
    changeSummary: "Phase 1 baseline migration from CURRICULUM_OBJECTIVES",
    actorId: "phase1_migration_engine",
    publicSnapshot: publicRecord,
    confidentialSnapshot: confidentialRecord,
    createdAt: timestampIso
  };
  return {
    publicRecord,
    confidentialRecord,
    versionRecord,
    validationRecord
  };
}
function buildWorkedExampleCatalogRecord(objective, timestampIso) {
  if (!objective.workedExample || !objective.workedExample.problem) {
    return null;
  }
  const { publicationStatus } = mapApprovalToPublicationStatus(objective.initialReviewStatus);
  return {
    workedExampleId: `we_${objective.id}`,
    objectiveId: objective.id,
    officialTopicId: objective.officialTopicId ?? null,
    cohort: cohortKeyForLevelPathway(objective.level, objective.pathway),
    level: objective.level,
    pathway: objective.pathway,
    topic: objective.topic,
    problem: objective.workedExample.problem,
    steps: objective.workedExample.steps.map((s) => ({ ...s })),
    finalAnswer: objective.workedExample.finalAnswer,
    approvalStatus: objective.initialReviewStatus,
    publicationStatus,
    createdAt: timestampIso,
    updatedAt: timestampIso
  };
}

// server/lib/questionBankStaticFallback.ts
var cachedCorpus = null;
function collectObjectivePracticeItems(obj) {
  return [
    ...obj.guidedItems,
    ...obj.independentItems,
    ...obj.transferItem ? [obj.transferItem] : [],
    ...obj.retentionItem ? [obj.retentionItem] : []
  ];
}
function getServerStaticFallbackCorpus() {
  if (cachedCorpus) return cachedCorpus;
  const topicMap = new Map(
    MOE_SYLLABUS_TOPICS.map((t2) => [t2.id, t2])
  );
  const legacyIdOccurrences = /* @__PURE__ */ new Map();
  for (const obj of CURRICULUM_OBJECTIVES) {
    for (const item of collectObjectivePracticeItems(obj)) {
      const list = legacyIdOccurrences.get(item.id) ?? [];
      list.push({ objectiveId: obj.id, itemId: item.id });
      legacyIdOccurrences.set(item.id, list);
    }
  }
  const timestampIso = "2026-01-01T00:00:00.000Z";
  const publicRecords = [];
  const workedExamples = [];
  const confidentialById = /* @__PURE__ */ new Map();
  const publicById = /* @__PURE__ */ new Map();
  for (const obj of CURRICULUM_OBJECTIVES) {
    const we = buildWorkedExampleCatalogRecord(obj, timestampIso);
    if (we) workedExamples.push(we);
    for (const item of collectObjectivePracticeItems(obj)) {
      const occurrences = legacyIdOccurrences.get(item.id) ?? [];
      const collidingSourceItemId = occurrences.length > 1;
      const collisionGroupQuestionIds = collidingSourceItemId ? occurrences.map((occ) => `${occ.objectiveId}__${occ.itemId}`) : [item.id];
      const questionId = collidingSourceItemId ? `${obj.id}__${item.id}` : item.id;
      const bundle = buildCanonicalQuestionBundle({
        questionId,
        objective: obj,
        item,
        topicMap,
        collidingSourceItemId,
        collisionGroupQuestionIds,
        timestampIso
      });
      const pub = toPublicQuestion(bundle.publicRecord);
      publicRecords.push(pub);
      publicById.set(pub.questionId, pub);
      confidentialById.set(
        bundle.confidentialRecord.questionId,
        bundle.confidentialRecord
      );
    }
  }
  publicRecords.sort((a, b) => a.questionId.localeCompare(b.questionId));
  workedExamples.sort((a, b) => a.workedExampleId.localeCompare(b.workedExampleId));
  cachedCorpus = {
    publicRecords,
    workedExamples,
    confidentialById,
    publicById
  };
  return cachedCorpus;
}
function evaluateServerStaticQuestionAnswer(params) {
  const { publicById, confidentialById } = getServerStaticFallbackCorpus();
  const publicRec = publicById.get(params.questionId);
  const confidential = confidentialById.get(params.questionId);
  if (!publicRec || !confidential) return null;
  const eligible = isQuestionEligibleForStudentDelivery(publicRec);
  if (!eligible && !params.allowUnpublished) {
    return null;
  }
  const evalRes = evaluateDeterministicAnswer(
    params.rawInput,
    confidential.evaluator,
    params.isSkipped
  );
  const matchedOption = confidential.optionsConfidential.find(
    (o2) => o2.label === params.rawInput || o2.id === params.rawInput
  );
  const correctOption = confidential.optionsConfidential.find((o2) => o2.isCorrect);
  return {
    found: true,
    eligibleForStudent: eligible,
    outcome: evalRes.outcome,
    score: evalRes.score,
    normalizedValue: evalRes.normalizedValue,
    feedback: evalRes.feedback,
    misconceptionCode: evalRes.outcome === "correct" ? "" : matchedOption?.misconceptionCode ?? "",
    tutorNote: matchedOption?.simulatedTutorNote ?? confidential.explanation,
    workingSummary: confidential.workedSolution,
    keyTakeaway: confidential.keyTakeaway,
    correctOptionId: params.isSkipped ? null : correctOption?.id ?? null,
    evaluatorVersion: confidential.evaluator.evaluatorVersion
  };
}

// server/lib/questionBankRepository.ts
var QUESTION_BANK_COLLECTIONS = {
  public: "questionBankPublic",
  confidential: "questionBankConfidential",
  versions: "questionBankVersions",
  validation: "questionBankValidation",
  workedExamples: "questionBankWorkedExamples",
  migrations: "questionBankMigrations",
  jobs: "questionBankJobs",
  usageLedger: "questionBankUsageLedger",
  embeddings: "questionBankEmbeddings"
};
var DEFAULT_PAGE_LIMIT = 20;
var MAX_PAGE_LIMIT = 50;
var MAX_FIRESTORE_BATCH_OPS = 400;
function normalizeQuestionBankQuery(raw = {}, allowUnpublished = false) {
  const requestedLimit = Number.isFinite(raw.limit) ? Number(raw.limit) : DEFAULT_PAGE_LIMIT;
  const limit = Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(requestedLimit)));
  const includeUnpublished = allowUnpublished ? Boolean(raw.includeUnpublished) : false;
  const publicationStatus = allowUnpublished ? raw.publicationStatus ?? (includeUnpublished ? void 0 : "published") : "published";
  return {
    cohort: raw.cohort,
    level: raw.level,
    pathway: raw.pathway,
    subject: raw.subject,
    officialTopicId: raw.officialTopicId?.trim() || void 0,
    topic: raw.topic?.trim() || void 0,
    objectiveId: raw.objectiveId?.trim() || void 0,
    purpose: raw.purpose,
    format: raw.format,
    difficultyBand: raw.difficultyBand,
    publicationStatus,
    approvalStatus: raw.approvalStatus,
    includeUnpublished,
    limit,
    cursor: raw.cursor?.trim() || null
  };
}
function matchesPublicFilter(rec, filter, allowUnpublished) {
  if (!allowUnpublished || !filter.includeUnpublished) {
    if (filter.publicationStatus && rec.publicationStatus !== filter.publicationStatus) {
      return false;
    }
    if (!filter.publicationStatus && (rec.publicationStatus !== "published" || !rec.isActive)) {
      return false;
    }
  } else if (filter.publicationStatus && rec.publicationStatus !== filter.publicationStatus) {
    return false;
  }
  if (!allowUnpublished && !isQuestionEligibleForStudentDelivery(rec)) {
    return false;
  }
  if (filter.cohort && rec.cohort !== filter.cohort) return false;
  if (filter.level && rec.level !== filter.level) return false;
  if (filter.pathway && rec.pathway !== filter.pathway) return false;
  if (filter.subject && rec.subject !== filter.subject) return false;
  if (filter.officialTopicId && rec.officialTopicId !== filter.officialTopicId) return false;
  if (filter.topic && rec.topic !== filter.topic) return false;
  if (filter.objectiveId && rec.objectiveId !== filter.objectiveId) return false;
  if (filter.purpose && rec.purpose !== filter.purpose) return false;
  if (filter.format && rec.format !== filter.format) return false;
  if (filter.difficultyBand && rec.difficultyBand !== filter.difficultyBand) return false;
  if (filter.approvalStatus && rec.approvalStatus !== filter.approvalStatus) return false;
  return true;
}
function isPublicRecordEqualExceptTimestamps(existing, next) {
  const { createdAt: _ec, updatedAt: _eu, ...existingRest } = existing;
  const { createdAt: _nc, updatedAt: _nu, ...nextRest } = next;
  return JSON.stringify(existingRest) === JSON.stringify(nextRest);
}
function isConfidentialRecordEqualExceptTimestamps(existing, next) {
  const { createdAt: _ec, updatedAt: _eu, ...existingRest } = existing;
  const { createdAt: _nc, updatedAt: _nu, ...nextRest } = next;
  return JSON.stringify(existingRest) === JSON.stringify(nextRest);
}
function isValidationRecordEqualExceptTimestamp(existing, next) {
  const { checkedAt: _ec, ...existingRest } = existing;
  const { checkedAt: _nc, ...nextRest } = next;
  return JSON.stringify(existingRest) === JSON.stringify(nextRest);
}
function isWorkedExampleEqualExceptTimestamps(existing, next) {
  const { createdAt: _ec, updatedAt: _eu, ...existingRest } = existing;
  const { createdAt: _nc, updatedAt: _nu, ...nextRest } = next;
  return JSON.stringify(existingRest) === JSON.stringify(nextRest);
}
var FirestoreQuestionBankStore = class {
  constructor(db) {
    this.db = db;
    this.sourceKind = "firestore";
  }
  buildIndexedPublicQuery(filter, allowUnpublished) {
    let q = this.db.collection(QUESTION_BANK_COLLECTIONS.public);
    const enforcePubStatus = !allowUnpublished || !filter.includeUnpublished || Boolean(filter.publicationStatus);
    const effectiveStatus = allowUnpublished ? filter.publicationStatus ?? "published" : "published";
    if (enforcePubStatus) {
      q = q.where("publicationStatus", "==", effectiveStatus);
      if (filter.objectiveId) {
        q = q.where("objectiveId", "==", filter.objectiveId);
      } else if (filter.officialTopicId) {
        q = q.where("officialTopicId", "==", filter.officialTopicId);
      } else if (filter.cohort) {
        q = q.where("cohort", "==", filter.cohort);
      } else if (filter.topic) {
        q = q.where("topic", "==", filter.topic);
      } else if (filter.purpose) {
        q = q.where("purpose", "==", filter.purpose);
      } else if (filter.format) {
        q = q.where("format", "==", filter.format);
      } else if (filter.difficultyBand) {
        q = q.where("difficultyBand", "==", filter.difficultyBand);
      } else if (!allowUnpublished || !filter.includeUnpublished) {
        q = q.where("isActive", "==", true);
      }
    } else if (filter.cohort && filter.officialTopicId && filter.purpose) {
      q = q.where("cohort", "==", filter.cohort).where("officialTopicId", "==", filter.officialTopicId).where("purpose", "==", filter.purpose);
    } else if (filter.cohort && filter.purpose && filter.format) {
      q = q.where("cohort", "==", filter.cohort).where("purpose", "==", filter.purpose).where("format", "==", filter.format);
    } else if (filter.cohort && filter.difficultyBand) {
      q = q.where("cohort", "==", filter.cohort).where("difficultyBand", "==", filter.difficultyBand);
    } else if (filter.objectiveId && filter.purpose) {
      q = q.where("objectiveId", "==", filter.objectiveId).where("purpose", "==", filter.purpose);
    }
    return q.orderBy("questionId", "asc");
  }
  async hasAnyPublicDocuments() {
    const probe = await this.db.collection(QUESTION_BANK_COLLECTIONS.public).limit(1).get();
    return !probe.empty;
  }
  async queryPublic(filter, allowUnpublished) {
    const baseQuery = this.buildIndexedPublicQuery(filter, allowUnpublished);
    const collected = [];
    let scanCursor = filter.cursor;
    let exhausted = false;
    const maxBoundedHops = 5;
    for (let hop = 0; hop < maxBoundedHops && collected.length < filter.limit + 1; hop += 1) {
      let pageQuery = baseQuery.limit(MAX_PAGE_LIMIT);
      if (scanCursor) {
        pageQuery = pageQuery.startAfter(scanCursor);
      }
      const snap = await pageQuery.get();
      if (snap.empty) {
        exhausted = true;
        break;
      }
      for (const docSnap of snap.docs) {
        const raw = docSnap.data();
        const safe = toPublicQuestion(raw);
        if (matchesPublicFilter(safe, filter, allowUnpublished)) {
          collected.push(safe);
          if (collected.length >= filter.limit + 1) break;
        }
      }
      const lastDoc = snap.docs[snap.docs.length - 1];
      scanCursor = lastDoc.get("questionId");
      if (snap.docs.length < MAX_PAGE_LIMIT) {
        exhausted = true;
        break;
      }
    }
    const hasMore = !exhausted || collected.length > filter.limit;
    const items = collected.slice(0, filter.limit);
    const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].questionId : null;
    return {
      items,
      totalMatched: items.length,
      pageSize: filter.limit,
      nextCursor,
      hasMore,
      source: "firestore"
    };
  }
  async getPublicById(questionId, allowUnpublished) {
    const snap = await this.db.collection(QUESTION_BANK_COLLECTIONS.public).doc(questionId).get();
    if (!snap.exists) return null;
    const rec = snap.data();
    if (!allowUnpublished && !isQuestionEligibleForStudentDelivery(rec)) {
      return null;
    }
    return toPublicQuestion(rec);
  }
  async getConfidentialById(questionId) {
    const snap = await this.db.collection(QUESTION_BANK_COLLECTIONS.confidential).doc(questionId).get();
    return snap.exists ? snap.data() : null;
  }
  async listVersionsByQuestionId(questionId, limit = 20) {
    const bounded = Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(limit)));
    const snap = await this.db.collection(QUESTION_BANK_COLLECTIONS.versions).where("questionId", "==", questionId).limit(bounded).get();
    return snap.docs.map((d) => d.data()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  async getValidationById(questionId) {
    const snap = await this.db.collection(QUESTION_BANK_COLLECTIONS.validation).doc(questionId).get();
    return snap.exists ? snap.data() : null;
  }
  async queryValidationRecords(options) {
    const pageSize = Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(options.limit ?? DEFAULT_PAGE_LIMIT)));
    let q = this.db.collection(QUESTION_BANK_COLLECTIONS.validation);
    if (options.onlyInvalid) {
      q = q.where("isValid", "==", false);
    } else if (options.onlyWarnings) {
      q = q.where("hasWarnings", "==", true);
    }
    q = q.orderBy("questionId", "asc").limit(pageSize + 1);
    if (options.cursor) {
      q = q.startAfter(options.cursor);
    }
    const snap = await q.get();
    const docs = snap.docs.map((d) => d.data());
    const hasMore = docs.length > pageSize;
    const items = docs.slice(0, pageSize);
    const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].questionId : null;
    return {
      items,
      totalMatched: items.length,
      pageSize,
      nextCursor,
      hasMore,
      source: "firestore"
    };
  }
  async queryWorkedExamples(filter) {
    const pageSize = Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(filter.limit ?? DEFAULT_PAGE_LIMIT)));
    let q = this.db.collection(QUESTION_BANK_COLLECTIONS.workedExamples);
    if (!filter.includeUnpublished) {
      q = q.where("publicationStatus", "==", "published");
    } else if (filter.cohort) {
      q = q.where("cohort", "==", filter.cohort);
    } else if (filter.objectiveId) {
      q = q.where("objectiveId", "==", filter.objectiveId);
    }
    q = q.orderBy("workedExampleId", "asc").limit(MAX_PAGE_LIMIT);
    if (filter.cursor) {
      q = q.startAfter(filter.cursor);
    }
    const snap = await q.get();
    const matched = snap.docs.map((d) => d.data()).filter((we) => {
      if (!filter.includeUnpublished && we.publicationStatus !== "published") return false;
      if (filter.cohort && we.cohort !== filter.cohort) return false;
      if (filter.objectiveId && we.objectiveId !== filter.objectiveId) return false;
      return true;
    });
    const hasMore = matched.length > pageSize || snap.docs.length === MAX_PAGE_LIMIT;
    const items = matched.slice(0, pageSize);
    const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].workedExampleId : null;
    return {
      items,
      totalMatched: items.length,
      pageSize,
      nextCursor,
      hasMore,
      source: "firestore"
    };
  }
  async getMigrationReportById(runId) {
    const snap = await this.db.collection(QUESTION_BANK_COLLECTIONS.migrations).doc(runId).get();
    return snap.exists ? snap.data() : null;
  }
  async listLatestMigrationReports(limit = 10) {
    const bounded = Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(limit)));
    const snap = await this.db.collection(QUESTION_BANK_COLLECTIONS.migrations).orderBy("executedAt", "desc").limit(bounded).get();
    return snap.docs.map((d) => d.data());
  }
  async upsertBundlesIdempotent(params) {
    let createdCount = 0;
    let updatedCount = 0;
    let unchangedSkippedCount = 0;
    let workedExamplesWrittenCount = 0;
    let batch = this.db.batch();
    let opCount = 0;
    const flushIfNeeded = async (incomingOps = 1) => {
      if (opCount + incomingOps > MAX_FIRESTORE_BATCH_OPS && opCount > 0) {
        await batch.commit();
        batch = this.db.batch();
        opCount = 0;
      }
    };
    const existingPublicMap = /* @__PURE__ */ new Map();
    const existingConfMap = /* @__PURE__ */ new Map();
    const existingValMap = /* @__PURE__ */ new Map();
    const chunkSize = 100;
    for (let i = 0; i < params.bundles.length; i += chunkSize) {
      const slice = params.bundles.slice(i, i + chunkSize);
      const pubRefs = slice.map(
        (b) => this.db.collection(QUESTION_BANK_COLLECTIONS.public).doc(b.publicRecord.questionId)
      );
      const confRefs = slice.map(
        (b) => this.db.collection(QUESTION_BANK_COLLECTIONS.confidential).doc(b.publicRecord.questionId)
      );
      const valRefs = slice.map(
        (b) => this.db.collection(QUESTION_BANK_COLLECTIONS.validation).doc(b.publicRecord.questionId)
      );
      const [pubSnaps, confSnaps, valSnaps] = await Promise.all([
        this.db.getAll(...pubRefs),
        this.db.getAll(...confRefs),
        this.db.getAll(...valRefs)
      ]);
      pubSnaps.forEach((snap) => {
        if (snap.exists) existingPublicMap.set(snap.id, snap.data());
      });
      confSnaps.forEach((snap) => {
        if (snap.exists) existingConfMap.set(snap.id, snap.data());
      });
      valSnaps.forEach((snap) => {
        if (snap.exists) existingValMap.set(snap.id, snap.data());
      });
    }
    for (const bundle of params.bundles) {
      const qId = bundle.publicRecord.questionId;
      const existingPub = existingPublicMap.get(qId);
      const existingConf = existingConfMap.get(qId);
      const existingVal = existingValMap.get(qId);
      if (!existingPub || !existingConf) {
        await flushIfNeeded(4);
        batch.set(this.db.collection(QUESTION_BANK_COLLECTIONS.public).doc(qId), bundle.publicRecord);
        batch.set(
          this.db.collection(QUESTION_BANK_COLLECTIONS.confidential).doc(qId),
          bundle.confidentialRecord
        );
        batch.set(
          this.db.collection(QUESTION_BANK_COLLECTIONS.validation).doc(qId),
          bundle.validationRecord
        );
        batch.set(
          this.db.collection(QUESTION_BANK_COLLECTIONS.versions).doc(bundle.versionRecord.versionDocId),
          bundle.versionRecord
        );
        opCount += 4;
        createdCount += 1;
      } else if (isPublicRecordEqualExceptTimestamps(existingPub, bundle.publicRecord) && isConfidentialRecordEqualExceptTimestamps(existingConf, bundle.confidentialRecord) && (!existingVal || isValidationRecordEqualExceptTimestamp(existingVal, bundle.validationRecord))) {
        unchangedSkippedCount += 1;
      } else {
        await flushIfNeeded(4);
        const nextPublic = toPublicQuestion({
          ...bundle.publicRecord,
          createdAt: existingPub.createdAt
        });
        const nextConf = {
          ...bundle.confidentialRecord,
          createdAt: existingConf.createdAt
        };
        const hashPrefix = nextConf.duplicateMetadata.contentHash.slice(0, 8);
        const versionDocId = `${bundle.versionRecord.versionDocId}__${hashPrefix}`;
        const nextVersion = {
          ...bundle.versionRecord,
          versionDocId,
          publicSnapshot: nextPublic,
          confidentialSnapshot: nextConf
        };
        batch.set(this.db.collection(QUESTION_BANK_COLLECTIONS.public).doc(qId), nextPublic);
        batch.set(this.db.collection(QUESTION_BANK_COLLECTIONS.confidential).doc(qId), nextConf);
        batch.set(
          this.db.collection(QUESTION_BANK_COLLECTIONS.validation).doc(qId),
          bundle.validationRecord
        );
        batch.set(this.db.collection(QUESTION_BANK_COLLECTIONS.versions).doc(versionDocId), nextVersion);
        opCount += 4;
        updatedCount += 1;
      }
    }
    const existingWeMap = /* @__PURE__ */ new Map();
    for (let i = 0; i < params.workedExamples.length; i += chunkSize) {
      const slice = params.workedExamples.slice(i, i + chunkSize);
      const refs = slice.map(
        (we) => this.db.collection(QUESTION_BANK_COLLECTIONS.workedExamples).doc(we.workedExampleId)
      );
      const snaps = await this.db.getAll(...refs);
      snaps.forEach((snap) => {
        if (snap.exists) existingWeMap.set(snap.id, snap.data());
      });
    }
    for (const we of params.workedExamples) {
      const existingWe = existingWeMap.get(we.workedExampleId);
      if (!existingWe) {
        await flushIfNeeded(1);
        batch.set(
          this.db.collection(QUESTION_BANK_COLLECTIONS.workedExamples).doc(we.workedExampleId),
          we
        );
        opCount += 1;
        workedExamplesWrittenCount += 1;
      } else if (!isWorkedExampleEqualExceptTimestamps(existingWe, we)) {
        await flushIfNeeded(1);
        batch.set(
          this.db.collection(QUESTION_BANK_COLLECTIONS.workedExamples).doc(we.workedExampleId),
          { ...we, createdAt: existingWe.createdAt }
        );
        opCount += 1;
        workedExamplesWrittenCount += 1;
      }
    }
    await flushIfNeeded(1);
    const finalizedReport = {
      ...params.report,
      counts: {
        ...params.report.counts,
        createdCount,
        updatedCount,
        unchangedSkippedCount
      }
    };
    batch.set(
      this.db.collection(QUESTION_BANK_COLLECTIONS.migrations).doc(finalizedReport.runId),
      finalizedReport
    );
    opCount += 1;
    if (opCount > 0) {
      await batch.commit();
    }
    return {
      createdCount,
      updatedCount,
      unchangedSkippedCount,
      workedExamplesWrittenCount
    };
  }
};
function getStaticFallbackCorpus() {
  return getServerStaticFallbackCorpus();
}
var QuestionBankRepository = class {
  constructor(options = {}) {
    this.options = options;
  }
  resolveStore() {
    if (this.options.store) return this.options.store;
    const db = getAdminFirestore(this.options.env ?? loadServerEnv());
    return db ? new FirestoreQuestionBankStore(db) : null;
  }
  async queryPublicQuestions(rawFilter = {}, allowUnpublished = false) {
    const filter = normalizeQuestionBankQuery(rawFilter, allowUnpublished);
    const store = this.resolveStore();
    if (store) {
      const res = await store.queryPublic(filter, allowUnpublished);
      if (res.items.length > 0 || store.sourceKind === "injected_store") {
        return res;
      }
      if (store instanceof FirestoreQuestionBankStore) {
        const hasDocs = await store.hasAnyPublicDocuments();
        if (hasDocs) {
          return res;
        }
        return this.queryStaticFallback(filter, allowUnpublished, "firestore_question_bank_empty");
      }
      return res;
    }
    return this.queryStaticFallback(filter, allowUnpublished, "firebase_admin_not_configured");
  }
  async getPublicQuestionById(questionId, allowUnpublished = false) {
    const store = this.resolveStore();
    if (store) {
      const found = await store.getPublicById(questionId, allowUnpublished);
      if (found || store.sourceKind === "injected_store") {
        return { item: found, source: store.sourceKind };
      }
      if (store instanceof FirestoreQuestionBankStore && await store.hasAnyPublicDocuments()) {
        return { item: null, source: "firestore" };
      }
    }
    const staticRec = getStaticFallbackCorpus().publicRecords.find((q) => q.questionId === questionId) ?? null;
    if (!staticRec) return { item: null, source: "static_fallback" };
    if (!allowUnpublished && !isQuestionEligibleForStudentDelivery(staticRec)) {
      return { item: null, source: "static_fallback" };
    }
    return { item: toPublicQuestion(staticRec), source: "static_fallback" };
  }
  async evaluateQuestionSubmission(params) {
    const allowUnpublished = Boolean(params.allowUnpublished);
    const pubLookup = await this.getPublicQuestionById(params.questionId, allowUnpublished);
    if (!pubLookup.item) {
      return null;
    }
    const store = this.resolveStore();
    if (store && (pubLookup.source === "firestore" || pubLookup.source === "injected_store")) {
      const confidential = await store.getConfidentialById(params.questionId);
      if (!confidential) {
        return null;
      }
      const evalRes = evaluateDeterministicAnswer(
        params.rawInput,
        confidential.evaluator,
        params.isSkipped
      );
      const matchedOption = confidential.optionsConfidential.find(
        (o2) => o2.label === params.rawInput || o2.id === params.rawInput
      );
      const correctOption = confidential.optionsConfidential.find((o2) => o2.isCorrect);
      return {
        found: true,
        outcome: evalRes.outcome,
        score: evalRes.score,
        normalizedValue: evalRes.normalizedValue,
        feedback: evalRes.feedback,
        misconceptionCode: evalRes.outcome === "correct" ? "" : matchedOption?.misconceptionCode ?? "",
        tutorNote: matchedOption?.simulatedTutorNote ?? confidential.explanation,
        workingSummary: confidential.workedSolution,
        keyTakeaway: confidential.keyTakeaway,
        correctOptionId: params.isSkipped ? null : correctOption?.id ?? null,
        evaluatorVersion: confidential.evaluator.evaluatorVersion,
        source: store.sourceKind
      };
    }
    const fallbackEval = evaluateServerStaticQuestionAnswer({
      questionId: params.questionId,
      rawInput: params.rawInput,
      isSkipped: params.isSkipped,
      allowUnpublished
    });
    if (!fallbackEval || !fallbackEval.eligibleForStudent && !allowUnpublished) {
      return null;
    }
    return {
      found: true,
      outcome: fallbackEval.outcome,
      score: fallbackEval.score,
      normalizedValue: fallbackEval.normalizedValue,
      feedback: fallbackEval.feedback,
      misconceptionCode: fallbackEval.misconceptionCode,
      tutorNote: fallbackEval.tutorNote,
      workingSummary: fallbackEval.workingSummary,
      keyTakeaway: fallbackEval.keyTakeaway,
      correctOptionId: fallbackEval.correctOptionId,
      evaluatorVersion: fallbackEval.evaluatorVersion,
      source: "static_fallback"
    };
  }
  async getConfidentialQuestionDetail(questionId) {
    const store = this.resolveStore();
    if (!store) {
      return {
        publicRecord: null,
        confidentialRecord: null,
        validationRecord: null,
        versions: [],
        source: "unavailable"
      };
    }
    const [publicRecord, confidentialRecord, validationRecord, versions] = await Promise.all([
      store.getPublicById(questionId, true),
      store.getConfidentialById(questionId),
      store.getValidationById(questionId),
      store.listVersionsByQuestionId(questionId)
    ]);
    return {
      publicRecord,
      confidentialRecord,
      validationRecord,
      versions,
      source: store.sourceKind
    };
  }
  async queryValidationRecords(options) {
    const store = this.resolveStore();
    if (!store) return null;
    return store.queryValidationRecords(options);
  }
  async queryWorkedExamples(filter, allowUnpublished = false) {
    const effectiveIncludeUnpublished = allowUnpublished ? Boolean(filter.includeUnpublished) : false;
    const store = this.resolveStore();
    if (store) {
      const res = await store.queryWorkedExamples({
        ...filter,
        includeUnpublished: effectiveIncludeUnpublished
      });
      if (res.items.length > 0 || store.sourceKind === "injected_store") {
        return res;
      }
      if (store instanceof FirestoreQuestionBankStore && await store.hasAnyPublicDocuments()) {
        return res;
      }
    }
    const pageSize = Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(filter.limit ?? DEFAULT_PAGE_LIMIT)));
    const matched = getStaticFallbackCorpus().workedExamples.filter((we) => {
      if (!effectiveIncludeUnpublished && we.publicationStatus !== "published") return false;
      if (filter.cohort && we.cohort !== filter.cohort) return false;
      if (filter.objectiveId && we.objectiveId !== filter.objectiveId) return false;
      return true;
    });
    const startIdx = filter.cursor ? matched.findIndex((item) => item.workedExampleId > filter.cursor) : 0;
    const effectiveStart = startIdx === -1 ? matched.length : startIdx;
    const items = matched.slice(effectiveStart, effectiveStart + pageSize);
    const hasMore = effectiveStart + items.length < matched.length;
    return {
      items,
      totalMatched: matched.length,
      pageSize,
      nextCursor: hasMore && items.length > 0 ? items[items.length - 1].workedExampleId : null,
      hasMore,
      source: "static_fallback",
      fallbackReason: store ? "firestore_question_bank_empty" : "firebase_admin_not_configured"
    };
  }
  async listLatestMigrationReports(limit = 10) {
    const store = this.resolveStore();
    if (!store) return null;
    return store.listLatestMigrationReports(limit);
  }
  queryStaticFallback(filter, allowUnpublished, fallbackReason) {
    const matched = getStaticFallbackCorpus().publicRecords.filter(
      (rec) => matchesPublicFilter(rec, filter, allowUnpublished)
    );
    const startIdx = filter.cursor ? matched.findIndex((item) => item.questionId > filter.cursor) : 0;
    const effectiveStart = startIdx === -1 ? matched.length : startIdx;
    const items = matched.slice(effectiveStart, effectiveStart + filter.limit).map(toPublicQuestion);
    const hasMore = effectiveStart + items.length < matched.length;
    const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].questionId : null;
    return {
      items,
      totalMatched: matched.length,
      pageSize: filter.limit,
      nextCursor,
      hasMore,
      source: "static_fallback",
      fallbackReason
    };
  }
};

// server/lib/questionBankMigration.ts
function incrementBucket(record, key) {
  record[key] = (record[key] ?? 0) + 1;
}
function prepareQuestionBankMigrationData(params) {
  const objectives = params.objectives ?? CURRICULUM_OBJECTIVES;
  const syllabusTopics = params.syllabusTopics ?? MOE_SYLLABUS_TOPICS;
  const timestampIso = params.timestampIso ?? (/* @__PURE__ */ new Date()).toISOString();
  const runId = params.runId ?? `qb_mig_${timestampIso.replace(/[^0-9]/g, "").slice(0, 14)}_${crypto3.randomBytes(3).toString("hex")}`;
  const topicMap = new Map(syllabusTopics.map((t2) => [t2.id, t2]));
  const idOccurrences = /* @__PURE__ */ new Map();
  let totalSourceItemCount = 0;
  for (const obj of objectives) {
    const items = [
      ...obj.guidedItems,
      ...obj.independentItems,
      ...obj.transferItem ? [obj.transferItem] : [],
      ...obj.retentionItem ? [obj.retentionItem] : []
    ];
    totalSourceItemCount += items.length;
    for (const item of items) {
      const existing = idOccurrences.get(item.id) ?? [];
      existing.push({ objective: obj, item });
      idOccurrences.set(item.id, existing);
    }
  }
  const duplicateSourceItemIds = [];
  for (const [legacyItemId, occs] of idOccurrences.entries()) {
    if (occs.length > 1) {
      duplicateSourceItemIds.push({
        legacyItemId,
        occurrences: occs.map(({ objective, item }) => ({
          questionId: `${objective.id}__${item.id}`,
          objectiveId: objective.id,
          officialTopicId: objective.officialTopicId ?? null,
          cohort: cohortKeyForLevelPathway(objective.level, objective.pathway),
          promptPreview: item.prompt.slice(0, 90)
        }))
      });
    }
  }
  duplicateSourceItemIds.sort((a, b) => a.legacyItemId.localeCompare(b.legacyItemId));
  const bundles = [];
  const workedExamples = [];
  const coveredOfficialTopicIds = /* @__PURE__ */ new Set();
  const coveredObjectiveIds = /* @__PURE__ */ new Set();
  const byCohort = {};
  const byPurpose = {};
  const byFormat = {};
  const byApprovalStatus = {};
  const byPublicationStatus = {};
  const byQuarantineStatus = {};
  const flaggedLegacyRecords = [];
  const invalidRecords = [];
  const warningRecordsSummary = [];
  const contentHashBuckets = /* @__PURE__ */ new Map();
  const stemHashBuckets = /* @__PURE__ */ new Map();
  let totalGuidedQuestions = 0;
  let totalIndependentQuestions = 0;
  let totalTransferQuestions = 0;
  let totalRetentionQuestions = 0;
  for (const obj of objectives) {
    coveredObjectiveIds.add(obj.id);
    if (obj.officialTopicId && topicMap.has(obj.officialTopicId)) {
      coveredOfficialTopicIds.add(obj.officialTopicId);
    }
    const we = buildWorkedExampleCatalogRecord(obj, timestampIso);
    if (we) {
      workedExamples.push(we);
    }
    const transferList = obj.transferItem ? [obj.transferItem] : [];
    const retentionList = obj.retentionItem ? [obj.retentionItem] : [];
    const objItems = [
      ...obj.guidedItems,
      ...obj.independentItems,
      ...transferList,
      ...retentionList
    ];
    totalGuidedQuestions += obj.guidedItems.length;
    totalIndependentQuestions += obj.independentItems.length;
    totalTransferQuestions += transferList.length;
    totalRetentionQuestions += retentionList.length;
    const objQuestionIds = [];
    for (const item of objItems) {
      const occurrences = idOccurrences.get(item.id) ?? [];
      const collidingSourceItemId = occurrences.length > 1;
      const collisionGroupQuestionIds = collidingSourceItemId ? occurrences.map((occ) => `${occ.objective.id}__${occ.item.id}`) : [item.id];
      const questionId = collidingSourceItemId ? `${obj.id}__${item.id}` : item.id;
      objQuestionIds.push(questionId);
      const bundle = buildCanonicalQuestionBundle({
        questionId,
        objective: obj,
        item,
        topicMap,
        collidingSourceItemId,
        collisionGroupQuestionIds,
        timestampIso
      });
      bundles.push(bundle);
      incrementBucket(byCohort, bundle.publicRecord.cohort);
      incrementBucket(byPurpose, bundle.publicRecord.purpose);
      incrementBucket(byFormat, bundle.publicRecord.format);
      incrementBucket(byApprovalStatus, bundle.publicRecord.approvalStatus);
      incrementBucket(byPublicationStatus, bundle.publicRecord.publicationStatus);
      incrementBucket(byQuarantineStatus, bundle.publicRecord.quarantineStatus);
      const cHash = bundle.confidentialRecord.duplicateMetadata.contentHash;
      const cList = contentHashBuckets.get(cHash) ?? [];
      cList.push(questionId);
      contentHashBuckets.set(cHash, cList);
      const sHash = bundle.confidentialRecord.duplicateMetadata.stemNormalizedHash;
      const sList = stemHashBuckets.get(sHash) ?? [];
      sList.push(questionId);
      stemHashBuckets.set(sHash, sList);
      if (!bundle.validationRecord.isValid) {
        invalidRecords.push(bundle.validationRecord);
      }
      if (bundle.validationRecord.hasWarnings) {
        warningRecordsSummary.push({
          questionId,
          objectiveId: obj.id,
          warningCodes: bundle.validationRecord.issues.filter((i) => i.severity === "warning").map((i) => i.code)
        });
      }
    }
    const linkedTopic = obj.officialTopicId ? topicMap.get(obj.officialTopicId) : void 0;
    const cohortMismatch = linkedTopic && (linkedTopic.level !== obj.level || linkedTopic.pathway !== obj.pathway);
    if (obj.contentOrigin === "legacy_demo_needs_remapping" || !linkedTopic || cohortMismatch) {
      flaggedLegacyRecords.push({
        objectiveId: obj.id,
        level: obj.level,
        pathway: obj.pathway,
        officialTopicId: obj.officialTopicId ?? null,
        contentOrigin: obj.contentOrigin ?? "temp_demo",
        flagReason: obj.scopeNote ?? (!linkedTopic ? "Missing or unmapped officialTopicId" : `Objective cohort ${obj.level}_${obj.pathway} does not match official topic ${linkedTopic.id} (${linkedTopic.cohort})`),
        recommendedTargetCohort: linkedTopic ? linkedTopic.cohort : void 0,
        recommendedTargetTopicId: linkedTopic ? linkedTopic.id : void 0,
        affectedQuestionIds: objQuestionIds
      });
    }
  }
  const exactContentDuplicates = Array.from(contentHashBuckets.entries()).filter(([, ids]) => ids.length > 1).map(([contentHash, questionIds]) => ({ contentHash, questionIds }));
  const nearDuplicatePrompts = Array.from(stemHashBuckets.entries()).filter(([, ids]) => ids.length > 1).map(([stemNormalizedHash, questionIds]) => ({ stemNormalizedHash, questionIds }));
  const mismatches = [];
  if (bundles.length !== totalSourceItemCount) {
    mismatches.push(
      `Bundle count (${bundles.length}) !== source item count (${totalSourceItemCount}).`
    );
  }
  const uniqueQuestionIds = new Set(bundles.map((b) => b.publicRecord.questionId));
  if (uniqueQuestionIds.size !== bundles.length) {
    mismatches.push(
      `Duplicate canonical questionIds found: ${uniqueQuestionIds.size} unique for ${bundles.length} bundles.`
    );
  }
  if (coveredObjectiveIds.size !== objectives.length) {
    mismatches.push(
      `Covered objectives (${coveredObjectiveIds.size}) !== total objectives (${objectives.length}).`
    );
  }
  let allContentHashesVerified = true;
  const itemLookup = /* @__PURE__ */ new Map();
  for (const obj of objectives) {
    const items = [
      ...obj.guidedItems,
      ...obj.independentItems,
      ...obj.transferItem ? [obj.transferItem] : [],
      ...obj.retentionItem ? [obj.retentionItem] : []
    ];
    for (const item of items) {
      itemLookup.set(`${obj.id}::${item.id}`, { obj, item });
    }
  }
  for (const bundle of bundles) {
    const source = itemLookup.get(
      `${bundle.publicRecord.objectiveId}::${bundle.publicRecord.legacyItemId}`
    );
    if (!source) {
      allContentHashesVerified = false;
      mismatches.push(`Missing source pair for ${bundle.publicRecord.questionId}.`);
      continue;
    }
    const recomputed = computeSha256(buildContentHashInput(source.obj, source.item));
    if (recomputed !== bundle.confidentialRecord.duplicateMetadata.contentHash) {
      allContentHashesVerified = false;
      mismatches.push(`Content hash mismatch for ${bundle.publicRecord.questionId}.`);
    }
  }
  const validQuestionsCount = bundles.filter((b) => b.validationRecord.isValid).length;
  const questionsWithWarningsCount = bundles.filter((b) => b.validationRecord.hasWarnings).length;
  const quarantinedBundles = bundles.filter(
    (b) => b.publicRecord.quarantineStatus !== "none"
  );
  const publishedStudentSafeCount = bundles.filter(
    (b) => b.publicRecord.publicationStatus === "published" && b.publicRecord.isActive && b.publicRecord.quarantineStatus === "none"
  ).length;
  const humanReviewRequiredQuestionIds = bundles.filter((b) => b.publicRecord.requiresHumanReview).map((b) => b.publicRecord.questionId);
  let totalHintLeakWarnings = 0;
  let genuineLeakCount = 0;
  let falsePositiveCount = 0;
  let ambiguousHumanReviewCount = 0;
  for (const bundle of bundles) {
    for (const iss of bundle.validationRecord.issues) {
      if (iss.code !== "HINT_ANSWER_LEAK_WARNING") continue;
      totalHintLeakWarnings += 1;
      if (iss.auditClassification === "genuine_leak") genuineLeakCount += 1;
      else if (iss.auditClassification === "false_positive") falsePositiveCount += 1;
      else ambiguousHumanReviewCount += 1;
    }
  }
  const report = {
    runId,
    dryRun: true,
    executedAt: timestampIso,
    schemaVersion: QUESTION_BANK_SCHEMA_VERSION,
    targetFirebaseProjectId: params.targetFirebaseProjectId,
    targetFirestoreDatabaseId: params.targetFirestoreDatabaseId,
    storageTarget: "dry_run_only",
    counts: {
      totalObjectivesScanned: objectives.length,
      totalOfficialTopicsCovered: coveredOfficialTopicIds.size,
      totalQuestionsExtracted: bundles.length,
      totalGuidedQuestions,
      totalIndependentQuestions,
      totalTransferQuestions,
      totalRetentionQuestions,
      workedExamplesCountSeparate: workedExamples.length,
      validQuestionsCount,
      invalidQuestionsCount: invalidRecords.length,
      questionsWithWarningsCount,
      quarantinedQuestionsCount: quarantinedBundles.length,
      publishedStudentSafeCount,
      duplicateSourceItemIdGroupsCount: duplicateSourceItemIds.length,
      exactContentDuplicatesCount: exactContentDuplicates.length,
      nearDuplicatePromptsCount: nearDuplicatePrompts.length,
      legacyFlaggedObjectivesCount: flaggedLegacyRecords.length,
      createdCount: 0,
      updatedCount: 0,
      unchangedSkippedCount: 0
    },
    byCohort,
    byPurpose,
    byFormat,
    byApprovalStatus,
    byPublicationStatus,
    byQuarantineStatus,
    hintAuditSummary: {
      totalHintLeakWarnings,
      genuineLeakCount,
      falsePositiveCount,
      ambiguousHumanReviewCount,
      quarantinedQuestionIds: quarantinedBundles.map((b) => b.publicRecord.questionId),
      humanReviewRequiredQuestionIds
    },
    duplicateSourceItemIds,
    exactContentDuplicates,
    nearDuplicatePrompts,
    flaggedLegacyRecords,
    invalidRecords,
    warningRecordsSummary,
    reconciliation: {
      sourceCountMatchesMigratedCount: bundles.length === totalSourceItemCount && uniqueQuestionIds.size === bundles.length,
      allSourceObjectivesAccountedFor: coveredObjectiveIds.size === objectives.length,
      allContentHashesVerified,
      mismatches
    }
  };
  return { report, bundles, workedExamples };
}
async function runQuestionBankMigration(options = {}) {
  const dryRun = options.dryRun !== false;
  const env = options.env ?? loadServerEnv();
  const prepared = prepareQuestionBankMigrationData({
    objectives: options.objectives,
    syllabusTopics: options.syllabusTopics,
    timestampIso: options.timestampIso,
    runId: options.runId,
    targetFirebaseProjectId: env.firebaseProjectId,
    targetFirestoreDatabaseId: env.firebaseDatabaseId
  });
  if (dryRun) {
    return prepared;
  }
  let store = options.store ?? null;
  if (!store) {
    const db = getAdminFirestore(env);
    if (!db) {
      throw new FirebaseAdminNotConfiguredError(
        "Cannot execute live Firestore migration without configured Firebase Admin credentials. Run with dryRun: true or configure server Admin credentials."
      );
    }
    store = new FirestoreQuestionBankStore(db);
  }
  const executableReport = {
    ...prepared.report,
    dryRun: false,
    storageTarget: store.sourceKind
  };
  const upsertSummary = await store.upsertBundlesIdempotent({
    bundles: prepared.bundles,
    workedExamples: prepared.workedExamples,
    report: executableReport
  });
  executableReport.counts.createdCount = upsertSummary.createdCount;
  executableReport.counts.updatedCount = upsertSummary.updatedCount;
  executableReport.counts.unchangedSkippedCount = upsertSummary.unchangedSkippedCount;
  return {
    report: executableReport,
    bundles: prepared.bundles,
    workedExamples: prepared.workedExamples
  };
}

// server/routes/questionBank.ts
var VALID_ID_RE2 = /^[a-zA-Z0-9_-]{1,128}$/;
var VALID_COHORTS = /* @__PURE__ */ new Set([
  "P1",
  "P2",
  "P3",
  "P4",
  "P5_Standard",
  "P5_Foundation",
  "P6_Standard",
  "P6_Foundation"
]);
var VALID_LEVELS = /* @__PURE__ */ new Set(["P1", "P2", "P3", "P4", "P5", "P6"]);
var VALID_PATHWAYS = /* @__PURE__ */ new Set(["Core", "Standard", "Foundation"]);
var VALID_PURPOSES = /* @__PURE__ */ new Set([
  "diagnostic_broad",
  "diagnostic_targeted",
  "teaching",
  "guided_practice",
  "independent_check",
  "transfer",
  "retention_check"
]);
var VALID_FORMATS = /* @__PURE__ */ new Set([
  "single_choice",
  "numeric_input",
  "fraction_input"
]);
var VALID_DIFFICULTY_BANDS = /* @__PURE__ */ new Set(["foundational", "standard", "stretch"]);
var VALID_PUBLICATION_STATUSES = /* @__PURE__ */ new Set([
  "unpublished_draft",
  "published",
  "retired",
  "superseded"
]);
function readStringQuery(req, key) {
  const val = req.query[key];
  if (typeof val !== "string") return void 0;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : void 0;
}
function readBooleanQuery(req, key) {
  const raw = readStringQuery(req, key);
  if (raw === void 0) return void 0;
  if (raw === "true") return true;
  if (raw === "false") return false;
  throw new ApiError(400, "INVALID_QUERY_PARAM", `Query parameter "${key}" must be true or false.`);
}
function readBoundedLimit(req) {
  const raw = readStringQuery(req, "limit");
  if (!raw) return DEFAULT_PAGE_LIMIT;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_PAGE_LIMIT) {
    throw new ApiError(
      400,
      "INVALID_QUERY_PARAM",
      `Query parameter "limit" must be an integer between 1 and ${MAX_PAGE_LIMIT}.`
    );
  }
  return parsed;
}
function readEnumQuery(req, key, allowed) {
  const raw = readStringQuery(req, key);
  if (!raw) return void 0;
  if (!allowed.has(raw)) {
    throw new ApiError(400, "INVALID_QUERY_PARAM", `Invalid value for query parameter "${key}".`);
  }
  return raw;
}
function isVerifiedReviewer(req) {
  const auth = req.serverAuth;
  return Boolean(auth && auth.emailVerified && (auth.role === "reviewer" || auth.role === "admin"));
}
function createQuestionBankRouter(options = {}) {
  const router = express.Router();
  const env = options.env ?? loadServerEnv();
  const authMiddleware = options.authMiddleware ?? requireAuth;
  const repository = new QuestionBankRepository({ env, store: options.store });
  router.get("/public", authMiddleware, async (req, res, next) => {
    try {
      const reviewerAllowed = isVerifiedReviewer(req);
      const requestedIncludeUnpublished = readBooleanQuery(req, "includeUnpublished") ?? false;
      const requestedPubStatus = readEnumQuery(
        req,
        "publicationStatus",
        VALID_PUBLICATION_STATUSES
      );
      if (!reviewerAllowed && (requestedIncludeUnpublished || requestedPubStatus && requestedPubStatus !== "published")) {
        next(
          new ApiError(
            403,
            "FORBIDDEN",
            "Unpublished question bank items are restricted to verified reviewers."
          )
        );
        return;
      }
      const filter = {
        cohort: readEnumQuery(req, "cohort", VALID_COHORTS),
        level: readEnumQuery(req, "level", VALID_LEVELS),
        pathway: readEnumQuery(req, "pathway", VALID_PATHWAYS),
        officialTopicId: readStringQuery(req, "officialTopicId"),
        topic: readStringQuery(req, "topic"),
        objectiveId: readStringQuery(req, "objectiveId"),
        purpose: readEnumQuery(req, "purpose", VALID_PURPOSES),
        format: readEnumQuery(req, "format", VALID_FORMATS),
        difficultyBand: readEnumQuery(req, "difficultyBand", VALID_DIFFICULTY_BANDS),
        publicationStatus: requestedPubStatus,
        includeUnpublished: requestedIncludeUnpublished,
        limit: readBoundedLimit(req),
        cursor: readStringQuery(req, "cursor") ?? null
      };
      const result = await repository.queryPublicQuestions(filter, reviewerAllowed);
      res.status(200).json({
        ok: true,
        requestId: req.requestId,
        ...result,
        items: result.items.map(toPublicQuestion)
      });
    } catch (err) {
      next(err);
    }
  });
  router.get("/public/:questionId", authMiddleware, async (req, res, next) => {
    try {
      const questionId = req.params.questionId;
      if (!VALID_ID_RE2.test(questionId)) {
        next(new ApiError(400, "INVALID_QUESTION_ID", "Malformed questionId parameter."));
        return;
      }
      const reviewerAllowed = isVerifiedReviewer(req);
      const found = await repository.getPublicQuestionById(questionId, reviewerAllowed);
      if (!found.item) {
        next(new ApiError(404, "QUESTION_NOT_FOUND", "Public question record was not found."));
        return;
      }
      res.status(200).json({
        ok: true,
        requestId: req.requestId,
        source: found.source,
        question: toPublicQuestion(found.item)
      });
    } catch (err) {
      next(err);
    }
  });
  router.post("/evaluate", authMiddleware, async (req, res, next) => {
    try {
      const body = req.body ?? {};
      const questionId = typeof body.questionId === "string" ? body.questionId.trim() : "";
      const rawInput = typeof body.rawInput === "string" ? body.rawInput : "";
      const isSkipped = Boolean(body.isSkipped);
      if (!VALID_ID_RE2.test(questionId)) {
        next(new ApiError(400, "INVALID_QUESTION_ID", "Malformed questionId in evaluation request."));
        return;
      }
      if (rawInput.length > 160) {
        next(new ApiError(400, "INVALID_INPUT", "Answer input exceeds maximum allowed length."));
        return;
      }
      const reviewerAllowed = isVerifiedReviewer(req);
      const evaluation = await repository.evaluateQuestionSubmission({
        questionId,
        rawInput,
        isSkipped,
        allowUnpublished: reviewerAllowed
      });
      if (!evaluation) {
        next(new ApiError(404, "QUESTION_NOT_FOUND", "Eligible question record was not found."));
        return;
      }
      res.status(200).json({
        ok: true,
        requestId: req.requestId,
        evaluatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        ...evaluation
      });
    } catch (err) {
      next(err);
    }
  });
  router.get("/worked-examples", authMiddleware, async (req, res, next) => {
    try {
      const reviewerAllowed = isVerifiedReviewer(req);
      const requestedIncludeUnpublished = readBooleanQuery(req, "includeUnpublished") ?? false;
      if (!reviewerAllowed && requestedIncludeUnpublished) {
        next(
          new ApiError(
            403,
            "FORBIDDEN",
            "Unpublished worked examples are restricted to verified reviewers."
          )
        );
        return;
      }
      const result = await repository.queryWorkedExamples(
        {
          cohort: readEnumQuery(req, "cohort", VALID_COHORTS),
          objectiveId: readStringQuery(req, "objectiveId"),
          includeUnpublished: requestedIncludeUnpublished,
          limit: readBoundedLimit(req),
          cursor: readStringQuery(req, "cursor") ?? null
        },
        reviewerAllowed
      );
      res.status(200).json({
        ok: true,
        requestId: req.requestId,
        ...result
      });
    } catch (err) {
      next(err);
    }
  });
  router.get(
    "/confidential/:questionId",
    authMiddleware,
    requireVerifiedEmail,
    requireReviewer,
    async (req, res, next) => {
      try {
        const questionId = req.params.questionId;
        if (!VALID_ID_RE2.test(questionId)) {
          next(new ApiError(400, "INVALID_QUESTION_ID", "Malformed questionId parameter."));
          return;
        }
        const detail = await repository.getConfidentialQuestionDetail(questionId);
        if (detail.source === "unavailable") {
          next(
            new ApiError(
              503,
              "FIREBASE_ADMIN_NOT_CONFIGURED",
              "Confidential question bank requires configured Firebase Admin Firestore."
            )
          );
          return;
        }
        if (!detail.confidentialRecord) {
          next(
            new ApiError(404, "QUESTION_NOT_FOUND", "Confidential question record was not found.")
          );
          return;
        }
        res.status(200).json({
          ok: true,
          requestId: req.requestId,
          ...detail
        });
      } catch (err) {
        next(err);
      }
    }
  );
  router.get(
    "/validation",
    authMiddleware,
    requireVerifiedEmail,
    requireReviewer,
    async (req, res, next) => {
      try {
        const result = await repository.queryValidationRecords({
          onlyInvalid: readBooleanQuery(req, "onlyInvalid"),
          onlyWarnings: readBooleanQuery(req, "onlyWarnings"),
          limit: readBoundedLimit(req),
          cursor: readStringQuery(req, "cursor") ?? null
        });
        if (!result) {
          next(
            new ApiError(
              503,
              "FIREBASE_ADMIN_NOT_CONFIGURED",
              "Question bank validation store requires configured Firebase Admin Firestore."
            )
          );
          return;
        }
        res.status(200).json({
          ok: true,
          requestId: req.requestId,
          ...result
        });
      } catch (err) {
        next(err);
      }
    }
  );
  router.get(
    "/migrations/latest",
    authMiddleware,
    requireVerifiedEmail,
    requireReviewer,
    async (req, res, next) => {
      try {
        const reports = await repository.listLatestMigrationReports(readBoundedLimit(req));
        if (!reports) {
          next(
            new ApiError(
              503,
              "FIREBASE_ADMIN_NOT_CONFIGURED",
              "Migration reports require configured Firebase Admin Firestore."
            )
          );
          return;
        }
        res.status(200).json({
          ok: true,
          requestId: req.requestId,
          reports
        });
      } catch (err) {
        next(err);
      }
    }
  );
  router.post(
    "/migration/dry-run",
    authMiddleware,
    requireVerifiedEmail,
    requireReviewer,
    async (req, res, next) => {
      try {
        const { report } = await runQuestionBankMigration({
          dryRun: true,
          env,
          store: options.store
        });
        res.status(200).json({
          ok: true,
          requestId: req.requestId,
          report
        });
      } catch (err) {
        next(err);
      }
    }
  );
  router.post(
    "/migration/execute",
    authMiddleware,
    requireVerifiedEmail,
    requireAdmin,
    async (req, res, next) => {
      try {
        const { report } = await runQuestionBankMigration({
          dryRun: false,
          env,
          store: options.store
        });
        res.status(200).json({
          ok: true,
          requestId: req.requestId,
          report
        });
      } catch (err) {
        if (err instanceof FirebaseAdminNotConfiguredError) {
          next(new ApiError(503, "FIREBASE_ADMIN_NOT_CONFIGURED", err.message));
          return;
        }
        next(err);
      }
    }
  );
  router.get(
    "/audit/summary",
    authMiddleware,
    requireVerifiedEmail,
    requireReviewer,
    (_req, res) => {
      const { report } = prepareQuestionBankMigrationData({
        targetFirebaseProjectId: env.firebaseProjectId,
        targetFirestoreDatabaseId: env.firebaseDatabaseId
      });
      res.status(200).json({
        ok: true,
        auditPhase: "1.1",
        counts: report.counts,
        byQuarantineStatus: report.byQuarantineStatus,
        hintAuditSummary: report.hintAuditSummary,
        hintLeakDecisions: HINT_LEAK_AUDIT_DECISIONS,
        placeholderHintReviews: PLACEHOLDER_HINT_AUDIT_ENTRIES,
        nearDuplicateDecisions: NEAR_DUPLICATE_AUDIT_DECISIONS,
        flaggedLegacyRecords: report.flaggedLegacyRecords,
        duplicateSourceItemIds: report.duplicateSourceItemIds
      });
    }
  );
  return router;
}

// server/routes/api.ts
function createApiRouter(options = {}) {
  const router = express2.Router();
  const env = options.env ?? loadServerEnv();
  const authMiddleware = options.authMiddleware ?? requireAuth;
  const getAdminStatus = options.getAdminStatus ?? (() => getFirebaseAdminStatus(env));
  const getAiStatus = options.getAiStatus ?? (() => getGeminiFoundationStatus(env));
  router.get("/health", (_req, res) => {
    const firebaseAdmin = getAdminStatus();
    const gemini = getAiStatus();
    res.status(200).json({
      status: "ok",
      service: "making-working-apps-api",
      phase: "0A",
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      environment: env.isProduction ? "production" : "development",
      capabilities: {
        firebaseAdmin: {
          configured: firebaseAdmin.configured,
          mode: firebaseAdmin.mode
        },
        geminiServer: {
          configured: gemini.configured,
          mode: gemini.mode,
          sdkVersion: gemini.sdkVersion
        }
      }
    });
  });
  router.get("/auth/whoami", authMiddleware, (req, res) => {
    const auth = req.serverAuth;
    res.status(200).json({
      ok: true,
      requestId: req.requestId,
      user: {
        uid: auth.uid,
        role: auth.role,
        emailVerified: auth.emailVerified
      }
    });
  });
  router.get("/reviewer/ping", authMiddleware, requireVerifiedEmail, requireReviewer, (req, res) => {
    const auth = req.serverAuth;
    res.status(200).json({
      ok: true,
      scope: "reviewer",
      role: auth.role,
      requestId: req.requestId,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  router.get("/admin/ping", authMiddleware, requireVerifiedEmail, requireAdmin, (req, res) => {
    const auth = req.serverAuth;
    res.status(200).json({
      ok: true,
      scope: "admin",
      role: auth.role,
      requestId: req.requestId,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  router.get("/ai/status", authMiddleware, requireVerifiedEmail, requireAdmin, (req, res) => {
    res.status(200).json({
      ok: true,
      requestId: req.requestId,
      ai: getAiStatus()
    });
  });
  router.use(
    "/question-bank",
    createQuestionBankRouter({
      env,
      authMiddleware,
      store: options.questionBankStore
    })
  );
  return router;
}

// server/app.ts
function createServerApp(options = {}) {
  const env = options.env ?? loadServerEnv();
  const allowedOrigins = getAllowedOrigins(env);
  const app = express3();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
  });
  app.use("/api", (req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      if (allowedOrigins.has(origin)) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Vary", "Origin");
        res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
        res.setHeader("Access-Control-Allow-Headers", "Authorization,Content-Type,X-Request-Id");
        res.setHeader("Access-Control-Max-Age", "600");
      } else if (req.method === "OPTIONS") {
        res.status(403).json({
          error: {
            code: "CORS_ORIGIN_DENIED",
            message: "Origin is not permitted."
          }
        });
        return;
      }
    }
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });
  app.use(attachRequestId);
  app.use(requestLogger);
  app.use("/api", express3.json({ limit: "64kb" }));
  app.use("/api", createApiRouter({ env, ...options.apiOptions }));
  app.use("/api", notFoundApiHandler);
  app.use(centralErrorHandler);
  return app;
}

// server.ts
async function startServer() {
  const env = loadServerEnv();
  const app = createServerApp({ env });
  if (!env.isProduction) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== "true"
      },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path2.resolve(process.cwd(), "dist");
    const indexPath = path2.join(distDir, "index.html");
    if (fs3.existsSync(distDir)) {
      app.use(express4.static(distDir, { index: false }));
    }
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api")) {
        next();
        return;
      }
      if (!fs3.existsSync(indexPath)) {
        res.status(503).send("Application build not found. Run npm run build first.");
        return;
      }
      res.sendFile(indexPath);
    });
  }
  app.use(centralErrorHandler);
  const server = app.listen(env.port, env.host, () => {
    const firebaseAdmin = getFirebaseAdminStatus(env);
    const gemini = getGeminiFoundationStatus(env);
    logEvent("info", "Server started", {
      host: env.host,
      port: env.port,
      nodeEnv: env.nodeEnv,
      firebaseAdminMode: firebaseAdmin.mode,
      geminiMode: gemini.mode,
      geminiModel: gemini.defaultModel
    });
  });
  const shutdown = (signal) => {
    logEvent("info", "Graceful shutdown initiated", { signal });
    server.close(() => {
      logEvent("info", "Server closed cleanly");
      process.exit(0);
    });
    setTimeout(() => {
      logEvent("error", "Forced shutdown after timeout");
      process.exit(1);
    }, 1e4).unref();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}
startServer().catch((err) => {
  logEvent("error", "Fatal server bootstrap failure", { error: err });
  process.exit(1);
});
