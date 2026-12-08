import 'server-only';
import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { DEFAULT_TZ } from '@/lib/format';
import type { Json } from '@/lib/supabase/database.types';
import type { ContactListRow, OpportunityListRow, Stage, TeamMemberLite } from './types';

export const getBusinessTimezone = cache(async (): Promise<string> => {
  const supabase = await createClient();
  const { data } = await supabase.from('business_settings').select('timezone').eq('id', 1).maybeSingle();
  return data?.timezone || DEFAULT_TZ;
});

/** Active team members (for assignment pickers). */
export const getActiveMembers = cache(async (): Promise<TeamMemberLite[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from('team_members').select('id, email, full_name, avatar_url').eq('status', 'active').order('full_name', { nullsFirst: false }).limit(100);
  return data ?? [];
});

/** All team members including revoked (for showing names on old records). */
export const getAllMembers = cache(async (): Promise<TeamMemberLite[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from('team_members').select('id, email, full_name, avatar_url').limit(200);
  return data ?? [];
});

export const getStages = cache(async (): Promise<Stage[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from('pipeline_stages').select('id, name, color, position, is_initial').is('archived_at', null).order('position').limit(100);
  return data ?? [];
});

export const getSources = cache(async (): Promise<string[]> => {
  const supabase = await createClient();
  const { data } = await supabase.rpc('crm_sources');
  return (data as string[] | null) ?? [];
});

export type ContactPageParams = {
  q?: string;
  source?: string;
  assigned?: string;
  hasOpen?: boolean;
  archived?: boolean;
  needsReview?: boolean;
  sort?: 'name' | 'created' | 'activity';
  dir?: 'asc' | 'desc';
  limit: number;
  offset: number;
};

export async function fetchContactsPage(p: ContactPageParams): Promise<{ rows: ContactListRow[]; total: number; error?: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('crm_contacts_page', { p: p as unknown as Json });
  if (error) return { rows: [], total: 0, error: error.message };
  const r = data as unknown as { rows: ContactListRow[]; total: number };
  return { rows: r.rows ?? [], total: r.total ?? 0 };
}

export type OpportunityPageParams = {
  q?: string;
  stageId?: string;
  statuses?: string[];
  assigned?: string;
  source?: string;
  from?: string;
  to?: string;
  sort?: 'position' | 'created' | 'value' | 'activity' | 'name';
  dir?: 'asc' | 'desc';
  limit: number;
  offset: number;
};

export type OpportunityPage = {
  rows: OpportunityListRow[];
  total: number;
  stages: Record<string, { count: number; valueCents: number }>;
  error?: string;
};

export async function fetchOpportunitiesPage(p: OpportunityPageParams): Promise<OpportunityPage> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('crm_opportunities_page', { p: p as unknown as Json });
  if (error) return { rows: [], total: 0, stages: {}, error: error.message };
  const r = data as unknown as OpportunityPage;
  return { rows: r.rows ?? [], total: r.total ?? 0, stages: r.stages ?? {} };
}

/** Read a single string search param. */
export function sp(params: Record<string, string | string[] | undefined>, key: string): string | undefined {
  const v = params[key];
  const s = Array.isArray(v) ? v[0] : v;
  return s && s.trim() !== '' ? s : undefined;
}
