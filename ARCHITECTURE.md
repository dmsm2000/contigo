# Contigo · proposta técnica

**Rascunho v0.1 (13 nov 2026)** · liga a [VISION.md](VISION.md)

Tudo aqui é `[proposta]` até dizermos que sim. O objetivo é a solução mais simples que cumpre a visão, a custo zero ou quase, para duas pessoas.

---

## 1. O que a visão obriga

- **PWA instalável** (iPhone e Android), privada, com 2 contas.
- **Funciona sem rede** em viagem: registar despesas, notas e fotos e sincronizar depois.
- **Fotos** das viagens guardadas com segurança.
- **Mapa** com pins e pesquisa de sítios.
- **Três línguas**, escolhida por pessoa (português por defeito).
- **Datas e horas** entre o Porto e Madrid.
- **Custo perto de zero:** dois utilizadores, uso baixo.
- **Mobile primeiro e bom no computador:** um só código, com layouts diferentes por tamanho de ecrã.

## 2. Stack proposta

| Camada | Escolha | Porquê |
|---|---|---|
| App | Angular + TypeScript, como SPA | Escolha tua. É privada e fica atrás de login, por isso não precisa de renderização no servidor. Signals e RxJS para o estado. |
| PWA | @angular/pwa (service worker do Angular) | Instalação no ecrã inicial e cache da app para abrir sem rede. |
| Cache e fila local | Dexie (sobre IndexedDB) | Guarda os dados lidos e a fila de escritas do modo offline. O service worker trata da app, não dos dados. |
| Dados | Supabase (Postgres) | Os dados são relacionais (viagens, sítios, despesas, disponibilidade) e há regras de acesso por linha. |
| Login | Supabase Auth, só por convite | Sem registo público: duas contas, com um link de convite para ela. |
| Fotos | Supabase Storage (bucket privado) | Já vem com o Supabase. |
| Tempo real | Supabase Realtime | Cada um vê o que o outro marcou. |
| Mapa | MapLibre GL com os estilos gratuitos do CARTO (um claro e um escuro) | Sem chave nem custo por visita, e o estilo troca com o modo claro/escuro. Os pins são botões criados à mão. O worker do MapLibre é copiado para `maplibre/` pelo `angular.json`, e o endereço dele é calculado a partir da base da app (no GitHub Pages é uma subpasta). A pesquisa de sítios é o Photon (ver mais abaixo). `[feito]` |
| Línguas | Transloco | Troca de língua em tempo real, por pessoa. O i18n embutido do Angular gera uma versão da app por língua, o que não serve para cada um escolher a sua. Português por defeito, espanhol e inglês em ficheiros à parte. |
| Componentes | Ionic, com tema próprio | Traz o painel que sobe a vários níveis (o overview do ecrã inicial, com o mapa por trás), separadores, gestos e transições de app. O aspeto vem do tema (as cores do coco e a Fredoka). O mapa, o calendário de disponibilidade e a cerimónia do sorteio são componentes nossos. |
| Alojamento | GitHub Pages, para já | É o mais simples: o deploy faz-se com o GitHub Actions. Cada página precisa de um `404.html` igual ao `index.html`, para os links diretos (como o convite para ela) não darem erro. Pode passar para a Vercel mais tarde sem mexer na app. |
| Código | GitHub | Ligado ao deploy do Pages. |

**Layout responsivo** (mobile primeiro, e bom no computador) `[confirmado]`

- **Um só código.** Desenha-se primeiro para o telemóvel e acrescentam-se layouts a partir de cerca de 768 px (tablet) e 1024 px (computador).
- **Navegação:** separadores em baixo no telemóvel, e menu lateral fixo (o *split pane* do Ionic) no computador.
- **Ecrã inicial:** no telemóvel, o mapa ocupa tudo e o painel de overview sobe por baixo. No computador, o painel é uma coluna fixa à esquerda, com o mapa ao lado. `[proposta]`
- **Disponibilidade:** um mês de cada vez no telemóvel, com deslize entre meses. No computador, vários meses lado a lado.
- **Formulários e fotos:** no telemóvel ocupam o ecrã (a despesa rápida com teclado numérico). No computador abrem em janelas, e a galeria usa uma grelha maior.
- **Rato e teclado:** estados de hover, foco visível e navegação por Tab, além do toque. Alvos de toque de pelo menos 44 px.
- **Teste:** cada funcionalidade só fica pronta depois de vista nos dois tamanhos, por exemplo 390 px e 1280 px.
- A PWA também se instala no computador (Chrome e Edge).
- O Ionic dá a base, mas é pensado para o telemóvel: os layouts de computador (coluna lateral, janelas, grelhas) desenhamo-los nós.

