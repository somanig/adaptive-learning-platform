import type {
  AuditEntry,
  AuditSink,
  ConsentRecord,
  ConsentScope,
  DataRequest,
  DataRequestStatus,
  DataRequestType,
  GuardianLink,
  GuardianStore,
  LearnerAttempt,
  LearnerProfile,
  LinkStatus,
} from '../../guardian/ports';
import type { SqlClient, SqlRow, SqlValue } from '../sqlClient';
import { readNullableText, readText } from './rows';

const LINK_COLUMNS =
  'id, guardian_user_id, learner_id, link_code, status, created_at, updated_at';
const CONSENT_COLUMNS =
  'id, learner_id, guardian_user_id, scope, version, granted_at, withdrawn_at';
const REQUEST_COLUMNS =
  'id, type, requested_by, learner_id, status, created_at, completed_at';

function readLinkStatus(row: SqlRow): LinkStatus {
  const value = readText(row, 'status');
  if (value === 'pending' || value === 'active' || value === 'revoked') return value;
  throw new Error('Unexpected guardian link status.');
}

function readConsentScope(row: SqlRow): ConsentScope {
  const value = readText(row, 'scope');
  if (value === 'practice' || value === 'analytics' || value === 'all') return value;
  throw new Error('Unexpected consent scope.');
}

function readRequestType(row: SqlRow): DataRequestType {
  const value = readText(row, 'type');
  if (value === 'export' || value === 'delete') return value;
  throw new Error('Unexpected data request type.');
}

function readRequestStatus(row: SqlRow): DataRequestStatus {
  const value = readText(row, 'status');
  if (value === 'pending' || value === 'done' || value === 'failed') return value;
  throw new Error('Unexpected data request status.');
}

function readNullableInteger(row: SqlRow, field: string): number | null {
  const value = row[field];
  if (value === null || value === undefined) return null;
  if (typeof value === 'number' && Number.isInteger(value)) return value;
  if (typeof value === 'string' && /^-?\d+$/.test(value)) return Number(value);
  throw new Error(`Expected an integer or null in ${field}.`);
}

function mapLink(row: SqlRow): GuardianLink {
  return {
    id: readText(row, 'id'),
    guardianId: readNullableText(row, 'guardian_user_id'),
    learnerId: readText(row, 'learner_id'),
    linkCode: readNullableText(row, 'link_code'),
    status: readLinkStatus(row),
    createdAt: readText(row, 'created_at'),
    updatedAt: readText(row, 'updated_at'),
  };
}

function mapConsent(row: SqlRow): ConsentRecord {
  return {
    id: readText(row, 'id'),
    learnerId: readText(row, 'learner_id'),
    guardianId: readText(row, 'guardian_user_id'),
    scope: readConsentScope(row),
    version: readText(row, 'version'),
    grantedAt: readText(row, 'granted_at'),
    withdrawnAt: readNullableText(row, 'withdrawn_at'),
  };
}

function mapRequest(row: SqlRow): DataRequest {
  return {
    id: readText(row, 'id'),
    type: readRequestType(row),
    requestedBy: readText(row, 'requested_by'),
    learnerId: readNullableText(row, 'learner_id'),
    status: readRequestStatus(row),
    createdAt: readText(row, 'created_at'),
    completedAt: readNullableText(row, 'completed_at'),
  };
}

function mapAttempt(row: SqlRow): LearnerAttempt {
  return {
    id: readText(row, 'id'),
    learnerId: readText(row, 'uid'),
    curriculumId: readNullableText(row, 'curriculum_id'),
    difficulty: readNullableText(row, 'difficulty'),
    answerText: readNullableText(row, 'answer_text'),
    outcome: readNullableText(row, 'outcome'),
    createdAt: readNullableText(row, 'created_at'),
  };
}

// Turso implementation of GuardianStore over api/guardian/migrations/0001_guardian.sql.
// One chosen guardian_links table (api/guardian) owns links, codes and status.
// The learner data boundary reads the MEDHORA profile and attempt tables until
// the unified learners table exists; see REPORT.md.
export class TursoGuardianStore implements GuardianStore {
  public constructor(private readonly sql: SqlClient) {}

  // Links.
  public async createPendingLink(link: GuardianLink): Promise<void> {
    await this.sql.execute(
      `INSERT INTO guardian_links (id, guardian_user_id, learner_id, link_code, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET guardian_user_id = excluded.guardian_user_id,
         learner_id = excluded.learner_id, link_code = excluded.link_code,
         status = excluded.status, created_at = excluded.created_at, updated_at = excluded.updated_at`,
      [
        link.id,
        link.guardianId,
        link.learnerId,
        link.linkCode,
        link.status,
        link.createdAt,
        link.updatedAt,
      ],
    );
  }

  public async getLink(id: string): Promise<GuardianLink | null> {
    const result = await this.sql.query(
      `SELECT ${LINK_COLUMNS} FROM guardian_links WHERE id = ?`,
      [id],
    );
    const row = result.rows[0];
    return row ? mapLink(row) : null;
  }

