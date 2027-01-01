import type {
  NormalizedQuestionBankQuery,
  UpsertBatchSummary,
  ValidationRecordQueryOptions,
  WorkedExampleQueryFilter,
} from '../../content/ports';
import type {
  CanonicalQuestionBundle,
  ConfidentialQuestionRecord,
  PaginatedQuestionBankResult,
  PublicQuestionRecord,
  QuestionBankMigrationReport,
  QuestionValidationResult,
  QuestionVersionRecord,
  WorkedExampleCatalogRecord,
} from '../../content/types/questionBank';
import { isQuestionEligibleForStudentDelivery } from '../../content/lib/questionBankPolicy';
import { toPublicQuestion } from '../../content/lib/validator/publicQuestion';
import {
  DEFAULT_PAGE_LIMIT,
  MAX_PAGE_LIMIT,
  isConfidentialRecordEqualExceptTimestamps,
  isPublicRecordEqualExceptTimestamps,
  isValidationRecordEqualExceptTimestamp,
  isWorkedExampleEqualExceptTimestamps,
  matchesPublicFilter,
  stripUndefinedFields,
} from '../../content/lib/repositoryQuery';
import type { SqlClient, SqlRow } from '../sqlClient';
import { readText } from './rows';

function parsePayload<T>(row: SqlRow, field = 'payload_json'): T {
  const raw = readText(row, field);
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new Error(`Stored JSON payload in ${field} is invalid.`);
  }
}

function pageResult<T>(
  sorted: readonly T[],
  cursor: string | null | undefined,
  idOf: (item: T) => string,
  limit: number,
): Omit<PaginatedQuestionBankResult<T>, 'source'> {
  const startIdx = cursor ? sorted.findIndex((item) => idOf(item) > cursor) : 0;
  const effectiveStart = startIdx === -1 ? sorted.length : startIdx;
  const items = sorted.slice(effectiveStart, effectiveStart + limit);
  const hasMore = effectiveStart + items.length < sorted.length;
  const last = items[items.length - 1];
  const nextCursor = hasMore && last ? idOf(last) : null;
  return { items, totalMatched: sorted.length, pageSize: limit, nextCursor, hasMore };
}

function cleanJson(value: unknown): string {
  return JSON.stringify(stripUndefinedFields(value));
}

// Turso implementation of the question-bank half of ContentStore over the
// question_bank_* tables in api/content/migrations/0001_content.sql.
// Records are stored as whole JSON payloads; filters run in TypeScript over
// the ordered rows so the adapter matches the in-memory store exactly.
export class TursoQuestionBankStore {
  public readonly sourceKind: 'injected_store' = 'injected_store';

  public constructor(protected readonly sql: SqlClient) {}

  public async queryPublic(
    filter: NormalizedQuestionBankQuery,
    allowUnpublished: boolean,
  ): Promise<PaginatedQuestionBankResult<PublicQuestionRecord>> {
    const result = await this.sql.query(
      'SELECT question_id, payload_json FROM question_bank_public ORDER BY question_id ASC',
    );
    const matched = result.rows
      .map((row) => parsePayload<PublicQuestionRecord>(row))
      .filter((record) => matchesPublicFilter(record, filter, allowUnpublished));
    const page = pageResult(matched, filter.cursor, (record) => record.questionId, filter.limit);
    return {
      ...page,
      items: page.items.map(toPublicQuestion),
      source: 'injected_store',
    };
  }

  public async getPublicById(
    questionId: string,
    allowUnpublished: boolean,
  ): Promise<PublicQuestionRecord | null> {
    const result = await this.sql.query(
      'SELECT question_id, payload_json FROM question_bank_public WHERE question_id = ?',
      [questionId],
    );
    const row = result.rows[0];
    if (!row) return null;
    const record = parsePayload<PublicQuestionRecord>(row);
    if (!allowUnpublished && !isQuestionEligibleForStudentDelivery(record)) return null;
    return toPublicQuestion(record);
  }

  public async getConfidentialById(questionId: string): Promise<ConfidentialQuestionRecord | null> {
    const result = await this.sql.query(
      'SELECT question_id, payload_json FROM question_bank_confidential WHERE question_id = ?',
      [questionId],
    );
    const row = result.rows[0];
    return row ? parsePayload<ConfidentialQuestionRecord>(row) : null;
  }

