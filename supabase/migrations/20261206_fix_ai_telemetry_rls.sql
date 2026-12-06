-- ==============================================================================
-- Migration: Secure AI Telemetry RPC & RLS Policy for Student Usage Tracking
-- Jalankan file ini di Supabase Dashboard -> SQL Editor -> Run
-- ==============================================================================

-- 1. Policy agar user yang login (student & superadmin) dapat membaca/mencatat
--    key ai_telemetry_% saja tanpa bisa menyentuh konfigurasi sistem lainnya.
drop policy if exists "Authenticated can manage ai telemetry" on public.system_settings;
create policy "Authenticated can manage ai telemetry"
  on public.system_settings
  for all
  to authenticated
  using (key like 'ai_telemetry_%')
  with check (key like 'ai_telemetry_%');

-- 2. RPC Function atomik (security definer) agar increment counter request & token
--    bebas race condition sekaligus aman dari manipulasi key lain.
create or replace function public.record_ai_usage_telemetry(
  p_date text,
  p_model text,
  p_prompt_tokens integer default 0,
  p_candidates_tokens integer default 0,
  p_is_429 boolean default false
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key text;
  v_now text;
  v_existing jsonb;
  v_total_tokens integer;
  v_next jsonb;
begin
  if auth.uid() is null then
    return;
  end if;

  if p_date is null or p_date !~ '^\d{4}-\d{2}-\d{2}$' then
    return;
  end if;

  v_key := 'ai_telemetry_' || p_date;
  v_now := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_total_tokens := greatest(0, coalesce(p_prompt_tokens, 0)) + greatest(0, coalesce(p_candidates_tokens, 0));

  select value into v_existing
  from public.system_settings
  where key = v_key
  for update;

  if v_existing is null then
    v_next := jsonb_build_object(
      'date', p_date,
      'total_requests', 1,
      'total_prompt_tokens', greatest(0, coalesce(p_prompt_tokens, 0)),
      'total_candidates_tokens', greatest(0, coalesce(p_candidates_tokens, 0)),
      'total_tokens', v_total_tokens,
      'last_model_used', coalesce(nullif(trim(p_model), ''), 'gemini-3.6-flash'),
      'last_request_at', v_now,
      'error_429_count', case when p_is_429 then 1 else 0 end
    );

    insert into public.system_settings (key, value, updated_at)
    values (v_key, v_next, now())
    on conflict (key) do update
      set value = excluded.value,
          updated_at = now();
  else
    v_next := jsonb_build_object(
      'date', p_date,
      'total_requests', coalesce((v_existing->>'total_requests')::integer, 0) + 1,
      'total_prompt_tokens', coalesce((v_existing->>'total_prompt_tokens')::integer, 0) + greatest(0, coalesce(p_prompt_tokens, 0)),
      'total_candidates_tokens', coalesce((v_existing->>'total_candidates_tokens')::integer, 0) + greatest(0, coalesce(p_candidates_tokens, 0)),
      'total_tokens', coalesce((v_existing->>'total_tokens')::integer, 0) + v_total_tokens,
      'last_model_used', coalesce(nullif(trim(p_model), ''), v_existing->>'last_model_used', 'gemini-3.6-flash'),
      'last_request_at', v_now,
      'error_429_count', coalesce((v_existing->>'error_429_count')::integer, 0) + case when p_is_429 then 1 else 0 end
    );

    update public.system_settings
    set value = v_next,
        updated_at = now()
    where key = v_key;
  end if;
end;
$$;

grant execute on function public.record_ai_usage_telemetry to authenticated;
grant execute on function public.record_ai_usage_telemetry to service_role;
