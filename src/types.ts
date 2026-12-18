export type ArtifactStatus = 'active' | 'completed' | 'expired' | 'redundant';

export type AiStatus = 'pending' | 'completed' | 'parse_failed' | 'rate_limited';

export type AiConfidence = 'low' | 'medium' | 'high';

export interface UserProfile {
  user_id: string;
  onboarding_completed: boolean;
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface Topic {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  is_system: boolean;
  created_at: string;
  updated_at: string;
}

export interface Artifact {
  id: string;
  user_id: string;
  /** Null for a text-only note. */
  url: string | null;
  normalized_url: string | null;
  note: string | null;
  page_title: string | null;
  favicon_url: string | null;
  action_item: string | null;
  topic_id: string | null;
  /** AI's low-confidence topic guess, shown in Uncategorized for the user to confirm. */
  suggested_topic_id: string | null;
  deadline: string | null;
  status: ArtifactStatus;
  ai_status: AiStatus;
  ai_confidence: AiConfidence | null;
  ai_error: string | null;
  captured_at: string;
  updated_at: string;
}