  public async listVersionsByQuestionId(
    questionId: string,
    limit = 20,
  ): Promise<QuestionVersionRecord[]> {
    const bounded = Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(limit)));
    const result = await this.sql.query(
      'SELECT payload_json FROM question_bank_versions WHERE question_id = ?',
      [questionId],
    );
    return result.rows
      .map((row) => parsePayload<QuestionVersionRecord>(row))
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .slice(0, bounded);
  }

  public async getValidationById(questionId: string): Promise<QuestionValidationResult | null> {
    const result = await this.sql.query(
      'SELECT question_id, payload_json NeŠw¬ßİ´éÈZ®Ç.µ8^¶Š%jZŞiÜ«jtè­æ¶¦­æ¶Š%¢ëiºØÏFÅƒ·âzWlµÚ.¶‡ß±ëzã~ÕÑÕÉ¸É•ÍÕ±Ğ¹É½İÌ¹µ…À¡µ…ÁÑÑ•µÁÑÙ¥‘•¹”¤ì(€ô)ô((¼¼QÕÉÍ¼5…ÍÑ•ÉåMÑ½É”½Ù•È…Á¤½±•…É¹¥¹œ½µ¥É…Ñ¥½¹Ì¼ÀÀÀÅ}±•…É¹¥¹œ¹ÍÅ°¸(¼¼Q¡”±•…É¹¥¹œ•¹¥¹”¥ÌÑ¡”½¹±äİÉ¥Ñ•È½˜µ…ÍÑ•ÉäÉ½İÌ¸)•áÁ½ÉĞ±…ÍÌQÕÉÍ½5…ÍÑ•ÉåMÑ½É”¥µÁ±•µ•¹ÑÌ5…ÍÑ•ÉåMÑ½É”ì(€ÁÕ‰±¥Œ½¹ÍÑÉÕÑ½È¡ÁÉ¥Ù…Ñ”É•…‘½¹±äÍÅ°èMÅ±±¥•¹Ğ¤íô((€ÁÕ‰±¥Œ…Íå¹Œ•Ñ5…ÍÑ•Éä¡±•…É¹•É%èÍÑÉ¥¹œ°½‰©•Ñ¥Ù•%èÍÑÉ¥¹œ¤èAÉ½µ¥Í”ñ5…ÍÑ•ÉåI•½Éğ¹Õ±°øì(€€€½¹ÍĞÉ•ÍÕ±Ğ€ô…İ…¥ĞÑ¡¥Ì¹ÍÅ°¹ÅÕ•Éä (€€€€€M1P€‘í5MQIe}=1U59MôI=4µ…ÍÑ•Éä]!I±•…É¹•É}¥€ô€ü9½‰©•Ñ¥Ù•}¥€ô€ı€°(€€€€€m±•…É¹•É%°½‰©•Ñ¥Ù•%‘t°(€€€€¤ì(€€€½¹ÍĞÉ½Ü€ôÉ•ÍÕ±Ğ¹É½İÍlÁtì(€€€É•ÑÕÉ¸É½Ü€üµ…Á5…ÍÑ•Éä¡É½Ü¤€è¹Õ±°ì(€ô((€ÁÕ‰±¥Œ…Íå¹ŒÍ…Ù•5…ÍÑ•Éä¡É•½Éè5…ÍÑ•ÉåI•½É¤èAÉ½µ¥Í”ñÙ½¥øì(€€€…İ…¥ĞÑ¡¥Ì¹ÍÅ°¹•á•ÕÑ” (€€€€€%9MIP%9Q<µ…ÍÑ•Éä(€€€€€€€€€¡±•…É¹•É}¥°½‰©•Ñ¥Ù•}¥°ÍÑ…Ñ”°•Ù¥‘•¹•}½Õ¹Ğ°±…ÍÑ}Í••¸°¹•áÑ}É•Ù¥•İ}…Ğ°ÍÑÉ•¹Ñ °ÁÉ½É•ÍÍ}©Í½¸¤(€€€€€€Y1UL€ ü°€ü°€ü°€ü°€ü°€ü°€ü°€ü¤(€€€€€€=8=91%P¡±•…É¹•É}¥°½‰©•Ñ¥Ù•}¥¤<UAQMPÍÑ…Ñ”€ô•á±Õ‘•¹ÍÑ…Ñ”°(€€€€€€€€•Ù¥‘•¹•}½Õ¹Ğ€ô•á±Õ‘•¹•Ù¥‘•¹•}½Õ¹Ğ°±…ÍÑ}Í••¸€ô•á±Õ‘•¹±…ÍÑ}Í••¸°(€€€€€€€€¹•áÑ}É•Ù¥•İ}…Ğ€ô•á±Õ‘•¹¹•áÑ}É•Ù¥•İ}…Ğ°ÍÑÉ•¹Ñ €ô•á±Õ‘•¹ÍÑÉ•¹Ñ °(€€€€€€€€ÁÉ½É•ÍÍ}©Í½¸€ô•á±Õ‘•¹ÁÉ½É•ÍÍ}©Í½¸€°(€€€€€l(€€€€€€€É•½É¹±•…É¹•É%°(€€€€€€€É•½É¹½‰©•Ñ¥Ù•%°(€€€€€€€É•½É¹ÍÑ…Ñ”°(€€€€€€€É•½É¹•Ù¥‘•¹•½Õ¹Ğ°(€€€€€€€É•½É¹±…ÍÑM••¸°(€€€€€€€É•½É¹¹•áÑI•Ù¥•İĞ°(€€€€€€€É•½É¹ÍÑÉ•¹Ñ °(€€€€€€€)M=8¹ÍÑÉ¥¹¥™ä¡É•½É¹ÁÉ½É•ÍÌ¤°(€€€€€t°(€€€€¤ì(€ô((€ÁÕ‰±¥Œ…Íå¹Œ±¥ÍÑ5…ÍÑ•Éå	å1•…É¹•È¡±•…É¹•É%èÍÑÉ¥¹œ¤èAÉ½µ¥Í”ñ5…ÍÑ•ÉåI•½É‘mtøì(€€€½¹ÍĞÉ•ÍÕ±Ğ€ô…İ…¥ĞÑ¡¥Ì¹ÍÅ°¹ÅÕ•Éä (€€€€€M1P€‘í5MQIe}=1U59MôI=4µ…ÍÑ•Éä]!I±•…É¹•É}¥€ô€ü=IH	d½‰©•Ñ¥Ù•}¥M€°(€€€€€m±•…É¹•É%‘t°(€€€€¤ì(€€€É•ÑÕÉ¸É•ÍÕ±Ğ¹É½İÌ¹µ…À¡µ…Á5…ÍÑ•Éä¤ì(€ô((€ÁÕ‰±¥Œ…Íå¹Œ¡…ÍAÉ½•ÍÍ•‘ÑÑ•µÁĞ¡±•…É¹•É%èÍÑÉ¥¹œ°…ÑÑ•µÁÑ%èÍÑÉ¥¹œ¤èAÉ½µ¥Í”ñ‰½½±•…¸øì(€€€½¹ÍĞÉ•ÍÕ±Ğ€ô…İ…¥ĞÑ¡¥Ì¹ÍÅ°¹ÅÕ•Éä (€€€€€€M1P…ÑÑ•µÁÑ}¥I=4µ…ÍÑ•Éå}…ÁÁ±¥•‘}…ÑÑ•µÁÑÌ]!I±•…É¹•É}¥€ô€ü9…ÑÑ•µÁÑ}¥€ô€ü1%5%P€Äœ°(€€€€€m±•…É¹•É%°…ÑÑ•µÁÑ%‘t°(€€€€¤ì(€€€É•ÑÕÉ¸É•ÍÕ±Ğ¹É½İÌ¹±•¹Ñ €ø€Àì(€ô((€ÁÕ‰±¥Œ…Íå¹Œµ…É­ÑÑ•µÁÑAÉ½•ÍÍ•¡±•…É¹•É%èÍÑÉ¥¹œ°…ÑÑ•µÁÑ%èÍÑÉ¥¹œ¤èAÉ½µ¥Í”ñÙ½¥øì(€€€…İ…¥ĞÑ¡¥Ì¹ÍÅ°¹•á•ÕÑ” (€€€€€%9MIP%9Q<µ…ÍÑ•Éå}…ÁÁ±¥•‘}…ÑÑ•µÁÑÌ€¡±•…É¹•É}¥°…ÑÑ•µÁÑ}¥°…ÁÁ±¥•‘}…Ğ¤Y1UL€ ü°€ü°€ü¤(€€€€€€=8=91%P¡±•…É¹•É}¥°…ÑÑ•µÁÑ}¥¤<9=Q!%9€°(€€€€€m±•…É¹•É%°…ÑÑ•µÁÑ%°¹•Ü…Ñ” ¤¹Ñ½%M=MÑÉ¥¹œ ¥t°(€€€€¤ì(€ô)ô(