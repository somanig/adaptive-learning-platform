import { GoogleGenAI } from '@google/genai';
import { loadServerEnv, validateGeminiModel, type ServerEnvConfig } from './env';
import { logEvent } from './logger';

export interface ServerAIRequest {
  correlationId: string;
  systemInstruction: string;
  input: string;
  jsonSchema?: Record<string, unknown>;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
  timeoutMs?: number;
  signal?: AbortSignal;
}

export interface ServerAIResponse {
  status: 'OK' | 'TIMEOUT' | 'RATE_LIMITED' | 'PROVIDER_ERROR' | 'CANCELLED';
  providerId: 'gemini_server' | 'mock_server';
  model: string;
  outputText?: string;
  parsedJson?: unknown;
  latencyMs: number;
  errorCode?: string;
}

export interface ServerAIProviderPort {
  readonly providerId: 'gemini_server' | 'mock_server';
  readonly model: string;
  generate(req: ServerAIRequest): Promise<ServerAIResponse>;
}

export interface GeminiFoundationStatus {
  configured: boolean;
  mode: 'live_ready' | 'mock_forced' | 'key_missing';
  defaultModel: string;
  sdkVersion: string;
  keyPresent: boolean;
  paidModelRequired: boolean;
  note: string;
}

const PAID_MODELS = new Set([
  'gemini-4-carbon',
  'gemini-4-neon',
  'gemini-4-argon',
  'gemini-3-pro-image',
  'gemini-nano-banana-3',
  'gemini-3.1-flash-lite-image',
  'gemini-omni-1.2-flash',
  'genie-4',
  'lyria-4',
  'lyria-3.5',
  'lyria-3-clip-preview',
]);

export const INSTALLED_GENAI_SDK_VERSION = '2.32.0';

let sharedClient: GoogleGenAI | null = null;
let sharedClientKeyHash: string | null = null;

function createSharedGeminiClient(apiKey: string): GoogleGenAI {
  // Re-initialize only if process env changed (never log the key).
  const keyTag = `${apiKey.length}`;
  if (sharedClient && sharedClientKeyHash === keyTag) {
    return sharedClient;
  }
  sharedClient = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  sharedClientKeyHash = keyTag;
  return sharedClient;
}

/**
 * Deterministic zero-cost mock adapter for local development and automated tests.
 * Never makes external network calls or consumes API quota.
 */
export class ServerMockAIProviderAdapter implements ServerAIProviderPort {
  readonly providerId = 'mock_server' as const;
  readonly model = 'deterministic-mock-server-v1';

  async generate(req: ServerAIRequest): Promise<ServerAIResponse> {
    if (req.signal?.aborted) {
      return {
        status: 'CANCELLED',
        providerId: this.providerId,
        model: this.model,
        latencyMs: 0,
        errorCode: 'ABORTED',
      };
    }

    const payload = req.jsonSchema
      ? {
          mock: true,
          correlationId: req.correlationId,
          note: 'Deterministic mock server response — no external AI call made.',
        }
      : undefined;

    const outputText = payload
      ? JSON.stringify(payload)
      : `Mock response (${req.correlationId}): deterministic zero-cost output.`;

    return {
      status: 'OK',
      providerId: this.providerId,
      model: this.model,
      outputText,
      parsedJson: payload,
      latencyMs: 1,
    };
  }
}

/**
 * Server-side Gemini adapter using @google/genai 2.32.x Interactions API.
 * Strictly reads GEMINI_API_KEY from server env and passes store: false by default.
 */
export class GeminiServerAdapter implements ServerAIProviderPort {
  readonly providerId = 'gemini_server' as const;
  readonly model: string;
  private readonly client: GoogleGenAI;

  constructor(apiKey: string, modelRaw?: string) {
    if (!apiKey.trim()) {
      throw new Error('GEMINI_API_KEY is required on the server to initialise GeminiServerAdapter.');
    }
    this.model = validateGeminiModel(modelRaw);
    this.client = createSharedGeminiClient(apiKey.trim());
  }

