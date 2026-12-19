export interface SavedOccupation {
  occupationId: number;
  occupationCode: string;
  occupationTitle: string;
  industry: string | null;
  savedAt: string;
  demandScore?: number | null;
}
