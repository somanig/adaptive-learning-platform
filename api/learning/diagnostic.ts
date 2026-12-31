import { getObjectiveById } from '../content/data/curriculum';
import type {
  DiagnosticTaskReference,
  GradeLevel,
  ObjectiveProgressRecord,
  Pathway,
  PracticeItem,
} from '../content/types/domain';
import type { StudentDeliveredQuestion } from '../content/types/questionBank';
import type { QuestionChooser } from './ports';
import {
  selectDiagnosticFromEligiblePool,
  toEvidencePracticeItemShell,
} from './questionSelection';
export interface DiagnosticTaskSelection {
  objective: NonNullable<ReturnType<typeof getObjectiveById>>;
  item: PracticeItem;
  question: StudentDeliveredQuestion;
  stage: 'broad' | 'targeted';
}
export interface DiagnosticSelectionOptions {
  chooser?: QuestionChooser;
  exposedQuestionIds?: string[];
  recentVariantFamilies?: string[];
}
export function selectDiagnosticItems(
  level: GradeLevel,
  pathway: Pathway,
  progressMap: Record<string, ObjectiveProgressRecord>,
  maxBroad = 3,
  options: DiagnosticSelectionOptions = {},
): DiagnosticTaskSelection[] {
  const chooser = options.chooser ?? { listEligibleQuestions: () => [] };
  const delivered = selectDiagnosticFromEligiblePool(
    chooser.listEligibleQuestions({ level, pathway }),
    {
      level,
      pathway,
      progressMap,
      maxBroad,
      exposedQuestionIds: options.exposedQuestionIds,
      recentVariantFamilies: options.recentVariantFamilies,
    },
  );
  return delivered.map((entry) => ({
    objective: entry.objective,
    item: toEvidencePracticeItemShell(entry.question),
    question: entry.question,
    stage: entry.stage,
  }));
}
export async function restoreDiagnosticItems(
  refs: DiagnosticTaskReference[] | undefined,
  _level: GradeLevel,
  _pathway: Pathway,
  chooser: QuestionChooser,
): Promise<DiagnosticTaskSelection[] | null> {
  if (!Array.isArray(refs) || refs.length === 0 || refs.length > 20) return null;
  const restored: DiagnosticTaskSelection[] = [];
  for (const ref of refs) {
    if (
      !ref ||
      typeof ref.questionId !== 'string' ||
      typeof ref.taskVersionId !== 'string' ||
      typeof ref.objectiveId !== 'string' ||
      (ref.stage !== 'broad' && ref.stage !== 'targeted')
    ) {
      return null;
    }
    const objective = getObjectiveById(ref.objectiveId);
    if (!objective) return null;
    const question = chooser
      .listEligibleQuestions({ objectiveId: ref.objectiveId })
      .find(
        (item) =>
          item.questionId === ref.questionId &&
          item.taskVersionId === ref.taskVersionId &&
          item.objectiveId === ref.objectiveId,
      );
    if (!question) return null;
    restored.push({
      objective,
      item: toEvidencePracticeItemShell(question),
      question,
      stage: ref.stage,
    });
  }
  return restored;
}
