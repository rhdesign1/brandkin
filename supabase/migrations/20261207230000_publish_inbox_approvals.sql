-- One transactional publish for a batch of inbox approvals.
-- Each row still goes through publish_inbox_approval, so the explicit
-- approval check and the ads_require_explicit_approval trigger stay in place.

create or replace function public.publish_inbox_approvals(
  approvals jsonb,
  approver text,
  note text
) returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  item jsonb;
  published integer := 0;
begin
  if approver is null or btrim(approver) = '' then
    raise exception 'Sign in is required to publish an ad';
  end if;
  if approvals is null or jsonb_typeof(approvals) <> 'array' then
    raise exception 'Approvals must be an array';
  end if;

  for item in select value from jsonb_array_elements(approvals)
  loop
    perform public.publish_inbox_approval(
      (item->>'candidate_id')::uuid,
      coalesce(item->'ad', '{}'::jsonb),
      approver,
      note
    );
    published := published + 1;
  end loop;

  return published;
end;
$$;

revoke all on function public.publish_inbox_approvals(jsonb, text, text) from public, anon, authenticated;
grant execute on function public.publish_inbox_approvals(jsonb, text, text) to service_role;
