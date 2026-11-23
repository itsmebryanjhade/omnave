-- Permit exact network retries after completion without allowing new review events.
create or replace function private.record_flashcard_review_event(
  p_session_id uuid, p_card_id uuid, p_rating text, p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_session public.flashcard_review_sessions%rowtype;
  v_card public.manual_flashcards%rowtype;
  v_event public.flashcard_review_events%rowtype;
begin
  if v_user_id is null then raise exception 'UNAUTHENTICATED' using errcode = '28000'; end if;
  if p_rating is null or p_rating not in ('again', 'hard', 'good', 'easy') then
    raise exception 'INVALID_FLASHCARD_RATING' using errcode = '22023';
  end if;
  select * into v_session from public.flashcard_review_sessions s
  where s.id = p_session_id and s.user_id = v_user_id for update;
  if not found then raise exception 'FLASHCARD_SESSION_NOT_FOUND' using errcode = 'P0002'; end if;

  select * into v_event from public.flashcard_review_events e
  where e.session_id = p_session_id and e.user_id = v_user_id and e.idempotency_key = p_idempotency_key;
  if found then
    if v_event.card_id is distinct from p_card_id or v_event.rating is distinct from p_rating then
      raise exception 'IDEMPOTENCY_KEY_REUSED' using errcode = 'P0001';
    end if;
    return pg_catalog.to_jsonb(v_event);
  end if;

  if v_session.completed_at is not null then
    raise exception 'FLASHCARD_SESSION_COMPLETED' using errcode = 'P0001';
  end if;
  select * into v_card from public.manual_flashcards c
  where c.id = p_card_id and c.set_id = v_session.set_id and c.user_id = v_user_id;
  if not found then raise exception 'FLASHCARD_NOT_FOUND' using errcode = 'P0002'; end if;

  insert into public.flashcard_review_events (
    session_id, set_id, card_id, user_id, idempotency_key, rating, front_snapshot, back_snapshot
  ) values (
    p_session_id, v_session.set_id, v_card.id, v_user_id, p_idempotency_key, p_rating, v_card.front, v_card.back
  ) returning * into v_event;
  return pg_catalog.to_jsonb(v_event);
end;
$$;
