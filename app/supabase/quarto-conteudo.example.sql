-- O conteúdo do modo Quarto: as perguntas do "Sim, Não, Talvez". EXEMPLO. Copia para supabase/manual/quarto-conteudo.local.sql (não vai para o GitHub) e escreve as tuas.
-- Corre no Supabase > SQL Editor > Run, depois do quarto.sql. Seguro de correr mais de uma vez: atualiza as que já
-- existem (pelo texto em português) e junta as novas, sem mexer nas respostas.
-- level: 1 suave · 2 picante · 3 ousado. Para tirar uma pergunta sem perder respostas: active = false.

insert into public.intimate_prompts (level, position, text_pt, text_es, text_en) values
(1, 1, 'Uma massagem, sem pressa', 'Un masaje, sin prisa', 'A massage, no rush'),
(2, 2, 'Pergunta de exemplo', 'Pregunta de ejemplo', 'Example question')
on conflict (game, text_pt) do update
  set level = excluded.level, position = excluded.position, text_es = excluded.text_es, text_en = excluded.text_en, active = true;
