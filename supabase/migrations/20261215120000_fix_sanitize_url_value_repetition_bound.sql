-- Postgres regular expressions reject repetition bounds above 255, so the
-- previous `[^[:space:]]{3,1000}` raised 2201B for every non-empty URL. Google
-- sign-up always supplies a profile picture, so handle_new_user failed and the
-- OAuth callback returned server_error. Check the length separately and keep
-- the accepted values and the 1,000-character cap unchanged.
create or replace function public.sanitize_url_value(input text)
returns text
language plpgsql
immutable
as $$
declare
  v_value text := public.sanitize_text_value(input);
  v_rest text;
begin
  if v_value is null or v_value = '' then
    return null;
  end if;

  if v_value !~* '^https?://[^[:space:]]+$' then
    return null;
  end if;

  v_rest := regexp_replace(v_value, '^https?://', '', 'i');

  if char_length(v_rest) not between 3 and 1000 then
    return null;
  end if;

  return substr(v_value, 1, 1000);
end;
$$;
