-- O5-C: a separate monthly allowance for cloud-generated flashcard drafts, so small batches never use up the
-- "study kit" allowance. One draft credit is one batch of up to 10 flashcard drafts.
-- Decided 2026-11-14 (provisional, easy to change in one row each): free 10 credits a month, pro 200.
-- Additive: one new resource value, one new plan column, two default values, and two functions replaced so that they
-- know the new resource. Nothing else about the existing allowances, tables or data changes.
-- Run this file on its own and commit it before running supabase/tests/cloud_draft_allowance_test.sql: a new enum value
-- cannot be used in the same transaction that adds it.

alter type public.usage_resource add value if not exists 'draft';

alter table public.plan_entitlements
  add column if not exists draft_limit integer not null default 10 check (draft_limit > 0);

update public.plan_entitlements
   set draft_limit = 200
 where plan_type = 'pro' and draft_limit = 10;

-- The only change to reservation is the added `draft` limit; without it the new resource would fall through to the
-- daily chat limit. The monthly window already applies to any resource that is not chat or pages.
create or replace function private.reserve_usage(
  p_user_id uuid,
  p_resource public.usage_resource,
  p_units integer,
  p_mutation_key text,
  p_related_id uuid default null,
  p_metadata jsonb default '{}'::jsonb
) returns public.usage_ledger
language plpgsql security definer set search_path = '' as $$
declare
  v_profile public.profiles%rowtype;
  v_entitlement public.plan_entitlements%rowtype;
  v_window record;
  v_limit integer;
  v_used integer;
  v_existing public.usage_ledger%rowtype;
  v_row public.usage_ledger%rowtype;
begin
  if p_units <= 0 or length(trim(p_mutation_key)) < 8 then
    raise exception 'INVALID_USAGE_RESERVATION' using errcode = '22023';
  end if;

  select * into v_profile from public.profiles where id = p_user_id for update;
  if v_profile.id is null then raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0002'; end if;

  select * into v_existing from public.usage_ledger
   where user_id = p_user_id and resource = p_resource and mutation_key = p_mutation_key;
  if v_existing.id is not null then return v_existing; end if;

  select * into v_entitlement from public.plan_entitlements
   where plan_type = case when v_profile.plan_type = 'pro' then 'pro' else 'free' end;
  select * into v_window from private.usage_window(p_resource, v_profile.timezone);
  v_limit := case p_resource
    when 'generation' then v_entitlement.generation_limit
    when 'pages' then v_entitlement.page_limit
    when 'draft' then v_entitlement.draft_limit
    else v_entitlement.chat_message_limit end;

  update public.usage_ledger set state = 'EXPIRED', expired_at = now()
   where user_id = p_user_id and resource = p_resource and state = 'RESERVED'
     and window_ends_at <= now();

  select coalesce(sum(units), 0)::integer into v_used from public.usage_ledger
   where user_id = p_user_id and resource = p_resource
     and state in ('RESERVED', 'CONSUMED')
     and window_started_at = v_window.window_start;
  if v_used + p_units > v_limit then
    raise exception 'USAGE_LIMIT_EXCEEDED:%:%:%', p_resource, v_used, v_limit using errcode = 'P0001';
  end if;

  insert into public.usage_ledger (
    user_id, resource, units, mutation_key, related_id,
    window_started_at, window_ends_at, metadata
  ) values (
    p_user_id, p_resource, p_units, p_mutation_key, p_related_id,
    v_window.window_start, v_window.window_end, coalesce(p_metadata, '{}'::jsonb)
  ) returning * into v_row;
  return v_row;
end $$;

create or replace function public.get_usage_summary(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_profile public.profiles%rowtype; v_e public.plan_entitlements%rowtype;
  v_g record; v_p record; v_c record; v_d record; v_gu int; v_gr int; v_pu int; v_pr int; v_cu int; v_cr int; v_du int; v_dr int;
begin
  select * into v_profile from public.profiles where id = p_user_id;
  if v_profile.id is null then raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0002'; end if;
  select * into v_e from public.plan_entitlements where plan_type = case when v_profile.plan_type='pro' then 'pro' else 'free' end;
  select * into v_g from private.usage_window('generation', v_profile.timezone);
  select * into v_p from private.usage_window('pages', v_profile.timezone);
  select * into v_c from private.usage_window('chat_message', v_profile.timezone);
  select * into v_d from private.usage_window('draft', v_profile.timezone);
  select coalesce(sum(units) filter (where state='CONSUMED'),0)::int,
         coalesce(sum(units) filter (where state='RESERVED'),0)::int into v_gu,v_gr
    from public.usage_ledger where user_id=p_user_id and resource='generation' and window_started_at=v_g.window_start;
  select coalesce(sum(units) filter (where state='CONSUMED'),0)::int,
         coalesce(sum(units) filter (where state='RESERVED'),0)::int into v_pu,v_pr
    from public.usage_ledger where user_id=p_user_id and resource='pages' and window_started_at=v_p.window_start;
  select coalesce(sum(units) filter (where state='CONSUMED'),0)::int,
         coalesce(sum(units) filter (where state='RESERVED'),0)::int into v_cu,v_cr
    from public.usage_ledger where user_id=p_user_id and resource='chat_message' and window_started_at=v_c.window_start;
  select coalesce(sum(units) filter (where state='CONSUMED'),0)::int,
         coalesce(sum(units) filter (where state='RESERVED'),0)::int into v_du,v_dr
    from public.usage_ledger where user_id=p_user_id and resource='draft' and window_started_at=v_d.window_start;
  return jsonb_build_object(
    'planType',v_e.plan_type,'timezone',v_profile.timezone,
    'maxFileBytes',v_e.max_file_bytes,'maxPagesPerDocument',v_e.max_pages_per_document,
    'generation',jsonb_build_object('limit',v_e.generation_limit,'consumed',v_gu,'reserved',v_gr,'remaining',greatest(v_e.generation_limit-v_gu-v_gr,0),'resetsAt',v_g.window_end),
    'pages',jsonb_build_object('limit',v_e.page_limit,'consumed',v_pu,'reserved',v_pr,'remaining',greatest(v_e.page_limit-v_pu-v_pr,0),'resetsAt',v_p.window_end),
    'chatMessages',jsonb_build_object('limit',v_e.chat_message_limit,'consumed',v_cu,'reserved',v_cr,'remaining',greatest(v_e.chat_message_limit-v_cu-v_cr,0),'resetsAt',v_c.window_end),
    'drafts',jsonb_build_object('limit',v_e.draft_limit,'consumed',v_du,'reserved',v_dr,'remaining',greatest(v_e.draft_limit-v_du-v_dr,0),'resetsAt',v_d.window_end)
  );
end $$;