**Tema e modo escuro** `[proposta]`

- As cores, letras e raios de [DESIGN.md](DESIGN.md) passam a variáveis CSS do tema do Ionic, com um conjunto para claro e outro para escuro.
- O modo escuro segue o sistema por defeito e pode ser forçado nas definições, ficando guardado no perfil.
- As letras (Fredoka e Inter) vão dentro da app, em vez de virem da internet, para funcionar sem rede.
- A barra de baixo é a barra de separadores do Ionic com um botão central feito à medida. O sorteio e o dia de viagem abrem em ecrã inteiro, sem barra.
- Com a barra de baixo não há menu lateral: o deslizar do lado esquerdo está desligado (`swipeGesture` do `ion-menu`), e o menu só existe no computador, fixo.
- A barra de baixo tem 64 px mais a margem segura do iPhone. Como o Ionic a põe em `content-box`, a altura não inclui essa margem (senão contava-a duas vezes e o **+** deixava de sair para fora da barra).
- **Barra de estado do iPhone (app instalada):** `apple-mobile-web-app-status-bar-style` é `black-translucent`. A página desenha por baixo das horas e uma faixa da cor do tema (`.ct-status-band`, dentro do `ion-app`) cobre essa zona, por baixo dos menus e modais do Ionic. Com `default` ou `black` a barra ficava branca no tema escuro. O iOS guarda este valor quando se instala a app: para uma mudança aqui chegar ao telemóvel, é preciso tirar a app do ecrã principal e voltar a pô-la.
- **Carregamento sem saltos:** tudo o que vem do servidor tem um estado de espera com a forma do que vai chegar (`.ct-skeleton`, o brilho a correr, em `styles.scss`; usa-se no Início, nas Viagens, nas Datas, em Nós, na Por ir e nas Ideias). As fotos usam `app-photo-img`: brilho, depois a miniatura desfocada e, quando chega, a foto grande com um fade. `PhotosService.warm()` pede os links e põe na cache as fotos que vêm a seguir; as histórias e o visualizador chamam-no para as próximas, e as histórias só deixam o tempo correr depois de a foto grande carregar. Regra para ecrãs novos: nunca mostrar "vazio" ou "zero" antes de o serviço ter `loaded()`.
- **Mapa:** o mapa enquadra sempre os pins e as duas casas. Os nomes por baixo dos pins escondem-se quando tapariam outro pin ou outro nome (`visibleLabels` em `map.logic.ts`; primeiro as casas, depois os visitados, depois os por ir) e recalculam-se ao mexer no mapa. Pins a menos de 44 px uns dos outros juntam-se num círculo com o número (`clusterPoints`); tocar nele aproxima o mapa até se separarem. Para juntar coisas ao mapa usa-se o **+** da barra, não há um botão próprio no mapa.

## 3. Offline e sincronização

- **A app:** o service worker do Angular guarda-a em cache, e abre sem rede.
- **Leituras:** cache local do mapa, da viagem atual e da disponibilidade.
- **Escritas:** uma fila local (Dexie, sobre IndexedDB) guarda despesas, notas e marcações de disponibilidade e envia-as quando volta a rede, sem perder nada.
- **Fotos:** comprimidas no telemóvel (cerca de 1600 px e 300 KB), ficam na fila e sobem quando há rede. No iPhone o envio com a app fechada não é fiável, por isso sobem quando a app abre ou volta a ter rede.
- **Conflitos:** raramente editam o mesmo registo ao mesmo tempo. Regra simples: a última escrita ganha, e cada registo guarda quem o escreveu e quando.

