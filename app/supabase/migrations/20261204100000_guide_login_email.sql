-- Diz se um email é o da conta do guia. O ecrã de entrada precisa disto antes de entrar: a palavra-passe do guia
-- escreve-se curta e a app completa-a (o Supabase exige um tamanho mínimo), e só pode fazê-lo para esta conta.

create function public.is_guide_email(p_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.guide_accounts g
    join auth.users u on u.id = g.user_id
    where lower(u.email) = lower(btrim(p_email))
  );
$$;

revoke execute on function public.is_guide_email(text) from public;
grant execute on function public.is_guide_email(text) to anon, authenticated;
