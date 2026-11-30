-- O conteúdo do puzzle do guia: EXEMPLO com respostas inventadas.
-- Copia este ficheiro para supabase/guide-content.local.sql (os ficheiros *.local.sql não vão para o repositório),
-- troca as perguntas, respostas e textos pelos teus, e corre-o no Supabase > SQL Editor. Seguro de correr mais de uma vez:
-- volta a escrever os passos. As respostas vivem só na base de dados.
--
-- Tipos de passo (kind):
--   photo      foto que fica mais nítida a cada erro + resposta escrita   (payload: {"image": "foto1.jpg"} no bucket "guide")
--   text       resposta escrita                                            (answer: ["resposta", "outra aceite"])
--              com payload {"input": "counter"}: um girassol que ganha pétalas com + e − (a resposta é o número)
--   choice     escolher uma de várias opções                               (payload: {"options": ["A","B","C"]}; answer: ["B"])
--   safe       código de dígitos                                           (payload: {"digits": 4}; answer: "1234")
--   order      cartões por ordem                                           (payload: {"cards": [{"id":"a","text":"…"}]}; answer: ["b","a","c"])
--   hold       dedo pousado e mantido, e o texto aparece                   (payload: {"message": "…", "seconds": 8})
--   word       a palavra que as letras acesas pedem                        (answer: ["sempre"]; payload: {"reveal": "Texto que aparece ao acertar"}; com {"input": "tiles"} monta-se com as letras)
--   song       uma música do Spotify (moldura com o leitor)                (payload: {"spotify": "código ou endereço da música", "button": "…"})
--   tap        um toque para continuar                                     (payload: {"button": "…", "style": "plain|dim|glow", "word": "SEMPRE"})
--              plain com {"lines": ["…", "…"]}: frases que aparecem uma a uma (uma introdução); dim com {"visual": "waves"}: ondas
--   celebrate  o fim (animação e a tua mensagem)                           (payload: {"counter": {"label": "Dia", "to": 1}} mostra "Dia 01"; ou {"headline": "…", "message": "…"})
-- "letter" é a letra que se acende ao resolver o passo. "hints": [{"after": 2, "text": "…"}] é a pista a partir de N erros.
-- Respostas: sem acentos, maiúsculas nem pontuação importam (ver guide_norm).

delete from public.guide_steps;

insert into public.guide_steps (position, kind, title, prompt, payload, answer, letter, hints) values
(1, 'photo', 'Onde foi?', 'Esta foto está a esconder um sítio. Onde foi?', '{"image": "foto1.jpg"}', '["exemplo"]', 'S',
  '[{"after": 2, "text": "Pista de exemplo."}]'),
(2, 'text', 'Conta comigo', 'Quantas pétalas tem cada girassol de Lego?', '{"input": "counter"}', '["9"]', 'E',
  '[{"after": 2, "text": "Conta-as devagar."}]'),
(3, 'text', 'Adivinha', 'Uma adivinha de exemplo. A resposta é "teste".', '{}', '["teste"]', 'M', '[]'),
(4, 'safe', 'O cofre', 'Quatro dígitos feitos com o que já descobriste.', '{"digits": 4}', '"1234"', 'P',
  '[{"after": 3, "text": "Pensa nos números que já apareceram."}]'),
(5, 'order', 'A nossa história', 'Põe os momentos por ordem.', '{"cards": [{"id": "c", "text": "Terceiro momento"}, {"id": "a", "text": "Primeiro momento"}, {"id": "b", "text": "Segundo momento"}]}', '["a","b","c"]', 'R', '[]'),
(6, 'hold', 'Fica', 'Pousa o dedo no girassol e não largues.', '{"message": "Uma mensagem de exemplo, palavra a palavra, enquanto o dedo estiver aqui.", "seconds": 6}', null, 'E', '[]'),
(7, 'word', 'A palavra', 'Junta as letras que descobriste. Toca nelas pela ordem certa.', '{}', '["sempre"]', null,
  '[{"after": 2, "text": "Está no email."}]'),
(8, 'tap', 'Senta-te', 'Senta-te no meio das pernas dele, de costas para ele.', '{"button": "Já estou", "style": "dim"}', null, null, '[]'),
(9, 'tap', 'Ouve', 'Fecha os olhos e ouve.', '{"button": "Quando ele acabar, toca aqui", "style": "dim", "visual": "waves"}', null, null, '[]'),
(10, 'tap', 'Vira-te', '', '{"style": "glow", "word": "SEMPRE"}', null, null, '[]'),
(11, 'celebrate', '', '', '{"message": "A tua mensagem final, escrita por ti."}', null, null, '[]');

-- O código para saltar um passo se algo correr mal (carrega 3 segundos na fila de letras e escreve-o). Escolhe um só teu.
insert into public.guide_settings (key, value) values ('skip_code', '0000')
on conflict (key) do update set value = excluded.value;

-- Para voltar ao princípio (ensaio): troca o email pelo da conta do guia e corre só esta linha.
-- update public.guide_progress set step = 1, fails = 0 where user_id = (select id from auth.users where email = 'EMAIL-DA-CONTA');