## 4. Dados (entidades principais)

- **Perfis (2):** nome, língua e tema (já feito). O perfil cria-se sozinho quando se cria a conta; o nome vem dos metadados da conta (nas contas locais) ou fica vazio (nas contas criadas no painel do Supabase), e cada pessoa escreve o seu em **Nós**. Falta o fuso horário.
- **Sítios** (`places`, já feito): nome, região, país, coordenadas e identificador do OpenStreetMap (evita sítios repetidos), mais, para a wishlist, o link, a nota "porque quero ir" e a duração mínima (um dia, fim-de-semana ou vários dias). Um sítio visitado é simplesmente um sítio com viagens; só se apaga quando já não tem nenhuma nem desejos (a base de dados recusa apagá-lo se tiver, e a app tenta apagar o que ficou órfão).
- **Desejos** (`place_wishes`, já feito): o desejo de 1 a 3 estrelas de cada pessoa por sítio. Um sítio está na wishlist ("Por ir") quando tem pelo menos um desejo; tirar as suas estrelas só o tira da lista quando a outra pessoa também não lhe deu estrelas. O peso no sorteio é a soma das estrelas.
- **Sugestões** (já feito, sem base de dados): uma lista curada à mão no código (`core/suggestions.ts`, cerca de 55 sítios à volta do Porto e de Madrid), sem custos nem pedidos a serviços de fora. Ficam de fora as que já foram visitadas ou já estão na wishlist (mesmo nome ou a menos de 6 km). Entram na rotação do sorteio com uma fatia própria (25% por defeito, independente do tamanho da wishlist) e um interruptor que se guarda no dispositivo (`contigo.surprises`). A lógica pura (`buildPool`, `pick`) está em `core/wishlist.logic.ts`, com testes; falta só ligá-la ao ecrã do sorteio.
- **Sorteio** (já feito): o resultado guarda-se como uma viagem com estado `drawn` (as datas são as da janela escolhida, ou, sem janela, o mês seguinte só com o mês) e `draw_entry`, que diz de onde saiu (`wish:<id do sítio>` ou `suggestion:<id>`). Se saiu uma sugestão, o sítio cria-se nessa altura. Só pode haver uma viagem sorteada por acontecer: enquanto existir, o sorteio mostra-a em vez de sortear. Os vetos (`draw_vetoes`) têm a chave (pessoa, mês), por isso a base de dados garante um por pessoa e por mês, e não se desfazem nem se mudam. Usar o veto apaga a viagem sorteada e tira a opção do sorteio até ao mês seguinte (uma sugestão vetada que entretanto foi para a wishlist também fica de fora, e vice-versa). Só as viagens `past` e `closed` contam como memórias, sítios visitados e pins de "já fomos". A cerimónia (a roleta de nomes e os confetes) respeita "reduzir movimento". Ainda não entra o teto de gastos, porque ainda não há custos estimados por sítio.
- **Viagens** (`trips`, já feito para as viagens passadas): sítio, estado (passada, sorteada, preparada, em curso ou fechada), datas (com a precisão: só o mês ou o dia), "fomos os dois?", "voltávamos?" (sim, talvez, não), custo total e nota. A capa vem das fotos (a primeira); falta juntar o teto com o ciclo mensal.
- **Pesquisa de sítios:** Photon (OpenStreetMap), gratuita e sem chave, chamada diretamente do browser. Filtra paragens e ruas, deixa sempre guardar só o nome, e a app mostra a atribuição "© OpenStreetMap contributors". Tem de poder fazer-se pesquisa mesmo se o serviço estiver em baixo.
- **Dias da viagem:** diário, com a nota e o melhor momento.
- **Fotos** (`trip_photos`, já feito para as viagens): viagem, autor, os dois caminhos no bucket (a foto e a miniatura), as medidas e uma legenda (até 200 caracteres). Só a legenda se muda depois de enviada (um gatilho recusa o resto) e qualquer um dos dois pode mudá-la ou apagar a foto. Apagar a viagem apaga os registos; os ficheiros apaga-os a app antes, porque a base de dados não chega ao bucket. Falta ligar as fotos a um dia da viagem (o diário) e a fila para enviar sem rede.
- **Despesas:** viagem, categoria, valor, data e nota.
- **Checklist:** o que queremos ver, fazer e comer, e se já foi feito.
- **Tipos de turno** (`shift_types`, já feito): a biblioteca de cada pessoa (nome, hora de início e de fim opcionais, cor). Cada tipo é "não posso viajar" (`busy`, com cor manhã, tarde ou intermédio) ou "posso viajar" (`free`, sempre verde). Folga, férias e indisponível são só atalhos que preenchem o formulário.
- **Disponibilidade** (`availability_days`, já feito): pessoa, dia (data local, sem fuso) e tipo de turno; um dia por pessoa. Apagar um tipo apaga as marcações que o usam (a app avisa quantas) e uma chave composta impede marcar um dia com o tipo de outra pessoa. Os dois veem tudo, cada um só mexe no seu.
- **Janelas em comum** (já feito, em `core/availability.logic.ts`, com testes): blocos de dias seguidos em que os dois marcaram um tipo "posso viajar". Os dias por marcar não contam como livres. Um dia é "um dia", dois são "fim de semana" e três ou mais "vários dias"; `fitsWindow` diz se um sítio com duração mínima cabe numa janela, para o sorteio usar. A app carrega 62 dias para trás e 430 para a frente (em páginas de 1000 linhas) e só deixa marcar até 12 meses à frente.
- **Definições:** dotação mensal por pessoa e moeda (euro).
- **Sorteios:** mês, candidatos, resultado e vetos usados.
- **Ideias** (`ideas`, já feito): texto (1 a 500 caracteres), autor e estado (`open` por ver, `planned` a fazer, `done` feita). Os dois leem tudo e qualquer um muda o estado; o texto só o muda quem o escreveu (um gatilho na base de dados recusa o resto) e só o autor apaga. É para o que lhes ocorrer, seja para a app ou para as viagens: é o que ela usa na apresentação para deixar ideias.

