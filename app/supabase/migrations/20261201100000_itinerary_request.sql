-- O roteiro passa a ser editável e a lembrar-se do pedido: o ritmo e o que os dois querem da viagem ficam guardados,
-- para se pedir alterações ao chat sem os escrever outra vez. O rascunho passa a ser uma "proposta" de nova versão.

alter table public.trip_itineraries
  add column if not exists pace text check (pace in ('relaxed', 'balanced', 'packed')),
  add column if not exists wants text check (char_length(wants) <= 1500);
