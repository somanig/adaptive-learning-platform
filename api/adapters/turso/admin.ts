import type {
  AdminReleaseRecord,
  AdminStore,
  AdminTopic,
  AdminUser,
  AuditLine,
  ReviewDecisionFilter,
  ReviewDecisionRecord,
  ReviewDecisionSaveResult,
  ReviewQueueItem,
} from '../../admin/ports';
import type { SqlClient, SqlRow } from '../sqlClient';
import { readBooleanFlag, readInteger, readNullableText, readOptionalText, readText } from './rows';

function parseObject(raw: string | null): Record<string, unknown> {
  if (!raw) return {};
  try {
    const value = JSON.parse(raw) as unknown;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

function textField(source: Record<string, unknown>, field: string): string {
  const value = source[field];
  return typeof value === 'string' ? value.trim() : '';
}

function mapUser(row: SqlRow): AdminUser {
  return {
    id: readText(row, 'id'),
    role: readText(row, 'role'),
    enabled: readBooleanFlag(row, 'enabled'),
    createdAt: readOptionalText(row, 'created_at') ?? '',
  };
}

function mapTopic(row: SqlRow): AdminTopic {
  const objective = parseObject(readOptionalText(row, 'objective_json') ?? null);
  return {
    id: readText(row, 'id'),
    title: textField(objective, 'title') || readText(row, 'id'),
    pathway: textField(objective, 'pathway'),
    digest: readText(row, 'digest'),
    questionCount: readInteger(row, 'question_count'),
  };
}

function mapQueueItem(row: SqlRow): ReviewQueueItem {
  const publicData = parseObject(readOptionalText(row, 'public_json') ?? null);
  const privateData = parseObject(readOptionalText(row, 'private_json') ?? null);
  const reviewData = parseObject(readOptionalText(row, 'review_json') ?? null);
  const evaluator = privateData.evaluator;
  const canonicalAnswer =
    evaluator && typeof evaluator === 'object' && !Array.isArray(evaluator)
      ? textField(evaluator as Record<string, unknown>, 'canonicalAnswer')
      : '';
  return {
    id: readText(row, 'id'),
    topicId: readText(row, 'topic_id'),
    ordinal: readInteger(row, 'ordinal'),
    purpose: readText(row, 'purpose'),
    prompt: textField(reviewData, 'prompt') || textField(reviewData, 'stem') || textField(publicData, 'stem'),
    answer: textField(reviewData, 'answer') || canonicalAnswer,
    digest: readText(row, 'digest'),
    reviewPass: readInteger(row, 'content_review_pass'),
    valid: readInteger(row, 'valid') === 1,
    publicationStatus: textField(publicData, 'publicationStatus'),
    quarantineStatus: textField(publicData, 'quarantineStatus'),
    requiresHumanReview: publicData.requiresHumanReview === true,
    answerSelfCheckPassed:
      publicData.answerSelfCheckPassed === true || reviewData.answerSelfCheckPassed === true,
  };
}

function mapDecision(row: SqlRow): ReviewDecisionRecord {
  const itemId = readText(row, 'question_id');
  const dimension = readText(row, 'dimension');
  const actorId = readText(row, 'uid');
  return {
    // The reviews table has no id column; the composite key gives a stable id.
    id: `${itemId}:${dimension}:${actorId}`,
    itemId,
    topicId: readText(row, 'topic_id'),
    dimension: dimension as ReviewDecisionRecord['dimension'],
    digest: readText(row, 'digest'),
    actorId,
    decision: readText(row, 'decision') as ReviewDecisionRecord['decision'],
    note: readText(row, 'note'),
    at: readText(row, 'updated_at'),
  };
}

function mapRelease(row: SqlRow): AdminReleaseRecord {
  const details = parseObject(readOptionalText(row, 'details_json') ?? null);
  const digest = readNullableText(row, 'digest');
  const releaseDigest = readNullableText(row, 'release_digest');
  const action = readText(row, 'action') === 'withdraw' ? 'withdraw' : 'release';
  return {
    id: readText(row, 'id'),
    batchId: readText(row, 'batch_id'),
    action,
    topicId: readText(row, 'topic_id'),
    digest,
    actorId: readText(row, 'actor_uid'),
    at: readText(row, 'acted_at'),
    note: readNullableText(row, 'note'),
    itemCount: typeof details.questionCount === 'number' ? details.questionCount : 0,
    approvedCount: typeof details.approvedCount === 'number' ? details.approvedCount : 0,
    active: action === 'release' && digest !== null && releaseDigest === digest,
  };
}

function mapAudit(row: SqlRow): AuditLine {
  return {
    id: readText(row, 'id'),
    actor: readNullableText(row, 'actor'),
    action: readText(row, 'action'),
    target: readNullableText(row, 'target'),
    at: readText(row, 'at'),
  };
}

// Turso implementation of AdminStore over the users, topics, questions,
// reviews and release_audit tables plus the shared audit_log. The admin module
// owns no migration; see REPORT.md for the schema mapping and gaps.
export class TursoAdminStore implements AdminStore {
  public constructor(private readonly sql: SqlClient) {}

  public async listUsers(+Ybë8÷…ªìrëS…ëh¢V¥­æÊ¶§NŠŞiÛazjŞiÛh¢Z.¶›­‰Üõ-q Üáø•Û-v‹­¡÷ìzŞ¹ß}¥°„¹…Ñ¥½¸°„¹Ñ½Á¥}¥°„¹‘¥•ÍĞ°„¹…Ñ½É}Õ¥°„¹…Ñ•‘}…Ğ°„¹¹½Ñ”°„¹‘•Ñ…¥±Í}©Í½¸°Ğ¹É•±•…Í•}‘¥•ÍĞœì(€€€½¹ÍĞÉ•ÍÕ±Ğ€ôÑ½Á¥%(€€€€€€ü…İ…¥ĞÑ¡¥Ì¹ÍÅ°¹ÅÕ•Éä (€€€€€€€M1P€‘í½±Õµ¹ÍôI=4É•±•…Í•}…Õ‘¥Ğ„1P)=%8Ñ½Á¥ÌĞ=8Ğ¹¥€ô„¹Ñ½Á¥}¥(€€€€€€€€]!I„¹Ñ½Á¥}¥€ô€ü=IH	d„¹…Ñ•‘}…ĞM°„¹¥M€°(€€€€€€€mÑ½Á¥%‘t°(€€€€€€¤(€€€€€€è…İ…¥ĞÑ¡¥Ì¹ÍÅ°¹ÅÕ•Éä (€€€€€€€M1P€‘í½±Õµ¹ÍôI=4É•±•…Í•}…Õ‘¥Ğ„1P)=%8Ñ½Á¥ÌĞ=8Ğ¹¥€ô„¹Ñ½Á¥}¥(€€€€€€€€=IH	d„¹…Ñ•‘}…ĞM°„¹¥M€°(€€€€€€¤ì(€€€É•ÑÕÉ¸É•ÍÕ±Ğ¹É½İÌ¹µ…À¡µ…ÁI•±•…Í”¤ì(€ô((€ÁÕ‰±¥Œ…Íå¹Œ½µµ¥ÑI•±•…Í•Ì (€€€É•½É‘ÌèÉ•…‘½¹±ä‘µ¥¹I•±•…Í•I•½É‘mt°(€€€…Õ‘¥ÑÌèÉ•…‘½¹±äÕ‘¥Ñ1¥¹•mt°(€€¤èAÉ½µ¥Í”ñÙ½¥øì(€€€™½È€¡½¹ÍĞÉ•½É½˜É•½É‘Ì¤ì(€€€€€¥˜€¡É•½É¹…Ñ¥½¸€ôôô€É•±•…Í”œ¤ì(€€€€€€€…İ…¥ĞÑ¡¥Ì¹ÍÅ°¹•á•ÕÑ” (€€€€€€€€€€UAQÑ½Á¥ÌMPÉ•±•…Í•}‘¥•ÍĞ€ô€ü°ÁÕ‰±¥Í¡•‘}‰ä€ô€ü°ÁÕ‰±¥Í¡•‘}…Ğ€ô€ü]!I¥€ô€üœ°(€€€€€€€€€mÉ•½É¹‘¥•ÍĞ°É•½É¹…Ñ½É%°É•½É¹…Ğ°É•½É¹Ñ½Á¥%‘t°(€€€€€€€€¤ì(€€€€€ô•±Í”ì(€€€€€€€…İ…¥ĞÑ¡¥Ì¹ÍÅ°¹•á•ÕÑ” (€€€€€€€€€€UAQÑ½Á¥ÌMPÉ•±•…Í•}‘¥•ÍĞ€ô9U10°ÁÕ‰±¥Í¡•‘}‰ä€ô9U10°ÁÕ‰±¥Í¡•‘}…Ğ€ô9U10]!I¥€ô€üœ°(€€€€€€€€€mÉ•½É¹Ñ½Á¥%‘t°(€€€€€€€€¤ì(€€€€€ô(€€€€€…İ…¥ĞÑ¡¥Ì¹ÍÅ°¹•á•ÕÑ” (€€€€€€€%9MIP%9Q<É•±•…Í•}…Õ‘¥Ğ(€€€€€€€€€€€¡¥°‰…Ñ¡}¥°…Ñ¥½¸°Ñ½Á¥}¥°‘¥•ÍĞ°…Ñ½É}Õ¥°…Ñ•‘}…Ğ°¹½Ñ”°‘•Ñ…¥±Í}©Í½¸¤(€€€€€€€€Y1UL€ ü°€ü°€ü°€ü°€ü°€ü°€ü°€ü°€ü¥€°(€€€€€€€l(€€€€€€€€€É•½É¹¥°(€€€€€€€€€É•½É¹‰…Ñ¡%°(€€€€€€€€€É•½É¹…Ñ¥½¸°(€€€€€€€€€É•½É¹Ñ½Á¥%°(€€€€€€€€€É•½É¹‘¥•ÍĞ°(€€€€€€€€€É•½É¹…Ñ½É%°(€€€€€€€€€É•½É¹…Ğ°(€€€€€€€€€É•½É¹¹½Ñ”°(€€€€€€€€€)M=8¹ÍÑÉ¥¹¥™ä¡ìÅÕ•ÍÑ¥½¹½Õ¹ĞèÉ•½É¹¥Ñ•µ½Õ¹Ğ°…ÁÁÉ½Ù•‘½Õ¹ĞèÉ•½É¹…ÁÁÉ½Ù•‘½Õ¹Ğô¤°(€€€€€€€t°(€€€€€€¤ì(€€€ô(€€€™½È€¡½¹ÍĞ±¥¹”½˜…Õ‘¥ÑÌ¤…İ…¥ĞÑ¡¥Ì¹…ÁÁ•¹‘Õ‘¥Ğ¡±¥¹”¤ì(€ô((€ÁÕ‰±¥Œ…Íå¹Œ…ÁÁ•¹‘Õ‘¥Ğ¡±¥¹”èÕ‘¥Ñ1¥¹”¤èAÉ½µ¥Í”ñÙ½¥øì(€€€€¼¼=¹±äÑ¡”™¥Ù”Í…™”…Õ‘¥Ğ½±Õµ¹Ì…É”İÉ¥ÑÑ•¸¸áÑÉ„™¥•±‘Ì…É”‘É½ÁÁ•¸(€€€…İ…¥ĞÑ¡¥Ì¹ÍÅ°¹•á•ÕÑ” (€€€€€€%9MIP%9Q<…Õ‘¥Ñ}±½œ€¡¥°…Ñ½È°…Ñ¥½¸°Ñ…É•Ğ°…Ğ¤Y1UL€ ü°€ü°€ü°€ü°€ü¤œ°(€€€€€m±¥¹”¹¥°±¥¹”¹…Ñ½È°±¥¹”¹…Ñ¥½¸°±¥¹”¹Ñ…É•Ğ°±¥¹”¹…Ñt°(€€€€¤ì(€ô((€ÁÕ‰±¥Œ…Íå¹Œ±¥ÍÑÕ‘¥Ğ¡±¥µ¥Ğ€ô€ÔÀ¤èAÉ½µ¥Í”ñÕ‘¥Ñ1¥¹•mtøì(€€€½¹ÍĞÍ…™•1¥µ¥Ğ€ô9Õµ‰•È¹¥Í%¹Ñ••È¡±¥µ¥Ğ¤€˜˜±¥µ¥Ğ€ø€À€ü±¥µ¥Ğ€è€ÔÀì(€€€½¹ÍĞÉ•ÍÕ±Ğ€ô…İ…¥ĞÑ¡¥Ì¹ÍÅ°¹ÅÕ•Éä (€€€€€€M1P¥°…Ñ½È°…Ñ¥½¸°Ñ…É•Ğ°…ĞI=4…Õ‘¥Ñ}±½œ=IH	d…ĞM°¥M1%5%P€üœ°(€€€€€mÍ…™•1¥µ¥Ñt°(€€€€¤ì(€€€É•ÑÕÉ¸É•ÍÕ±Ğ¹É½İÌ¹µ…À¡µ…ÁÕ‘¥Ğ¤ì(€ô)ô(