O **coco** calcula-se a partir das dotações e dos gastos das viagens, em vez de se guardar um saldo. Assim nunca fica desalinhada.

**Coqueiro, o mealheiro da casa (feito, por publicar):** tabelas `house_savings` (movimentos; negativo quando se tira) e `house_goal` (uma só linha), na migração `20261227100000`. O total é a soma dos movimentos e não entra nas contas do coco. Lógica em `core/house.logic.ts`.

**Despesas e coco (feito):** tabela `expenses` (viagem, autor, valor até 100 000 €, categoria `transport|stay|food|activities|other`, nota até 200 caracteres, dia do gasto; migração `20261114100000_expenses.sql`) e `profiles.monthly_allowance` (200 € por defeito; cada um muda a sua). Os dois leem, registam em seu nome, corrigem e apagam qualquer despesa; a viagem e o autor não mudam (gatilho). O coco é `coco()` em `core/expenses.logic.ts`: o que sobra de cada mês **já fechado** (as dotações dos dois menos o que se gastou nesse mês; se se gastou a mais, deixa um buraco) e passa para os meses seguintes. O mês de hoje não entra no coco: gasta-se da dotação deste mês mais o coco de trás ("para gastar este mês" = dotação + coco − gasto até agora). Conta desde o mês do primeiro gasto: antes disso vale 0, porque a app não sabe o que se passou. Ainda não há teto por viagem nem aviso ao passá-lo.

**Foto de perfil (feito):** `profiles.avatar_path` e o bucket privado `avatars` (só JPEG, até 1 MB; migração `20261114110000_avatars.sql`). Cada um só escreve na pasta com o seu id (`<id>/<instante>.jpg`, nome novo a cada troca para não haver cache velha); os dois leem. A app recorta o centro em quadrado de 320 px (`compressAvatar`), mostra-a por link temporário (`ProfileService.avatarUrl`) e o componente `app-avatar` cai para a inicial enquanto a foto não chega. `profiles.home` (`porto|madrid`, migração `20261114120000_profile_home.sql`) diz onde mora cada um, para o mapa pôr a foto na casa certa. Os marcadores do mapa que dependem de dados esperam pelo sinal `mapCreated` (o evento `load` do MapLibre pode nunca chegar).

