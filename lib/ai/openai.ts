import { assertRequestBound } from "./bounds";
import { estimateCostUsd } from "./pricing";
import {
  buildAnalyzeAnswerPrompt,
  buildSummarizeSessionPrompt,
  type Prompt,
} from "./prompts";
import {
  ANSWER_FEEDBACK_JSON_SCHEMA,
  SESSION_SUMMARY_JSON_SCHEMA,
  parseAnswerFeedback,
  parseSessionSummary,
} from "./schema";
import {
  AiProviderError,
  type AiProvider,
  type AiResult,
  type AnalyzeAnswerInput,
  type AnswerFeedback,
  type SessionSummary,
  type SummarizeSessionInput,
} from "./types";

/**
 * OpenAI implementation of the vendor-neutral AiProvider contract
 * (B07; CEO decision 2026-12-17: OpenAI first, swap-able).
 * Plain fetch, no SDK dependency. The API key is used only in the
 * Authorization header and is never logged; answer content is
 * never logged either.
 */

const OPENAI_CHAT_URL = "https://api.openai.com/v1/chat/completions";
const TIMEOUT_MS = 90_000;

type FetchFn = typeof fetch;

export class OpenAiProvider implements AiProvider {
  readonly name = "openai";

  constructor(
    readonly model: string,
    private readonly apiKey: string,
    private readonly fetchFn: FetchFn = fetch,
  ) {}

  async analyzeAnswer(
    input: AnalyzeAnswerInput,
  ): Promise<AiResult<AnswerFeedback>> {
    const raw = await this.call(
      buildAnalyzeAnswerPrompt(input),
      "answer_feedback",
      ANSWER_FEEDBACK_JSON_SCHEMA,
      input.maxOutputTokens,
    );
    return { data: parseAnswerFeedback(raw.json), usage: raw.usage };
  }

  async summarizeSession(
    input: SummarizeSessionInput,
  ): Promise<AiResult<SessionSummary>> {
    const raw = await this.call(
      buildSummarizeSessionPrompt(input),
      "session_summary",
      SESSION_SUMMARY_JSON_SCHEMA,
      input.maxOutputTokens,
    );
    return { data: parseSessionSummary(raw.json), usage: raw.usage };
  }

  private async call(
    prompt: Prompt,
    schemaName: string,
    schema: unknown,
    maxOutputTokens: number,
  ): Promise<{
    json: unknown;
    usage: AiResult<unknown>["usage"];
  }> {
    const body = JSON.stringify({model:this.model,messages:[{role:"system",content:prompt.system},{role:"user",content:prompt.user}],max_completion_tokens:maxOutputTokens,response_format:{type:"json_schema",json_schema:{name:schemaName,strict:true,schema}}});
    assertRequestBound(body);
    let response: Response;
    try {
      response = await this.fetchFn(OPENAI_CHAT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new AiProviderError(
        "ai_network_error",
        "Could not reach the AI provider. Please retry.",
        true,
      );
    }

    if (!response.ok) {
      // Status only: response bodies may echo request content.
      const retryable = response.status === 429 || response.status >= 500;
      throw new AiProviderError(
        `ai_http_${response.status}`,
        retryable
          ? "The AI provider is busy. Please retry in a moment."
          : "The AI provider rejected the request.",
        retryable,
      );
    }

    let payload: Record<string, unknown>;
    try {
      payload = (await response.json()) as Record<string, unknown>;
    } catch {
      throw new AiProviderError(
        "ai_bad_response",
        "The AI provider returned an unreadable response.",
        true,
      );
    }

    const choices = payload.choices as
      | { message?: { content?: string } }[]
      | undefined;
    const content = choices?.[0]?.message?.content;
    if (!content) {
      throw new AiProviderError(
        "ai_empty_response",
        "The AI provider returned no feedback.",
        true,
      );
    }
    let json: unknown;
    try {
      json = JSON.parse(content);
    } catch {
      throw new AiProviderError(
        "ai_bad_json",
        "The AI provider returned invalid JSON.",
        true,
      );
    }

    const usage = payload.usage as
      | { prompt_tokens?: number; completion_tokens?: number }
      | undefined;
    const inputTokens = usage?.prompt_tokens ?? 0;
    const outputTokens = usage?.completion_tokens ?? 0;
    return {
      json,
      usage: {
        inputTokens,
        outputTokens,
        ...(typeof payload.id === "string" && payload.id.length > 0 && payload.id.length <= 200 && payload.model === this.model && Number.isSafeInteger(usage?.prompt_tokens) && Number.isSafeInteger(usage?.completion_tokens) && inputTokens >= 0 && outputTokens >= 0 ? { receipt: { requestId: payload.id, model: this.model, inputTokens, outputTokens } } : {}),
        estimatedCostUsd: estimateCostUsd(
          this.model,
          inputTokens,
          outputTokens,
        ),
      },
    };
  }
}
