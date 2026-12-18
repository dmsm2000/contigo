-- O conteúdo do modo Quarto: as perguntas do "Sim, Não, Talvez". EXEMPLO. Copia para supabase/manual/quarto-conteudo.local.sql (não vai para o GitHub) e escreve as tuas.
-- Corre no Supabase > SQL Editor > Run, depois do quarto.sql. Seguro de correr mais de uma vez: atualiza as que já
-- existem (pelo texto em português) e junta as novas, sem mexer nas respostas.
-- level: 1 suave · 2 picante · 3 ousado. Para tirar uma pergunta sem perder respostas: active = false.

insert into public.intimate_prompts (level, position, text_pt, text_es, text_en) values
(1, 1, 'Uma massagem, sem pressa', 'Un masaje, sin prisa', 'A massage, no rush'),
(2, 2, 'Pergunta de exemplo', 'Pregunta de ejemplo', 'Example question')
on conflict (game, text_pt) do update
  set level = excluded.level, position = excluded.position, text_es = excluded.text_es, text_en = excluded.text_en, active = true;

-- Fase 2 (game: truth, dare, dice_action, dice_place):
insert into public.intimate_prompts (game, level, position, text_pt, text_es, text_en) values
('truth', 1, 1, 'Uma verdade de exemplo?', '¿Una verdad de ejemplo?', 'An example truth?'),
('dare', 1, 1, 'Um desafio de exemplo.', 'Un reto de ejemplo.', 'An example dare.'),
('dice_action', 1, 1, 'Beijar', 'Besar', 'Kiss'),
('dice_place', 1, 1, 'as mãos', 'las manos', 'the hands')
on conflict (game, text_pt) do update
  set level = excluded.level, position = excluded.position, text_es = excluded.text_es, text_en = excluded.text_en, active = true;
