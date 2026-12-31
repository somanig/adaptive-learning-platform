export interface EvaluatorSpec {
  evaluatorId: string;
  evaluatorVersion: string;
  evaluatorType: 'exact_choice' | 'deterministic_numeric' | 'deterministic_fraction';
  canonicalAnswer: string;
  acceptedEquivalents?: string[];
  unit?: string;
  tolerance?: number;
  allowEquivalentForms?: boolean;
  requireSimplified?: boolean;
  stemAllowedNumbers?: string[];
}