  async generate(req: ServerAIRequest): Promise<ServerAIResponse> {
    const started = Date.now();
    if (req.signal?.aborted) {
      return {
        status: 'CANCELLED',
        providerId: this.providerId,
        model: this.model,
        latencyMs: 0,
        errorCode: 'ABORTED',
      };
    }

    const controller = new AbortController();
    const timeoutMs = req.timeoutMs ?? 15000;
    const timer = setTimeout(() => controller.abort(new Error('TIMEOUT')), timeoutMs);

    const onExternalAbort = () => controller.abort(req.signal?.reason);
    req.signal?.addEventListener('abort', onExternalAbort, { once: true });

    try {
      const response = await this.client.interactions.create({
        model: this.model,
        input: req.input,
        system_instruction: req.systemInstruction,
        store: false,
        ...(req.thinkingLevel ? { generation_config: { thinking_level: req.thinkingLevel } } : {}),
        ...(req.jsonSchema
          ? {
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: req.jsonSchema,
              },
            }
          : {}),
      });

      const outputText = response.output_text?.trim() ?? '';
      let parsedJson: unknown;
      if (req.jsonSchema && outputText) {
        parsedJson = JSON.parse(outputText);
      }

      return {
        status: 'OK',
        providerId: this.providerId,
        model: this.model,
        outputText,
        parsedJson,
        latencyMs: Date.now() - started,
      };
    } catch (err) {
      const latencyMs = Date.now() - started;
      const msg = err instanceof Error ? err.message : String(err);

      if (controller.signal.aborted) {
        const isTimeout = msg.includes('TIMEOUT');
        return {
          status: isTimeout ? 'TIMEOUT' : 'CANCELLED',
          providerId: this.providerId,
          model: this.model,
          latencyMs,
          errorCode: isTimeout ? 'TIMEOUT' : 'ABORTED',
        };
      }

      const isRateLimited = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED');
      logEvent('error', 'Server Gemini call failed', {
        correlationId: req.correlationId,
        model: this.model,
        latencyMs,
        errorCode: isRateLimited ? 'RATE_LIMITED' : 'PROVIDER_ERROR',
      });

      return {
        status: isRateLimited ? 'RATE_LIMITED' : 'PROVIDER_ERROR',
        providerId: this.providerId,
        model: this.model,
        latencyMs,
        errorCode: isRateLimited ? 'RATE_LIMITED' : 'PROVIDER_ERROR',
      };
    } finally {
      clearTimeout(timer);
      req.signal?.removeEventListener('abort', onExternalAbort);
    }
  }
}

export function createServerAIProvider(
  env: ServerEnvConfig = loadServerEnv(),
  options?: { forceMock?: boolean },
): ServerAIProviderPort {
  if (options?.forceMock || env.geminiUseMock || !env.geminiApiKey) {
    return new ServerMockAIProviderAdapter();
  }
  return new GeminiServerAdapter(env.geminiApiKey, env.geminiModel);
}

export function getGeminiFoundationStatus(
  env: ServerEnvConfig = loadServerEnv(),
): GeminiFoundationStatus {
  const keyPresent = Boolean(env.geminiApiKey);
  const mode: GeminiFoundationStatus['mode'] = env.geminiUseMock
    ? 'mock_forced'
    : keyPresent
      ? 'live_ready'
      : 'key_missing';

  return {
    configured: keyPresent,
    mode,
    defaultModel: env.geminiModel,
    sdkVersion: INSTALLED_GENAI_SDK_VERSION,
    keyPresent,
    paidModelRequired: PAID_MODELS.has(env.geminiModel),
    note:
      mode === 'mock_forced'
        ? 'GEMINI_USE_MOCK=true — deterministic mock adapter active.'
        : mode === 'live_ready'
          ? 'Server-side GEMINI_API_KEY detected; no live call executed during Phase 0A bootstrap.'
          : 'GEMINI_API_KEY is not configured in server secrets; mock fallback available for dev/tests.',
  };
}
