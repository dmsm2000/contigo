-- As pistas do ecrã de entrada da conta do guia: aparecem por cima da palavra-passe quando se escreve o email do guia,
-- e a seguinte chega depois de algumas tentativas falhadas. Ficam na base de dados (e não no código) e só se veem
-- para o email do guia: a função devolve nada para qualquer outro.

create table public.guide_login_hints (
  -- A pista aparece a partir deste número de tentativas falhadas (0 = logo ao escrever o email).
  min_fails smallint primary key check (min_fails >= 0),
  text text not null check (char_length(text) between 1 and 200)
);

-- Ninguém a lê diretamente: só a função abaixo.
alter table public.guide_login_hints enable row level security;

insert into public.guide_login_hints (min_fails, text) values
  (0, 'O que sentes por mim? (1 palavra)'),
  (2, 'Pensa no próximo nível...')
on conflict (min_fails) do update set text = excluded.text;

create function public.guide_login_hint(p_email text, p_fails integer)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select h.text
  from public.guide_login_hints h
  where exists (
      select 1
      from public.guide_accounts g
      join auth.users u on u.id = g.user_id
      where lower(u.email) = lower(btrim(p_email))
    )
    and h.min_fails <= greatest(coalesce(p_fails, 0), 0)
  order by h.min_fails desc
  limit 1;
$$;

-- Chama-se antes de entrar, por isso também o anónimo.
revoke execute on function public.guide_login_hint(text, integer) from public;
grant execute on function public.guide_login_hint(text, integer) to anon, authenticated;
