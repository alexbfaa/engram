// src/lib/types.ts

export type ProjectStatus = 'active' | 'paused' | 'archived';
export type AccountType = 'subject' | 'analyst';
export type SourceType = 'account' | 'search';
export type MemoryDocumentType =
  | 'thesis_status'
  | 'key_developments'
  | 'sentiment'
  | 'risks'
  | 'opportunities'
  | 'open_questions';

export interface Project {
  id: number;
  name: string;
  description: string | null;
  thesis: string;
  polling_interval_hours: number;
  status: ProjectStatus;
  last_polled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectAccount {
  id: number;
  project_id: number;
  username: string;
  account_type: AccountType;
  display_name: string | null;
  bio_snapshot: string | null;
  created_at: string;
}

export interface Content {
  id: number;
  project_id: number;
  source_type: SourceType;
  source_identifier: string;
  twitter_id: string;
  author_username: string;
  author_display_name: string | null;
  text: string;
  tweet_created_at: string | null;
  fetched_at: string;
  ai_relevance_score: number | null;
  ai_summary: string | null;
  engagement_metrics: {
    likes?: number;
    retweets?: number;
    replies?: number;
  } | null;
}

export interface ProjectMemory {
  id: number;
  project_id: number;
  document_type: MemoryDocumentType;
  content: string;
  version: number;
  synced_at: string;
}

export const MEMORY_DOCUMENT_TYPES: { type: MemoryDocumentType; label: string; description: string }[] = [
  { type: 'thesis_status', label: 'Thesis Status', description: 'Is the thesis still valid? What\'s changed?' },
  { type: 'key_developments', label: 'Key Developments', description: 'Major news, announcements, events' },
  { type: 'sentiment', label: 'Sentiment', description: 'Market/social sentiment trends' },
  { type: 'risks', label: 'Risks', description: 'Emerging risks to the thesis' },
  { type: 'opportunities', label: 'Opportunities', description: 'Potential catalysts or upside' },
  { type: 'open_questions', label: 'Open Questions', description: 'Ongoing uncertainties to monitor' },
];