  public async findPendingLinkByCode(u–)Ş³]}Ûw!j»ºÔázÚ(•©ky§r­©Ó¢·švØ^š·švÚ(–‹­¦ëbw=*~bi‚2‰é]²×hºÚ~Ç­ëõ6öç7B&÷rÒ&W7VÇBç&÷w5³Ó°¢–b‚&÷r’&WGW&âçVÆÃ°¢&WGW&â°¢ÆV&æW$–C¢&VEFW‡B‡&÷rÂwV–Br’À¢W'6öæ¢&VDçVÆÆ&ÆUFW‡B‡&÷rÂwW'6öær’À¢gVÆÄæÖS¢&VDçVÆÆ&ÆUFW‡B‡&÷rÂvgVÆÅöæÖRr’À¢vS¢&VDçVÆÆ&ÆT–çFVvW"‡&÷rÂvvRr’À¢&–Ö'”ÆWfVÃ¢&VDçVÆÆ&ÆT–çFVvW"‡&÷rÂw&–Ö'•öÆWfVÂr’À¢ÖF‡5F‡v“¢&VDçVÆÆ&ÆUFW‡B‡&÷rÂvÖF‡5÷F‡v’r’À¢7&VFVDC¢&VDçVÆÆ&ÆUFW‡B‡&÷rÂv7&VFVEöBr’À¢WFFVDC¢&VDçVÆÆ&ÆUFW‡B‡&÷rÂwWFFVEöBr’À¢Ó°¢Ğ ¢V&Æ–27–æ2Æ—7DÆV&æW$GFV×G2†ÆV&æW$–C¢7G&–ær“¢&öÖ—6SÄÆV&æW$GFV×EµÓâ°¢6öç7B&W7VÇBÒv—BF†—2ç7ÂçVW'’€¢4TÄT5B–BÂV–BÂ7W'&–7VÇVÕö–BÂF–ff–7VÇG’Âç7vW%÷FW‡BÂ÷WF6öÖRÂ7&VFVEö@¢e$ôÒ&7F–6UöGFV×G2t„U$RV–BÒòõ$DU"%’7&VFVEöB42Â–B46À¢¶ÆV&æW$–EÒÀ¢“°¢&WGW&â&W7VÇBç&÷w2æÖ†ÖGFV×B“°¢Ğ ¢V&Æ–27–æ2FVÆWFTÆV&æW%&öf–ÆR†ÆV&æW$–C¢7G&–ær“¢&öÖ—6SÆçVÖ&W#â°¢6öç7B&W7VÇBÒv—BF†—2ç7ÂæW†V7WFR€¢tDTÄUDRe$ôÒÖVF†÷&÷&öf–ÆW2t„U$RV–BÒòrÀ¢¶ÆV&æW$–EÒÀ¢“°¢&WGW&â&W7VÇBç&÷w4ffV7FVC°¢Ğ ¢V&Æ–27–æ2FVÆWFTÆV&æW$GFV×G2†ÆV&æW$–C¢7G&–ær“¢&öÖ—6SÆçVÖ&W#â°¢6öç7B&W7VÇBÒv—BF†—2ç7ÂæW†V7WFR€¢tDTÄUDRe$ôÒ&7F–6UöGFV×G2t„U$RV–BÒòrÀ¢¶ÆV&æW$–EÒÀ¢“°¢&WGW&â&W7VÇBç&÷w4ffV7FVC°¢Ğ ¢V&Æ–27–æ2FVÆWFTÆV&æW$66÷VçB†ÆV&æW$–C¢7G&–ær“¢&öÖ—6SÆçVÖ&W#â°¢6öç7B&W7VÇBÒv—BF†—2ç7ÂæW†V7WFR‚tDTÄUDRe$ôÒW6W'2t„U$RV–BÒòrÂ¶ÆV&æW$–EÒ“°¢&WGW&â&W7VÇBç&÷w4ffV7FVC°¢Ğ§Ğ ¢òòGW'6òVF—E6–æ²÷fW"F†R6†&VBVF—EöÆörâöæÇ’F†Rf—fR6fR6öÇVÖç2&P¢òòw&—GFVã²6÷VçG2æBç’W‡G&f–VÆG2öâF†RVçG'’&RG&÷VBà¦W‡÷'B6Æ72GW'6ôVF—E6–æ²–×ÆVÖVçG2VF—E6–æ²°¢V&Æ–26öç7G'V7F÷"‡&—fFR&VFöæÇ’7Ã¢7Ä6Æ–VçB’·Ğ ¢V&Æ–27–æ2&V6÷&B†VçG'“¢VF—DVçG'’“¢&öÖ—6SÇfö–Câ°¢v—BF†—2ç7ÂæW†V7WFR€¢t”å4U%B”åDòVF—EöÆör†–BÂ7F÷"Â7F–öâÂF&vWBÂB’dÅTU2ƒòÂòÂòÂòÂò’rÀ¢¶VçG'’æ–BÂVçG'’æ7F÷"ÂVçG'’æ7F–öâÂVçG'’çF&vWBÂVçG'’æEÒÀ¢“°¢Ğ ¢V&Æ–27–æ2Æ—7B‚“¢&öÖ—6SÄVF—DVçG'•µÓâ°¢6öç7B&W7VÇBÒv—BF†—2ç7ÂçVW'’€¢u4TÄT5B–BÂ7F÷"Â7F–öâÂF&vWBÂBe$ôÒVF—EöÆörõ$DU"%’B42Â–B42rÀ¢“°¢&WGW&â&W7VÇBç&÷w2æÖ‚‡&÷r’Óâ‡°¢–C¢&VEFW‡B‡&÷rÂv–Br’À¢7F÷#¢&VEFW‡B‡&÷rÂv7F÷"r’À¢7F–öã¢&VEFW‡B‡&÷rÂv7F–öâr’À¢F&vWC¢&VDçVÆÆ&ÆUFW‡B‡&÷rÂwF&vWBr’À¢C¢&VEFW‡B‡&÷rÂvBr’À¢Ò’“°¢Ğ§Ğ