export type QuestionReportReason =
  | 'wrong_answer'
  | 'unclear_question'
  | 'typo_or_broken'
  | 'not_the_topic'
  | 'unsafe_or_unkind';

export interface QuestionReportReasonOption {
  id: QuestionReportReason;
  label: string;
}

// The fixed list a child can choose from. The API accepts the same ids and no
// free text.
export const questionReportReasons: readonly QuestionReportReasonOption[] = [
  { id: 'wrong_answer', label: 'The answer looks wrong' },
  { id: 'unclear_question', label: 'The question is hard to understand' },
  { id: 'typo_or_broken', label: 'Something looks broken or misspelled' },
  { id: 'not_the_topic', label: 'This is not the topic I chose' },
  { id: 'unsafe_or_unkind', label: 'Something feels unsafe or unkind' },
];
