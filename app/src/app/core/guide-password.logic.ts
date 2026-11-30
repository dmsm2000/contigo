// A palavra-passe da conta do guia escreve-se curta e a app completa-a: o Supabase exige um tamanho mínimo, e assim
// a conta tem a palavra-passe comprida que ele pede, enquanto quem entra só escreve a palavra. Sem Angular nem rede.

/**
 * O que se envia ao Supabase quando se entra com a conta do guia: o que a pessoa escreveu (sem espaços e em minúsculas,
 * para "Amor " também servir) escrito duas vezes. Só se usa para a conta do guia.
 */
export function guidePassword(typed: string): string {
  const word = typed.trim().toLowerCase();
  return word + word;
}
