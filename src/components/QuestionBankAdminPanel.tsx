import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ChevronDown, ClipboardList, Eye, History, RefreshCw, Search } from 'lucide-react';
import { buildQuestionBankAdminQuery, filterQuestionBankAdminRecords, summarizeQuestionBankCoverage, type QuestionBankAdminFilters } from '../lib/questionBankAdmin';
import type { PublicationStatus, QuarantineStatus } from '../types/questionBank';

type QuestionRecord = Record<string, any> & {
  questionId: string;
  objectiveId: string;
  cohort: string;
  purpose: string;
  stem: string;
  publicationStatus: PublicationStatus;
  approvalStatus: string;
  quarantineStatus?: QuarantineStatus;
  isActive?: boolean;
  legacyItemId?: string;
};
type DraftRecord = Record<string, any> & {
  draftId: string;
  status: string;
  createdBy: string;
  draft: Record<string, any>;
};
type ApiBody = Record<string, any>;

interface Props {
  getAuthToken: () => Promise<string | null>;
}

const COHORTS = ['P1', 'P2', 'P3', 'P4', 'P5_Standard', 'P5_Foundation', 'P6_Standard', 'P6_Foundation'];
const PURPOSES = ['diagnostic_broad', 'diagnostic_targeted', 'teaching', 'guided_practice', 'independent_check', 'transfer', 'retention_check'];
const PUBLICATION = ['unpublished_draft', 'published', 'retired', 'superseded'];
const APPROVAL = ['unmapped', 'candidate', 'draft', 'in_review', 'validated', 'approved_published', 'changes_requested', 'superseded', 'retired'];
const DRAFT_STATUSES = ['pending_review', 'quality_failed', 'changes_requested', 'approved', 'rejected'];

const fieldClass = 'min-h-[40px] w-full rounded-xl border border-[#DDD5C7] bg-white px-3 text-sm text-[#182230]';
const cardClass = 'rounded-xl border border-[#E5DED2] bg-white p-3';

function label(value: unknown): string {
  return String(value ?? '').replaceAll('_', ' ');
}

function StatusPill({ value }: { value: string }) {
  const tone = value === 'published' || value === 'approved' || value === 'approved_published'
    ? 'bg-[#E5F7F1] text-[#087B62]'
    : value.includes('quarantined') || value === 'quality_failed' || value === 'rejected'
      ? 'bg-[#FFF0EC] text-[#9B3D30]'
      : 'bg-[#F1EDFF] text-[#51409A]';
  return <span className={'inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ' + tone}>{label(value)}</span>;
}