**Quem mexeu e quando (feito):** viagens, despesas e ideias guardam `updated_at` e `updated_by` (migração `20261114130000_audit.sql`). O gatilho põe `updated_by = auth.uid()`, por isso o cliente não consegue assinar em nome do outro; quem criou já estava em `created_by`/`user_id`. A lógica (`core/audit.logic.ts`) só mostra "Atualizado por" quando a alteração veio mais de 1 minuto depois da criação; o componente `app-audit-line` mostra avatar, nome ("Tu" para quem está a usar) e tempo relativo (`Intl.RelativeTimeFormat`). Aparece no detalhe da viagem, na lista de ideias e nas despesas recentes.

## 5. Fotos

- Guardam-se versões otimizadas. Os originais continuam no telemóvel.
- Bucket privado (`trip-photos`, só JPEG ou WebP, até 5 MB por ficheiro), com links temporários para as mostrar. Ficheiros em `<viagem>/<foto>.jpg` e a miniatura em `<viagem>/<foto>_t.jpg`.
- **Já feito:** a foto é aberta no telemóvel, rodada como foi tirada, reduzida a 1600 px no lado maior e comprimida em JPEG (qualidade de 0,82 a descer até ficar abaixo de 300 KB), com uma miniatura de 400 px (cerca de 40 KB). Um PNG com fundo transparente fica com fundo branco. Enviam-se duas de cada vez, e se algo falha a meio não fica lixo no bucket. Os links temporários duram 12 horas e renovam-se sozinhos. A capa de uma viagem é a primeira foto que lhe juntaram.
- **Ainda por fazer:** a fila para enviar sem rede e a escolha manual da capa.
- Com 300 KB por foto, 1 GB dá para cerca de 3000 fotos, o suficiente para vários anos a 12 viagens por ano.
- Convém uma exportação periódica (backup), porque as fotos são as memórias.

## 6. Privacidade e login

- Registo público desligado: só existem as duas contas.
- Entra-se com **email e palavra-passe**. As duas contas são criadas por ti no painel do Supabase e cada pessoa muda a sua palavra-passe na app. `[confirmado]`
- Sem emails de login: o plano gratuito do Supabase limita-os a 2 por hora, só envia para a equipa da organização e, desde junho de 2026, não deixa editar o modelo do email. Um link ou código por email falharia a longo prazo. Mais tarde pode juntar-se Face ID / impressão digital (passkeys) como atalho, a confirmar.
- Regras de acesso por linha: só estas duas contas leem e escrevem os dados.
- Sem analítica nem rastreio.
- O repositório é **público** e só leva o código da app. As notas pessoais (o VISION.md e este documento) ficam fora dele. Proposta de pastas: `contigo/` com as notas e a pasta `brand/`, e `contigo/app/` como o repositório público. `[proposta]`
- Nada de segredos no código: a chave pública do Supabase pode estar na app (é feita para isso, e a segurança vem das regras de acesso), mas a chave de serviço nunca entra no repositório.

## 7. Datas e fusos

Madrid está uma hora à frente de Portugal continental. Por isso:

- a disponibilidade guarda-se como **datas locais**, sem fuso, e as janelas em comum calculam-se **por dia**;
- as horas dos turnos guardam-se como hora local de quem as marca;
- a app mostra os dois fusos quando fizer diferença (por exemplo, "sai às 15h em Madrid" equivale a 14h no Porto).

## 8. Custos e armadilhas

