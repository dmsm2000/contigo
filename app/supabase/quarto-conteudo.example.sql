-- O conteúdo do modo Quarto (versão 2). EXEMPLO. O verdadeiro está em supabase/manual/quarto-conteudo.local.sql, que
-- não vai para o GitHub. Corre no Supabase > SQL Editor > Run, depois do quarto-v2.sql. Seguro de correr mais de uma vez.
-- game: truth (verdade) · dare (consequência) · dice_action · dice_place (zona) · dice_position · penalty (o preço de passar)
-- level: 1 suave · 2 picante · 3 ousado · mode: both · together (só juntos) · far (só à distância)
-- seconds: um tempo para cumprir (só nas consequências) · note: a explicação de uma posição

update public.intimate_prompts set active = false where author is null and game <> 'ynm';

insert into public.intimate_prompts (game, level, position, mode, seconds, text_pt, text_es, text_en, note_pt, note_es, note_en) values
('truth', 1, 1, 'both', null, 'Uma verdade de exemplo?', '¿Una verdad de ejemplo?', 'An example truth?', null, null, null),
('dare', 1, 1, 'both', 30, 'Uma consequência de exemplo.', 'Un reto de ejemplo.', 'An example dare.', null, null, null),
('dice_action', 1, 1, 'both', null, 'Acariciar', 'Acariciar', 'Caress', null, null, null),
('dice_place', 1, 1, 'both', null, 'as mãos', 'las manos', 'the hands', null, null, null),
('dice_position', 1, 1, 'together', null, 'Posição', 'Postura', 'Position', 'Uma explicação curta.', 'Una explicación corta.', 'A short explanation.'),
('penalty', 1, 1, 'both', null, 'Um castigo de exemplo.', 'Un castigo de ejemplo.', 'An example forfeit.', null, null, null)
on conflict (game, text_pt) do update
  set level = excluded.level, position = excluded.position, mode = excluded.mode, seconds = excluded.seconds,
      text_es = excluded.text_es, text_en = excluded.text_en,
      note_pt = excluded.note_pt, note_es = excluded.note_es, note_en = excluded.note_en, active = true;