export const QuestionBankAdminPanel: React.FC<Props> = ({ getAuthToken }) => {
  const [view, setView] = useState<'inventory' | 'review'>('inventory');
  const [filters, setFilters] = useState<QuestionBankAdminFilters>({
    cohort: 'all', purpose: 'all', publicationStatus: 'all', approvalStatus: 'all',
  });
  const [searchText, setSearchText] = useState('');
  const [records, setRecords] = useState<QuestionRecord[]>([]);
  const [source, setSource] = useState('');
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [detail, setDetail] = useState<ApiBody | null>(null);
  const [draftStatus, setDraftStatus] = useState('pending_review');
  const [drafts, setDrafts] = useState<DraftRecord[]>([]);
  const [eventsByDraft, setEventsByDraft] = useState<Record<string, ApiBody[]>>({});
  const [notesByDraft, setNotesByDraft] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');
  const [busyDraftId, setBusyDraftId] = useState('');

  const request = useCallback(async (path: string, init: RequestInit = {}): Promise<ApiBody> => {
    const token = await getAuthToken();
    if (!token) throw new Error('Sign in with a verified reviewer or administrator account to use this workspace.');
    const headers = new Headers(init.headers);
    headers.set('Authorization', 'Bearer ' + token);
    if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    const response = await fetch(path, { ...init, headers });
    const body = await response.json().catch(() => ({})) as ApiBody;
    if (!response.ok) throw new Error(body.error?.message ?? ('Request failed (HTTP ' + response.status + ').'));
    return body;
  }, [getAuthToken]);

  const loadInventory = useCallback(async (cursor: string | null = null, append = false) => {
    setLoading(true);
    setError('');
    try {
      const query = buildQuestionBankAdminQuery(filters, cursor);
      const body = await request('/api/question-bank/public?' + query);
      const rows = Array.isArray(body.items) ? body.items as QuestionRecord[] : [];
      setRecords((previous) => append ? [...previous, ...rows] : rows);
      setSource(String(body.source ?? ''));
      setNextCursor(typeof body.nextCursor === 'string' ? body.nextCursor : null);
      setHasMore(Boolean(body.hasMore));
      if (!append && selectedId && !rows.some((row) => row.questionId === selectedId)) {
        setSelectedId('');
        setDetail(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load question bank.');
      if (!append) setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [filters, request, selectedId]);

  const loadDrafts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const suffix = draftStatus === 'all' ? '' : '&status=' + encodeURIComponent(draftStatus);
      const body = await request('/api/question-bank/drafts?limit=50' + suffix);
      setDrafts(Array.isArray(body.items) ? body.items as DraftRecord[] : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reviewer queue.');
      setDrafts([]);
    } finally {
      setLoading(false);
    }
  }, [draftStatus, request]);

  useEffect(() => {
    if (view === 'inventory') void loadInventory();
    else void loadDrafts();
  }, [view, loadInventory, loadDrafts]);

  const visibleRecords = useMemo(
    () => filterQuestionBankAdminRecords(records, searchText) as QuestionRecord[],
    [records, searchText],
  );

  const pageCoverage = useMemo(
    () => summarizeQuestionBankCoverage(records, PURPOSES),
    [records],
  );

  const pageCoverage = useMemo(
    () => summarizeQuestionBankCoverage(records, PURPOSES),
    [records],
  );

  const inspectQuestion = async (questionId: string) => {
    setSelectedId(questionId);
    setDetail(null);
    setDetailLoading(true);
    setError('');
    try {
      const body = await request('/api/question-bank/confidential/' + encodeURIComponent(questionId));
      setDetail(body);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load confidential question details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const loadReviewEvents = async (draftId: string) => {
    setError('');
    try {
      const body = await request('/api/question-bank/drafts/' + encodeURIComponent(draftId) + '/review-events');
      setEventsByDraft((previous) => ({ ...previous, [draftId]: Array.isArray(body.items) ? body.items : [] }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load review history.');
    }
  };

  const reviewDraft = async (draftId: string, decision: 'approve' | 'request_changes' | 'reject') => {
    const notes = (notesByDraft[draftId] ?? '').trim();
    if (notes.length < 5) {
      setError('Enter at least five characters of review rationale before submitting a decision.');
      return;
    }
    setBusyDraftId(draftId);
    setError('');
    try {
      await request('/api/question-bank/drafts/' + encodeURIComponent(draftId) + '/review', {
        method: 'POST',
        body: JSON.stringify({ decision, notes }),
      });
      setNotesByDraft((previous) => ({ ...previous, [draftId]: '' }));
      await loadDrafts();
      await loadReviewEvents(draftId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save review decision.');
    } finally {
      setBusyDraftId('');
    }
  };

  const detailPublic = detail?.publicRecord as Record<string, any> | null | undefined;
  const detailPrivate = detail?.confidentialRecord as Record<string, any> | null | undefined;
  const validation = detail?.validationRecord as Record<string, any> | null | undefined;
  const versions = Array.isArray(detail?.versions) ? detail?.versions as Array<Record<string, any>> : [];

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-[#D4C7FA] bg-gradient-to-r from-[#F5F0FF] to-[#FFF9E9] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[#51409A]">Phase 5 · Reviewer & administrator operations</p>
            <h2 className="mt-1 text-xl font-bold text-[#182230]">Question Bank Control Centre</h2>
            <p className="mt-1 max-w-3xl text-sm text-[#4B5B70]">Inspect question records, confidential answer and evaluator data, validation results, version history and reviewer decisions. Student-facing publication remains a separate controlled action.</p>
          </div>
          <div className="rounded-xl border border-[#D4C7FA] bg-white/80 px-3 py-2 text-xs font-semibold text-[#51409A]">Verified reviewer / admin only</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setView('inventory')} className={'rounded-xl px-4 py-2 text-sm font-semibold ' + (view === 'inventory' ? 'bg-[#51409A] text-white' : 'border border-[#DDD5C7] bg-white text-[#334155]')}>Question inventory</button>
        <button type="button" onClick={() => setView('review')} className={'rounded-xl px-4 py-2 text-sm font-semibold ' + (view === 'review' ? 'bg-[#51409A] text-white' : 'border border-[#DDD5C7] bg-white text-[#334155]')}>Draft review queue</button>
      </div>

      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-[#F2B8AE] bg-[#FFF1ED] p-3 text-sm text-[#8B2F25]"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>}

      {view === 'inventory' ? (
        <>
          <div className="rounded-2xl border border-[#E5DED2] bg-white p-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="space-y-1 text-xs font-semibold text-[#475569]">Cohort
                <select className={fieldClass} value={filters.cohort} onChange={(e) => setFilters((p) => ({ ...p, cohort: e.target.value }))}>
                  <option value="all">All cohorts</option>{COHORTS.map((x) => <option key={x} value={x}>{label(x)}</option>)}
                </select>
              </label>
              <label className="space-y-1 text-xs font-semibold text-[#475569]">Purpose
                <select className={fieldClass} value={filters.purpose} onChange={(e) => setFilters((p) => ({ ...p, purpose: e.target.value }))}>
                  <option value="all">All purposes</option>{PURPOSES.map((x) => <option key={x} value={x}>{label(x)}</option>)}
                </select>
              </label>
              <label className="space-y-1 text-xs font-semibold text-[#475569]">Publication
                <select className={fieldClass} value={filters.publicationStatus} onChange={(e) => setFilters((p) => ({ ...p, publicationStatus: e.target.value }))}>
                  <option value="all">All publication states</option>{PUBLICATION.map((x) => <option key={x} value={x}>{label(x)}</option>)}
                </select>
              </label>
              <label className="space-y-1 text-xs font-semibold text-[#475569]">Approval lifecycle
                <select className={fieldClass} value={filters.approvalStatus} onChange={(e) => setFilters((p) => ({ ...p, approvalStatus: e.target.value }))}>
                  <option value="all">All approval states</option>{APPROVAL.map((x) => <option key={x} value={x}>{label(x)}</option>)}
                </select>
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="relative min-w-[220px] flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input className={fieldClass + ' pl-9'} value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="Search question, topic, objective or ID..." aria-label="Search question bank records" />
              </div>
              <button type="button" onClick={() => void loadInventory()} disabled={loading} className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#51409A] px-4 text-sm font-semibold text-white disabled:opacity-50"><RefreshCw className="h-4 w-4" />{loading ? 'Loading…' : 'Apply filters'}</button>
            </div>
            <p className="text-[11px] text-[#64748B]">Showing {visibleRecords.length} matching records from the current page{source ? ' · source: ' + source : ''}. Search filters the loaded page; use the server filters for full-catalog narrowing.</p>
          </div>

          <section aria-label="Question bank coverage snapshot" className="rounded-2xl border border-[#D4C7FA] bg-gradient-to-r from-[#F5F0FF] to-[#FFF9E9] p-4 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-[#182230]">Current page safety & purpose snapshot</h3>
              <p className="mt-1 text-xs text-[#4B5B70]">These counts describe only the loaded page, not the full catalogue. Apply server filters and load more pages before drawing whole-catalogue conclusions.</p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-xl border border-[#E5DED2] bg-white p-3">
                <p className="text-[11px] font-semibold text-[#64748B]">Loaded records</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[#182230]">{pageCoverage.total}</p>
              </div>
              <div className="rounded-xl border border-[#E5DED2] bg-white p-3">
                <p className="text-[11px] font-semibold text-[#64748B]">Published</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[#182230]">{pageCoverage.published}</p>
              </div>
              <div className="rounded-xl border border-[#B2EAE0] bg-white p-3">
                <p className="text-[11px] font-semibold text-[#0A6355]">Student eligible</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[#182230]">{pageCoverage.studentEligible}</p>
              </div>
              <div className="rounded-xl border border-[#F2B8AE] bg-white p-3">
                <p className="text-[11px] font-semibold text-[#9B3D30]">Quarantined / missing status</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[#182230]">{pageCoverage.quarantineHeld}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {pageCoverage.purposeCounts.map(({ purpose, count }) => (
                <span key={purpose} className="rounded-full border border-[#D4C7FA] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#46329B]">
                  {label(purpose)} · {count}
                </span>
              ))}
            </div>
          </section>

          <section aria-label="Question bank coverage snapshot" className="rounded-2xl border border-[#D4C7FA] bg-gradient-to-r from-[#F5F0FF] to-[#FFF9E9] p-4 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-[#182230]">Current page safety & purpose snapshot</h3>
              <p className="mt-1 text-xs text-[#4B5B70]">These counts describe only the loaded page, not the full catalogue. Apply server filters and load more pages before drawing whole-catalogue conclusions.</p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-xl border border-[#E5DED2] bg-white p-3">
                <p className="text-[11px] font-semibold text-[#64748B]">Loaded records</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[#182230]">{pageCoverage.total}</p>
              </div>
              <div className="rounded-xl border border-[#E5DED2] bg-white p-3">
                <p className="text-[11px] font-semibold text-[#64748B]">Published</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[#182230]">{pageCoverage.published}</p>
              </div>
              <div className="rounded-xl border border-[#B2EAE0] bg-white p-3">
                <p className="text-[11px] font-semibold text-[#0A6355]">Student eligible</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[#182230]">{pageCoverage.studentEligible}</p>
              </div>
              <div className="rounded-xl border border-[#F2B8AE] bg-white p-3">
                <p className="text-[11px] font-semibold text-[#9B3D30]">Quarantined / missing status</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[#182230]">{pageCoverage.quarantineHeld}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {pageCoverage.purposeCounts.map(({ purpose, count }) => (
                <span key={purpose} className="rounded-full border border-[#D4C7FA] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#46329B]">
                  {label(purpose)} · {count}
                </span>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
            <div className="space-y-2 xl:col-span-5">
              {visibleRecords.map((record) => (
                <button type="button" key={record.questionId} onClick={() => void inspectQuestion(record.questionId)} className={'w-full rounded-xl border p-3 text-left transition-colors ' + (selectedId === record.questionId ? 'border-[#A995E8] bg-[#F4F0FF]' : 'border-[#E5DED2] bg-white hover:bg-[#FFFCF6]')}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] text-[#64748B]">{record.questionId}</span>
                    <StatusPill value={record.publicationStatus} />
                  </div>
                  <p className="mt-2 text-sm font-semibold leading-relaxed text-[#182230]">{record.stem}</p>
                  <p className="mt-1 text-xs text-[#64748B]">{record.cohort} · {record.objectiveId} · {label(record.purpose)}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5"><StatusPill value={record.approvalStatus} /><StatusPill value={record.quarantineStatus ?? 'missing'} /></div>
                </button>
              ))}
              {!loading && visibleRecords.length === 0 && <div className={cardClass + ' text-sm text-[#64748B]'}>No question records match these filters. Check that Firestore contains question-bank records and adjust the filters.</div>}
              {hasMore && <button type="button" onClick={() => nextCursor && void loadInventory(nextCursor, true)} disabled={loading || !nextCursor} className="w-full rounded-xl border border-[#CFC4EF] bg-white px-4 py-2 text-sm font-semibold text-[#51409A] disabled:opacity-50">{loading ? 'Loading…' : 'Load next page'}</button>}
            </div>

            <div className="space-y-3 xl:col-span-7">
              {!selectedId && <div className={cardClass + ' min-h-[180px] flex flex-col items-center justify-center text-center'}><Eye className="h-7 w-7 text-[#8B7BC6]" /><p className="mt-2 text-sm font-semibold text-[#334155]">Select a question to inspect</p><p className="mt-1 text-xs text-[#64748B]">The inspector shows confidential answer data, validation and version history for authorised reviewers.</p></div>}
              {detailLoading && <div className={cardClass + ' text-sm text-[#64748B]'}>Loading confidential question detail…</div>}
              {detail && detailPublic && detailPrivate && (
                <div className="space-y-3">
                  <div className={cardClass + ' space-y-2'}>
                    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-base font-bold text-[#182230]">Question inspector</h3><StatusPill value={String(detailPublic.publicationStatus)} /></div>
                    <p className="text-xs text-[#64748B]">{String(detailPublic.questionId)} · {String(detailPublic.objectiveCode)} · {String(detailPublic.cohort)} · {label(detailPublic.purpose)}</p>
                    <p className="text-sm font-semibold leading-relaxed text-[#182230]">{String(detailPublic.stem)}</p>
                    {Array.isArray(detailPrivate.optionsConfidential) && <div className="space-y-1">{(detailPrivate.optionsConfidential as Array<Record<string, any>>).map((option, index) => <div key={String(option.id ?? index)} className="flex flex-wrap justify-between gap-2 rounded-lg bg-[#FFFCF6] px-3 py-2 text-xs"><span>{String(option.label ?? '')}</span><span className={option.isCorrect ? 'font-bold text-[#087B62]' : 'text-[#64748B]'}>{option.isCorrect ? 'Correct option' : 'Distractor'}</span></div>)}</div>}
                    <div className="rounded-lg bg-[#F2EEFF] p-3 text-xs"><p className="font-bold text-[#51409A]">Canonical answer</p><p className="mt-1 font-mono break-all text-[#182230]">{String(detailPrivate.canonicalAnswer ?? 'Not available')}</p><p className="mt-2 font-bold text-[#51409A]">Evaluator</p><pre className="mt-1 whitespace-pre-wrap break-words text-[11px] text-[#334155]">{JSON.stringify(detailPrivate.evaluator ?? {}, null, 2)}</pre></div>
                  </div>
                  <div className={cardClass + ' space-y-2'}>
                    <h4 className="text-sm font-bold text-[#182230]">Hints and solution</h4>
                    {Object.entries((detailPrivate.hintLadder ?? {}) as Record<string, unknown>).map(([level, hint]) => <p key={level} className="text-xs text-[#475569]"><strong>{level}:</strong> {String(hint)}</p>)}
                    <div className="rounded-lg bg-[#EAF8F5] p-3 text-xs"><p className="font-bold text-[#0A6355]">Worked solution</p><p className="mt-1 whitespace-pre-wrap text-[#334155]">{String(detailPrivate.workedSolution ?? 'Not supplied')}</p><p className="mt-2 font-bold text-[#0A6355]">Key takeaway</p><p className="mt-1 text-[#334155]">{String(detailPrivate.keyTakeaway ?? '')}</p></div>
                  </div>
                  <div className={cardClass + ' space-y-2'}>
                    <div className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-[#9B6B16]" /><h4 className="text-sm font-bold text-[#182230]">Validation report</h4></div>
                    {validation ? <><div className="flex flex-wrap gap-2"><StatusPill value={validation.isValid ? 'valid' : 'invalid'} /><span className="text-xs text-[#64748B]">{String(validation.errorCount ?? 0)} errors · {String(validation.warningCount ?? 0)} warnings · {String(validation.quarantineStatus ?? '')}</span></div><p className="text-[11px] text-[#64748B]">{String(validation.checkedAt ?? '')}</p><ul className="space-y-1">{(Array.isArray(validation.issues) ? validation.issues : []).map((issue: Record<string, any>, index: number) => <li key={String(issue.code ?? index)} className="text-xs text-[#475569]"><strong>{String(issue.severity ?? '')} · {String(issue.code ?? '')}:</strong> {String(issue.message ?? '')}</li>)}</ul></> : <p className="text-xs text-[#64748B]">No validation record is available.</p>}
                  </div>
                  <div className={cardClass + ' space-y-2'}>
                    <div className="flex items-center gap-2"><History className="h-4 w-4 text-[#51409A]" /><h4 className="text-sm font-bold text-[#182230]">Version history ({versions.length})</h4></div>
                    {versions.map((version, index) => <div key={String(version.versionDocId ?? index)} className="border-t border-[#EEE8DF] pt-2 first:border-0 first:pt-0"><p className="text-xs font-semibold text-[#182230]">v{String(version.version ?? '?')} · {String(version.createdAt ?? '')}</p><p className="text-xs text-[#64748B]">{String(version.changeSummary ?? 'Version snapshot')} · actor {String(version.actorId ?? 'unknown')}</p></div>)}
                    {versions.length === 0 && <p className="text-xs text-[#64748B]">No immutable version snapshots are available.</p>}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-[#E5DED2] bg-white p-4">
            <label className="min-w-[220px] space-y-1 text-xs font-semibold text-[#475569]">Draft status
              <select className={fieldClass} value={draftStatus} onChange={(e) => setDraftStatus(e.target.value)}>
                <option value="all">All statuses</option>{DRAFT_STATUSES.map((x) => <option key={x} value={x}>{label(x)}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => void loadDrafts()} disabled={loading} className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#51409A] px-4 text-sm font-semibold text-white disabled:opacity-50"><RefreshCw className="h-4 w-4" />{loading ? 'Loading…' : 'Refresh queue'}</button>
          </div>
          {drafts.map((record) => {
            const draft = record.draft ?? {};
            const quality = record.qualityReport ?? {};
            const canReview = ['pending_review', 'changes_requested'].includes(record.status) && quality.isValid === true;
            const events = eventsByDraft[record.draftId] ?? [];
            return <article key={record.draftId} className={cardClass + ' space-y-3'}>
              <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-mono text-[#64748B]">{record.draftId}</p><p className="mt-1 text-xs text-[#64748B]">{String(record.objectiveId ?? '')} · {label(draft.purpose)} · author {record.createdBy}</p></div><StatusPill value={record.status} /></div>
              <p className="text-sm font-semibold leading-relaxed text-[#182230]">{String(draft.prompt ?? 'No prompt stored')}</p>
              <p className="text-xs text-[#64748B]">{String(draft.contextLabel ?? '')} · {String(draft.interactionType ?? '')}</p>
              <div className="rounded-lg bg-[#F7F4FF] p-3 text-xs text-[#51409A]">{String(quality.errorCount ?? 0)} quality errors · {String(quality.warningCount ?? 0)} warnings · evaluator smoke {quality.evaluatorSmokePassed ? 'passed' : 'not passed'}</div>
              {Array.isArray(quality.issues) && quality.issues.length > 0 && <ul className="list-disc space-y-1 pl-5 text-xs text-[#475569]">{quality.issues.map((issue: Record<string, any>, index: number) => <li key={String(issue.code ?? index)}><strong>{String(issue.code ?? '')}:</strong> {String(issue.message ?? '')}</li>)}</ul>}
              {canReview && <div className="space-y-2"><textarea aria-label={'Review rationale for ' + record.draftId} value={notesByDraft[record.draftId] ?? ''} onChange={(e) => setNotesByDraft((previous) => ({ ...previous, [record.draftId]: e.target.value }))} rows={2} maxLength={2000} placeholder="Enter at least five characters explaining your decision." className="w-full rounded-lg border border-[#DDD5C7] bg-white p-2 text-xs" /><div className="flex flex-wrap gap-2"><button type="button" disabled={busyDraftId === record.draftId || (notesByDraft[record.draftId] ?? '').trim().length < 5} onClick={() => void reviewDraft(record.draftId, 'approve')} className="rounded-lg bg-[#087B62] px-3 py-2 text-xs font-bold text-white disabled:opacity-40">Approve</button><button type="button" disabled={busyDraftId === record.draftId || (notesByDraft[record.draftId] ?? '').trim().length < 5} onClick={() => void reviewDraft(record.draftId, 'request_changes')} className="rounded-lg border border-[#B9A8EB] px-3 py-2 text-xs font-bold text-[#51409A] disabled:opacity-40">Request changes</button><button type="button" disabled={busyDraftId === record.draftId || (notesByDraft[record.draftId] ?? '').trim().length < 5} onClick={() => void reviewDraft(record.draftId, 'reject')} className="rounded-lg border border-[#E7B9AF] px-3 py-2 text-xs font-bold text-[#9B3D30] disabled:opacity-40">Reject</button></div></div>}
              {!canReview && record.status === 'quality_failed' && <p className="text-xs font-semibold text-[#9B3D30]">Blocked from approval until the quality issues are corrected and the draft is regenerated or resubmitted.</p>}
              <div className="border-t border-[#EEE8DF] pt-2"><button type="button" onClick={() => void loadReviewEvents(record.draftId)} className="inline-flex items-center gap-2 text-xs font-semibold text-[#51409A]"><ClipboardList className="h-4 w-4" />{events.length ? 'Refresh review history' : 'View review history'}<ChevronDown className="h-3 w-3" /></button>
                {events.length > 0 && <div className="mt-2 space-y-2">{events.map((event, index) => <div key={String(event.reviewedAt ?? index)} className="rounded-lg bg-[#FFFCF6] p-2 text-xs"><p className="font-semibold text-[#334155]">{label(event.decision)} · {String(event.reviewedAt ?? '')}</p><p className="text-[#64748B]">Reviewer {String(event.reviewerUid ?? event.reviewedBy ?? 'unknown')}</p><p className="mt-1 text-[#334155]">{String(event.notes ?? '')}</p></div>)}</div>}
              </div>
            </article>;
          })}
          {!loading && drafts.length === 0 && <div className={cardClass + ' text-sm text-[#64748B]'}>No drafts found for this status.</div>}
        </div>
      )}
    </section>
  );
};