- **Supabase, plano gratuito:** 500 MB de base de dados e 1 GB de ficheiros. O projeto é **pausado após cerca de uma semana sem atividade**: os dados mantêm-se e retoma-se no painel. Como a app pode ficar semanas parada, a proposta é uma tarefa agendada gratuita (por exemplo, no GitHub) que faz um pedido por semana. A alternativa é o plano pago, por volta de 25 $ por mês. Atenção: em repositórios públicos o GitHub desliga as tarefas agendadas após 60 dias sem atividade no repositório (a confirmar), e nesse caso usa-se um serviço externo gratuito de ping.
- **Conta Supabase própria:** a Contigo tem uma conta nova, separada da rally app, para não misturar projetos nem limites. O plano gratuito permite 2 projetos ativos por conta (número de blogs, a confirmar). Convém uma região da UE, a mais próxima (por exemplo, Paris ou Frankfurt), e autenticação em dois passos na conta.
- **GitHub Pages:** com conta gratuita só funciona em repositório **público** (em privado exige plano pago, a confirmar). Isso não expõe os dados: o código de uma app web é sempre visível no browser, e os dados ficam protegidos pelo login e pelas regras do Supabase. As notas pessoais (como o VISION.md) ficam fora do repositório público.
- **Sem regras de rotas:** o GitHub Pages não redireciona, por isso o truque do `404.html` é obrigatório. Se o site ficar num endereço do tipo `utilizador.github.io/contigo/`, a app é compilada com esse caminho base.
- **Firebase (posto de lado):** tem offline embutido no Firestore, mas o armazenamento de fotos exige desde 3 de fevereiro de 2026 o plano pago Blaze, com cartão associado, e os dados são menos naturais para calendário e despesas.
- **Cloudflare (plano B):** R2 para fotos e D1 para dados são gratuitos e sem pausas, mas obrigam a montar o login e a sincronização à mão.

*Verificado a 13 nov 2026 a partir de resultados de pesquisa. Só o [FAQ da Supabase sobre pausas](https://supabase.com/kb/faqs/platform/free-project-pausing) e o [FAQ da Firebase sobre o armazenamento](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024) são fontes oficiais. Os números do Cloudflare vêm de blogs. Confirmar preços e limites antes de decidir.*

## 9. Desenvolvimento e ordem de construção

**Desenvolvimento local:** o Supabase corre na máquina (Supabase CLI com Docker), por isso não precisamos da conta nem do projeto na nuvem para começar. `[confirmado]`

- A máquina já tem o necessário: Docker a correr (com 8 GB), Supabase CLI, Node, git e GitHub CLI.
- A base de dados, o login, as fotos e o tempo real correm localmente. O Supabase local da Contigo usa as portas 553xx, para não chocar com outros projetos Supabase na mesma máquina.
- O esquema e as regras de acesso vivem no repositório, em migrações (`supabase/migrations`), e os dados de exemplo em `supabase/seed.sql`, só com viagens inventadas. Mais tarde, as mesmas migrações aplicam-se ao projeto na nuvem.
- Limite: testar a PWA instalada no telemóvel pede HTTPS e acesso à rede, por isso essa parte faz-se contra o projeto na nuvem, já com a conta nova.
- O projeto na nuvem só é preciso quando quisermos mostrar a app a ela.
- O Node está na versão 26: confirmo a compatibilidade com o Angular ao criar o projeto.

**Marco 0 (a apresentação a ela):**

1. Esqueleto: repositório, PWA, deploy, línguas (português primeiro) e login por convite.
2. Mapa e sítios: pesquisa e pins.
3. Viagens já feitas: formulário rápido.
4. Wishlist, com o desejo de cada um.
5. Disponibilidade: tipos de turno, marcar dias e janelas, janelas em comum. (feita; falta só o ecrã a duas colunas no computador e o deslize entre vários meses)
6. Sorteio com cerimónia. (feito, sem o filtro por teto, que depende dos custos estimados)
7. Convite para ela, lista de ideias, ícone e identidade. (a lista de ideias está feita; faltam o convite e a identidade final)

**Fase 1 (a primeira viagem nova):** sorteio filtrado, viagem (offline, fotos, despesas, anel do orçamento), coco e links de preços.

## 10. Por decidir

**Decidido:** Angular, Supabase (numa conta nova, só para a Contigo; dados, login e fotos), GitHub (repositório público) e GitHub Pages para já. A Vercel fica para depois, se fizer falta. `[confirmado]`

**Escolha minha, a rever se quiseres:** Ionic com tema próprio. `[proposta]`

1. **Supabase:** tarefa semanal para não pausar (proposta) ou pagar o plano?
