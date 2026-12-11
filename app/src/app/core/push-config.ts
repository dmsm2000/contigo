/** A chave PÚBLICA das notificações (VAPID). Pode estar aqui: serve só para o telemóvel se registar. A privada fica nos segredos do Supabase. */
export const VAPID_PUBLIC_KEY = 'BDEoUSP0ElhhWQm8XM7nbN9jQcS_FMU_aYhv6_ier-qJQkUcXf8xnhP0kKM622HDAMlwN5fZAZsBgU3749m2VXM';

export const PUSH_TOPICS = ['vouchers', 'meetings', 'expenses', 'trips', 'ideas', 'thoughts', 'moments', 'journeys', 'tasks', 'countdown'] as const;
export type PushTopic = (typeof PUSH_TOPICS)[number];
