# Contigo · design

**Rascunho v0.1 (13 nov 2026)** · liga a [VISION.md](VISION.md) e [ARCHITECTURE.md](ARCHITECTURE.md)

Protótipo navegável (privado): https://claude.ai/artifact/8gWXEbBg5hYeD5QHLSEsM7

`[confirmado]` marca o que já foi decidido e `[proposta]` o que ainda precisa de um sim.

---

## 1. Direção

Moderna, com as fotos em primeiro lugar, ao estilo do Instagram: histórias no topo, um feed de memórias e ecrãs imersivos para o sorteio e o dia de viagem. Divertida (o coco, os confetes do sorteio), mas fácil de usar: uma ação principal por ecrã, alvos de toque de pelo menos 44 px e um botão **+** sempre à mão. `[confirmado: direção]`

## 2. Cores

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `bg` | `#FFFFFF` | `#120D0B` | Fundo |
| `sf` | `#FAF4EE` | `#1F1714` | Cartões e campos |
| `ln` | `#EFE4DA` | `#352923` | Linhas e contornos |
| `tx` | `#21150F` | `#FAF3EE` | Texto |
| `mu` | `#705F55` | `#B8A79D` | Texto secundário |
| `ac` | `#C43D2B` | `#FF8C73` | Acento: texto, ícones, links |
| `acs` | `#FDE9E2` | `#3B1A12` | Fundo de destaque |
| `act` | `#8A2A1A` | `#FFB39F` | Texto sobre o fundo de destaque |
| `btn` | `#C43D2B` | `#C43D2B` | Botão principal, com texto branco |

**Turnos** (fundo / texto): manhã `#FFF0DA` / `#8A4A00`, tarde `#EEEAFE` / `#4936A6`, intermédio `#E3EFFC` / `#1B5BA6`, folga `#E2F5E9` / `#17683C`. No escuro: `#33230E` / `#FFC47E`, `#241E45` / `#BCB1FF`, `#0F2A45` / `#93C5FF`, `#12301F` / `#86E3AC`.

**Gradientes:**

- Marca: `135deg, #C43D2B → #EE6A4A → #F5B23D`. Só decorativo (aros das histórias, botão +, barras de progresso), nunca por trás de texto pequeno, porque o laranja não dá contraste.
- Cartão principal: `125deg, #5A2417 → #A93A27 → #CF4E31`, escuro o suficiente para texto branco.
- Coco (o cartão do dinheiro, no Início e nas Despesas): `135deg, #3E2418 → #74432B`, castanho de casca.

**Erros e apagar:** framboesa, `#B4123F` no claro e `#FF8FA8` no escuro, para não se confundir com o coral dos botões.

O guia e o Quarto têm paletas próprias e não mudaram com o coco.

## 3. Tipografia

- **Fredoka** (600): marca, títulos e números grandes.
- **Inter** (400 a 700): toda a interface.
- Tamanhos: título de ecrã 28, cartão principal 30, secção 20, corpo 15, legendas 12–13. Mínimo 11.

## 4. Forma e ícones

- Raios: cartões 20–28 px, botões em pílula (48–56 px de altura), chips de 40–44 px.
- Ícones de linha com 2 px; o separador ativo usa a versão preenchida.

## 5. Navegação

- **Telemóvel:** barra inferior com Início, Mapa, **+** (viagem já feita, despesa, foto, sítio para ir, ideia), Datas (a Disponibilidade) e Nós.
- **Ecrãs imersivos sem barra:** o sorteio e o dia de viagem.
- **Computador:** menu lateral, coluna principal e coluna lateral com o mapa e os sítios que cabem na janela.
- **Rotas em inglês** `[confirmado]`: `/login`, `/home`, `/trips`, `/expenses`, `/map`, `/wishlist`, `/availability`, `/ideas` e `/us`. A wishlist ("Por ir") não tem separador na barra inferior: abre-se a partir do Início ("Ver tudo"), do cartão do mapa e do menu **+**, e tem entrada própria no menu lateral do computador. Os textos que se veem continuam nas três línguas.

## 6. Padrões

- **Histórias:** cada viagem é um círculo com aro; o aro em gradiente marca memórias novas.
- **Cartão principal:** muda com a fase do mês (próxima janela e sortear, contagem decrescente, viagem em curso, viagem fechada).
- **Sítio por ir:** no mapa é o mesmo pin dos sítios visitados mas só com o contorno a tracejado e mais pequeno, para se distinguir à primeira vista; os filtros "Já fomos" e "Por ir" são botões no topo do mapa e tocar num pin por ir abre um cartão em baixo. Nas listas, as estrelas (1 a 3, em âmbar) ficam à direita; cada pessoa só mexe nas suas.
- **Surpresas:** as sugestões da Conti·GO vivem no fim da página "Por ir", com um interruptor que explica a fatia do sorteio ("cerca de 1 em cada 4 vezes").
- **Calendário da Disponibilidade:** um mês de cada vez, a começar na segunda-feira, com setas e deslize para mudar de mês. Cada dia tem a cor do tipo de turno de quem está a ver; o dia do outro aparece como um ponto no canto, e um aro cor-de-rosa marca os dias livres para os dois. Tocar num dia seleciona-o, tocar noutro estende a seleção; abre-se um painel colado ao fundo com os tipos (um toque aplica), "Novo tipo" e "Limpar marcação". As janelas em comum listam-se por baixo e a próxima aparece no cartão principal do Início.
- **Histórias e viagens:** o topo do Início tem as 8 viagens mais recentes (por data de registo) como histórias em ecrã inteiro (toque à direita passa, à esquerda volta, segurar pausa, deslizar para baixo fecha; cada viagem mostra todas as suas fotos e, se houver nota, o cartão final) e, a seguir, "Ver todas", que abre `/trips`: uma grelha de todas as viagens com a capa e o nome por cima, e um botão para as ver como histórias. As Memórias do Início mostram só as 4 primeiras e um "Ver tudo". No computador, "Viagens" tem entrada própria no menu lateral.
- **Cartão do coco** (Início): (substituído a 26 dez pelo cartão dos dois mealheiros, ver "O Coqueiro") largo, em gradiente escuro de marca. O valor em grande, as fotos de perfil dos dois sobrepostas, uma barra com o que já se gastou do mês e, por baixo, "Para gastar este mês" e "Ver despesas". O cartão do ano ocupa a largura toda, com os 12 meses numa linha.
- **Foto de perfil** (Nós): toca no círculo para escolher (galeria ou câmara); fica recortada em quadrado e pequena. Sem foto, a inicial sobre o gradiente. Aparece no cartão do coco.
- **Mapa**: filtros numa fila que desliza (Já fomos, Por ir, Voltávamos, A seguir). As casas mostram a foto de perfil de quem lá mora (escolhido em Nós › Onde moras; sem escolha, a casinha). Os pins dos sítios visitados usam a capa da última viagem quando há fotos. A viagem sorteada é um pin maior com halo a pulsar.
- **Despesas** (`/expenses`): o cartão do **Coco** no Início leva a este ecrã. Em cima, o coco em grande ("+2264,50 €", em vermelho claro se for negativa) com "o que sobrou dos N meses anteriores" e, por baixo, "Para gastar este mês" (a dotação, mais o coco, menos o que já se gastou); a dotação mensal de cada um (toca para mudar a tua); depois o gasto por categoria (barras), por viagem (toca para abrir a viagem) e as últimas despesas, com apagar. O **+** do ecrã e a ação **Despesa** do menu + abrem o ecrã de nova despesa (valor, categoria, viagem, nota, dia).
- **Ideias:** uma lista de cartões com filtros por estado (Todas, Por ver, A fazer, Feitas, cada um com a sua contagem). Cada cartão tem o texto, quem o escreveu e quando, e três botões de estado com as cores dos turnos (por ver âmbar, a fazer azul, feita verde); quem escreveu também tem os ícones de mudar e apagar. Abre-se a partir de **Nós** e do menu lateral, e o **+** abre logo o ecrã de escrever.
- **Fotos:** no detalhe da viagem, uma grelha de miniaturas quadradas (3 colunas no telemóvel, 4 no computador) com um quadrado a tracejado para juntar mais; a primeira foto é a capa no topo do ecrã, na história e no cartão de memória do Início, em vez da letra do sítio. Tocar numa miniatura abre-a em ecrã inteiro sobre preto (deslizar ou usar as setas para passar de uma a outra, um contador, a legenda, que se muda com um toque, e o caixote do lixo). Juntar fotos mostra uma barra de progresso e uma linha por foto, com o motivo e "tentar outra vez" se alguma falhar. O **+** pede primeiro a viagem.
- **Folhas que sobem:** no mapa (sítios que cabem), na nova despesa, na viagem já feita e no sítio por ir.
- **Vidro:** fundos desfocados por cima das fotos, para o texto se ler.
- **Confetes:** só no sorteio. O sorteio é um ecrã que sobe e, ao sortear, fica todo com o degradé de marca: um dado a saltar, os nomes a passar cada vez mais devagar até pararem e a revelação com o aro branco, a capa do sítio e os confetes (44 peças). Depois mostra a origem ("Da vossa lista" ou "Surpresa"), as datas e a distância, com "Boa!", "Juntar à lista Por ir" (só nas surpresas) e "Usar o meu veto". Com "reduzir movimento" não há roleta nem confetes: o resultado aparece logo.

## 6b. Movimento `[confirmado]`

Mais animação, sem pesar na interface. Tudo usa os tokens e utilitários de `src/styles.scss`:

- **Entrada em escada** (`ct-rise`, com `--i`): os blocos de cada ecrã sobem e aparecem um a seguir ao outro. Repete-se cada vez que o ecrã volta a aparecer.
- **Aparecer com mola** (`ct-pop`): o logótipo no ecrã de entrada.
- **Toque:** botões encolhem ao carregar e sobem 1 px com o rato; o **+** encolhe e o sinal roda.
- **Separador ativo:** o ícone dá um pequeno salto.
- **Seletores** (língua e aparência): o botão branco desliza para a opção escolhida.
- **Claro e escuro:** as cores passam suavemente de um modo ao outro (350 ms).
- **Vida própria:** o dado do cartão principal flutua, o aro de "Sortear" pulsa e as barras do ano acendem-se uma a uma.
- **Erros:** o campo abana uma vez e a mensagem sobe.
- **Movimento reduzido:** quem tem "reduzir movimento" ligado no sistema não vê animações nem transições.
- Nas funcionalidades novas: pins a cair no mapa, confetes no sorteio, anel do orçamento a encher-se e número do coco a subir.

## 7. Modo claro e escuro

Segue o sistema por defeito, com interruptor manual. As fotos e os ecrãs imersivos ficam iguais nos dois modos. `[confirmado]`

## 7b. Nome e ícone `[confirmado]`

- **O coco** (26 dez, substitui a cebola): meio coco castanho com o interior branco bem à vista, bebida cremosa, uma gota dourada de óleo, duas palhinhas (coral e amarela) e o pin verde. Foi escolhido entre três alternativas (coco verde; coco com coração). Não se fala de "água de coco" nem se desenha água. Um coco inteiro em pequeno era só uma bola castanha.
- **O coco enche-se** (`app-coco-level`): nos cartões do Início e das Despesas, um meio coco em corte mostra o que ainda há para gastar este mês (cheio = não se gastou nada; vazio = acabou). Com movimento reduzido não anima. Os ficheiros estão em `brand/` e, para a app, em `app/public/` (`favicon.svg` e `icons/`).

- Em todo o lado onde o nome aparece (título do separador, manifesto da PWA, nome no ecrã inicial do telemóvel) escreve-se **Conti·GO**, com o GO em maiúsculas.
- O ícone do separador é `favicon.svg`: um coco simplificado (sem fibras nem gota, palhinhas direitas e grossas), para se ler a 16 px. Tem PNG de reserva (16, 32 e 48 px) para o Safari e outros browsers que ignoram SVG, e `apple-touch-icon.png` para o iPhone.

## 8. Imagens

O protótipo usa ilustrações provisórias. Na app entram as vossas fotos verdadeiras.

## 9. Por rever

1. **Ecrã inicial:** no protótipo passou a ser o Início (histórias, cartão principal, memórias) e o mapa passou a ser o segundo separador. Na visão o mapa era o ecrã inicial. `[proposta]`
2. **Separador Nós:** por desenhar (coco, retrospetiva, ideias, definições).
3. **Ecrãs em falta:** registo de viagem passada (prioridade do Marco 0), convite e login, lista e detalhe de sítios, ideias.

**Ecrã de abertura (feito):** o `#splash` vive no `index.html` (CSS e logo inline, sem depender do Angular), por isso aparece no primeiro desenho: ícone com um salto, "Conti·GO" com o gradiente e o lema. Segue o tema guardado (ou o do telemóvel). Sai com um fade depois de pelo menos 0,9 s e de se saber se há sessão (`AuthService.ready`, em `main.ts`), para não aparecer o login por engano. Com movimento reduzido não anima. No iOS, o ecrã que o sistema mostra *antes* disto continua a ser só a cor de fundo do manifesto; uma imagem própria (`apple-touch-startup-image`) pede um ficheiro por tamanho de ecrã e ficou de fora.

**Nós e Definições (feito, 14 nov):** **Nós** ficou só com as pessoas (a minha foto e nome, a outra pessoa) e quatro portas: Por ir, Ideias, Despesas e Definições. Tudo o que se configura passou para `/settings`, em grupos: **Dinheiro** (a minha dotação mensal, com a da outra pessoa e o total só para ler), **Histórias** (tempo de cada ecrã: 3, 5, 8 ou 12 s; guardado só neste telemóvel em `SettingsService`, por defeito 5 s), **Idioma e tema**, **Perfil** (nome, onde moras) e **Conta** (palavra-passe, sair). A foto de perfil continua em Nós, onde se vê.

**Datas, 1.ª arrumação (feito, 14 nov):** o título passou a ser "Datas" (igual ao separador) com uma linha a explicar o ecrã; a próxima janela em comum sobe para um cartão em gradiente no topo ("quando podemos ir?" logo à vista); a legenda tem agora três linhas (cor = o teu tipo de dia, ponto = o dia da outra pessoa, aro = livres os dois); a lista de baixo chama-se "Todas as janelas".

**Viagens (feito, 14 nov):** a grelha agrupa-se por ano da viagem (cabeçalho com a contagem do ano), as viagens por fazer (sorteadas, preparadas, a decorrer) aparecem num cartão "A seguir" no topo, e cada cartão tem selos: coração se "voltávamos" e o número de fotos. O botão de histórias mantém a ordem de registo.

**Viagens como feed (feito, 14 nov):** por defeito a página é um feed de uma coluna (`app-trip-post`): cabeçalho com a foto de quem registou, o sítio e a data; foto 4:5 com carrossel que se desliza (contador no canto e pontos por baixo); coração "Voltávamos" e o gasto; legenda com o nome e a nota (3 linhas). Sem fotos mostra a cor do sítio com a inicial. As fotos grandes só se pedem quando o post está a 600 px do ecrã (`IntersectionObserver`). Um botão no topo alterna para a grelha com anos; a escolha guarda-se neste telemóvel (`SettingsService.tripsView`). Em ecrãs largos o feed fica com 520 px, ao centro.

**Viagem individual (feito, 14 nov):** o detalhe ganhou **Corrigir a viagem** (lápis no topo; o mesmo formulário da viagem já feita, aberto preenchido: sítio, mês, com quem, voltávamos, nota; `TripsService.updatePastTrip`, e o gatilho regista quem corrigiu) e uma secção **Despesas** (total, as 5 mais recentes e **Nova despesa** com a viagem já escolhida). O "Gastámos X" passou a ser uma só fonte (`TripLabels.cost`): a soma das despesas registadas e, só se não houver nenhuma, o valor escrito à mão na viagem. Viagens sorteadas não têm lápis.

**Despesas (feito, 14 nov):** tocar numa despesa abre-a para corrigir (valor, categoria, nota, dia; a viagem não muda), na página e no detalhe da viagem; o cartão do coco ganhou a barra do que já se gastou este mês; a dotação passou a ser uma linha que leva às Definições (onde se muda); as últimas despesas mostram só o sítio e uma linha curta de autoria ("Diogo · há 6 horas · editada"). A autoria só diz "atualizado" quando há quem tenha alterado (linhas anteriores à funcionalidade não aparecem como atualizadas; a migração `audit` acerta o `updated_at` das despesas antigas).

**Formulário "Viagem já feita" (feito, 14 nov):** ordem nova (onde, quando, **fotos**, com quem, voltávamos, nota, gasto); as fotos escolhem-se ao registar (até 12, fila com miniaturas e ×) e enviam-se a seguir à viagem, com o botão a dizer "A enviar fotos 1/3…" (se alguma falhar, a viagem fica guardada e avisa-se); o botão de guardar vive num `<ion-footer class="form-footer">` (em `shared/_form.scss`, para os outros formulários usarem) com fundo sólido e linha em cima, fora da área que desliza, e submete o formulário pelo atributo `form`; o campo do gasto diz que, havendo despesas registadas, contam elas. Ao corrigir uma viagem não há fotos no formulário (juntam-se na galeria da viagem).

**Pesquisa de sítios (feito, 14 nov):** a pesquisa principal passou a ser o Open-Meteo (GeoNames), que entende os nomes em português, espanhol e inglês ("Munique", "Sevilha"); o Photon (OpenStreetMap) fica a completar com sítios pequenos (uma serra, um miradouro). Dá para escrever o país: "Madrid Espanha", "Madrid, Espanha" ou "Espanha, Madrid" (`core/country.logic.ts`, nomes dos países em pt/es/en e alguns apelidos como EUA); escrevendo só o país, a capital vem primeiro (tabela de capitais), a não ser que haja uma cidade com esse nome maior (Granada). A capital leva uma etiqueta. O sítio com o mesmo nome e perto de outro que já existe junta-se a ele (Braga do GeoNames e do OpenStreetMap são um só: `core/places.logic.ts`). O identificador pode agora ser `G<número>` (migração `20261114150000_places_geonames_ref.sql`). A lista de resultados é um popover por baixo do campo, com o seu deslize, que fecha ao escolher, com Esc ou ao sair do campo; o bloco que a contém fica à frente dos outros.

**Despesas em encontros (feito, 7 dez):** uma despesa pertence a uma viagem **ou** a um encontro (`expenses.meeting_id`, com `check ((trip_id is null) <> (meeting_id is null))`; SQL em `app/supabase/manual/despesas-encontros.sql`, idempotente). No formulário, o seletor tem dois grupos (Viagens, Encontros) e **só mostra o que está a decorrer ou vem aí** (nada do passado), exceto o destino de onde se abriu o formulário ou da despesa que se corrige, que fica sempre na lista; por defeito vem o encontro que está a decorrer, senão a viagem sorteada (se ainda conta), senão a primeira que vem aí. Sem nenhum destino, o `+` e o formulário dizem que é preciso marcar uma viagem ou um encontro. Não se muda de viagem/encontro ao corrigir (o gatilho `expenses_guard` recusa). No ecrã Despesas a secção chama-se "Por viagem e encontro" e mistura os dois, do mais caro para o mais barato (o encontro leva um coração e abre o encontro). Apagar um encontro apaga as despesas dele, como nas viagens: o aviso de cancelar diz isso quando há despesas. As despesas guardadas no telemóvel antes desta alteração leem-se como de viagem (`meetingId` ausente = nulo). As novidades de uma despesa de encontro levam à página das despesas (não há viagem a abrir).

**Formulário "Despesa" (feito, 14 nov):** abre com o teclado no valor (uma despesa nova começa por aí), as categorias têm ícone (comboio, cama, talheres, bilhete, reticências) e o botão de guardar está no `ion-footer.form-footer`, como no da viagem.

**Dinheiro dos dois (feito, 14 nov):** no ecrã Despesas, o cartão "Dinheiro dos dois" mostra o que cada um põe por mês (a minha linha leva às Definições), o total dos dois e o que se gastou este mês, com a parte de cada um (quem registou a despesa). A secção "Mês a mês" (`monthlyLedger`, `core/expenses.logic.ts`) lista cada mês desde o primeiro gasto: o que entrou, o que se gastou e o que ficou (o coco a crescer; o mês de hoje diz "para gastar" e bate certo com o cartão de cima). Mostram-se os 6 mais recentes, com "Ver todos os meses". As dotações têm histórico (`allowance_history`, migração `20261114160000`): quando alguém muda a sua, o gatilho guarda a mudança com o mês de hoje, e cada mês usa a dotação que valia nessa altura (`monthlyIncome`); o coco e o mês a mês usam o mesmo histórico. Mudar duas vezes no mesmo mês fica com o último valor, e quem muda só afeta daí para a frente.

**Sítio por ir + imagem do sítio (feito, 14 nov):** ao escolher um sítio na pesquisa (viagem ou por ir, e também nas sugestões), a app vai buscar uma imagem dele à Wikipédia (`core/place-image.service.ts`: pesquisa na língua da app e, depois, em inglês; `place-image.logic.ts` escolhe o artigo que é mesmo o sítio, com coordenadas até 30 km e nome igual, e nunca bandeiras, brasões, mapas nem endereços fora do Wikimedia). A pré-visualização mostra a imagem logo ("Imagem encontrada (Wikipédia)"); ao guardar, a app descarrega-a, reduz-a em JPEG e guarda-a no bucket público `place-images` como `<id do sítio>.jpg`, com o caminho em `places.image_path` (migração `20261114170000_place_images.sql`). É melhor esforço: se falhar, o sítio guarda-se na mesma e fica com as cores. Aparece como faixa no cartão do Por ir, no carrossel do Início, nas histórias, como capa do detalhe e do feed quando a viagem ainda não tem fotos. O formulário do Por ir usa o rodapé fixo `form-footer`. Os sítios que já existiam não têm imagem; só a ganham quando alguém os voltar a escolher na pesquisa.

**Imagens dos sítios que já existiam (feito, 14 nov):** em Definições há o grupo **Sítios** com "Procurar imagens" (`PlaceImageBackfillService`): conta os sítios sem imagem, procura uma para cada (com uma pausa entre pedidos para não sobrecarregar a Wikipédia), mostra o progresso ("3 de 13 · 2 encontradas") e no fim recarrega as viagens e o Por ir. Pode repetir-se: só trata dos que ainda não têm imagem. Em local, 12 dos 13 sítios ganharam imagem (o que não tem morada não tem artigo).

**Formulário "Ideia" (feito, 14 nov):** abre com o teclado no texto (cursor no fim ao corrigir uma ideia) e o botão de guardar no `ion-footer.form-footer`. Já estão assim a viagem já feita, a despesa, o sítio por ir e a ideia; faltam a foto, o tipo de dia e o sorteio.

**Formulário "Juntar fotos" (feito, 14 nov):** as fotos escolhidas aparecem como uma grelha de miniaturas (sem nomes de ficheiro), cada uma com o seu estado por cima: a enviar (roda), enviada (visto) ou erro (toca para tentar outra vez, com o motivo); há um quadrado + para juntar mais; o botão do rodapé fixo muda de "x de y enviadas" (desligado) para "Concluir". Antes de escolher há só a caixa grande de escolher, sem rodapé repetido.

**Seta de voltar (feito, 14 nov):** as páginas secundárias (Viagens, Por ir, Despesas, Ideias, Definições) tinham a seta a apontar sempre para o mesmo ecrã (o Início ou Nós), por isso a partir de Nós ou do Mapa ela ia para o sítio errado. Agora `appBack="/home"` (diretiva em `shared/back.directive.ts`) volta ao ecrã de onde se veio (`NavigationHistory` conta as navegações da app e usa o histórico do browser); só quando se entra diretamente na página (um link, abrir a app nela) vai para o ecrã por defeito.

**Formulário "Tipo de dia" (feito, 14 nov):** abre com o teclado no nome, mostra no topo "Como vai aparecer" (o tipo na cor e com o horário que vai ter nos dias, a mudar enquanto se escreve) e o botão de guardar está no rodapé fixo; apagar o tipo (ao corrigir) fica no fim do formulário. Só falta o sorteio dos ecrãs sem o rodapé fixo.

**Sorteio (feito, 14 nov):** o botão "Sortear" está no rodapé fixo (`form-footer`) em vez de no fim da lista; enquanto a roleta gira a app procura (sem esperar mais de 2,5 s) uma imagem do sítio sorteado, e o resultado mostra-a em grande como um postal (em vez do quadrado com a inicial), guardando-a no sítio se ele ainda não tinha. Com isto, todos os ecrãs que sobem por cima têm o botão principal à vista.

**O plano e o ciclo da viagem (feito, 15 nov):** uma viagem que ainda não acabou tem um plano, venha de um sorteio ou de **Planear uma viagem** (menu +, estado `planned`; sítio com imagem, quem vai e as datas, se já se sabem). O ciclo é *a planear → preparada → em curso → fechada* (`trip-plan.logic.ts`, com o botão do passo seguinte e "Voltar a…"). **Dar como preparada tem uma regra dura** (ver mais abaixo): só com as 3 decisões tomadas e a aprovação dos dois. O plano (`app-trip-plan`, no detalhe da viagem) tem: **Datas** (várias opções com a preferida, "Escolher" fixa as datas), **Como chegar** (uma linha por origem: meio, duração, preço, nota), **Alojamento** (opções com preço total, nota e ligação; uma escolhida), **Orçamento** (estimativa por pessoa e por categoria, "Preencher com o que já sei" a partir do alojamento escolhido e do meio mais barato de cada origem, teto da viagem e o anel do que já se gastou face ao teto), **O que fazer** (ver, fazer, comer, tratar) e **Notas**. Fechar a viagem pede "voltávamos?" e uma nota, mostra se ficaram dentro do teto e guarda o gasto na viagem; passa a memória (feed, mapa, histórias). O cartão do Início e o do Viagens mostram a viagem viva com o passo atual ("Datas por decidir · A planear"); enquanto houver uma viva, não se sorteia outra. Dados: migração `20261115100000_trip_plan.sql` (estado `planned`, `budget_cap_eur`, `dates_confirmed`, `plan_note` em `trips`; tabelas `trip_date_options`, `trip_stays`, `trip_legs`, `trip_budget_lines`, `trip_checklist`; todos leem e escrevem tudo, o autor fica registado, uma só opção escolhida/preferida por viagem). Falta: despesas em viagem com o anel no ecrã de despesas, notificações, partilhar o plano em PDF, e um plano em branco a partir de um modelo (o plano de Salamanca já se passou à mão como teste).

**Início: Por ir com 5 e "Para descobrir" (feito, 15 nov):** o carrossel de "Por ir" mostra até 5 sítios (eram 3). Quando a lista tem menos de 5, aparece por baixo um segundo carrossel, "Para descobrir", com as 8 sugestões mais perto de casa (cada uma com um + que abre o formulário já preenchido). A pesquisa de imagens passou a recusar também bandeiras, brasões e mapas em espanhol e português ("Bandera de…", "Provincia…") e artigos sem coordenadas quando o sítio as tem; antes a Cáceres ficava com um mapa da província.

**Regra para dar a viagem como preparada (feito, 15 nov, migração `20261115110000_plan_approvals.sql`):** só passa de *a planear* a *preparada* com (1) as **datas confirmadas**, (2) o **alojamento escolhido**, (3) a **deslocação escolhida** (uma por origem: Porto e Madrid têm cada uma a sua, as outras da mesma origem são alternativas) e (4) a **aprovação dos dois** (de quem vai, se não vão os dois). Tudo o resto (orçamento, teto, lista, notas) pode ficar vazio. A regra vive na base de dados (gatilho `trips_guard_prepared`, que responde `plan_not_ready: dates,stay,transport,approval`), por isso não há forma de a contornar. Cada pessoa aprova por si (`trip_plan_approvals`, só se insere e apaga a própria) o conjunto das 3 decisões, num cartão **Decisões** no topo do plano que mostra o resumo ( "2 a 4 de dezembro · Hotel Condal · Porto: carro 3h30, Madrid: comboio 1h37"), a foto de cada um com visto quando aprovou e o botão "Aprovo estas decisões" (só ativo depois das 3 decisões). **Mudar uma das 3 decisões apaga as aprovações** (gatilhos em `trips`, `trip_stays` e `trip_legs`), para ninguém ficar aprovado a uma coisa que já mudou. O botão "Dar como preparada" fica desligado e diz o que falta ("confirmar as datas · escolher o alojamento · a aprovação de Diogo"); a aprovação do outro chega em tempo real. A primeira deslocação de uma origem fica escolhida sozinha. Está testado com 10 verificações de acesso e no browser.

**Última vez que cada um entrou (feito, 15 nov, migração `20261115120000_last_seen.sql`):** `profiles.last_seen_at`, escrita pela função `touch_last_seen()` (a hora é a do servidor; cada um só regista a sua; sem sessão não se regista). A app regista ao entrar e sempre que volta ao primeiro plano, no máximo de 5 em 5 minutos. Em **Nós**, o cartão do outro mostra "Esteve aqui há 3 horas" (ou "Está aqui agora", com um ponto verde, se foi há menos de 2 minutos); lê-se ao abrir Nós e de minuto a minuto enquanto lá estás. Os dois veem o do outro; não há ainda uma opção para esconder o próprio.

**Imagens dos sítios, 2.ª versão (feito, 15 nov, migração `20261115130000_place_image_choice.sql`):** a pesquisa automática deixou de usar a "imagem principal" da Wikipédia (muitas vezes antiga, um mapa ou nada) e passou a procurar no **Wikimedia Commons** (`place-image.service.ts`, `pickCommons` em `place-image.logic.ts`): primeiro as fotografias marcadas como *Quality images*, depois as outras; só JPEG grandes (1600 px as de qualidade, 2000 as outras), na horizontal, com o nome do sítio no título (para não ser o castelo de uma vila ao lado), sem bandeiras, mapas, brasões, carros, animais nem portas, e uma de cada série do mesmo autor. Antes disso, tenta a **imagem principal do Wikidata** (propriedade P18, escolhida por pessoas para aquele sítio: mesmo nome, até 30 km); só se não houver, usa as pesquisas acima. A Wikipédia fica só de reserva. Cada imagem guarda o crédito (autor, licença, fonte) e quem a escolheu (`image_source`: `auto` ou `user`). **Escolher a imagem à mão:** o botão da imagem no cartão do Por ir (e no detalhe das viagens por fazer) abre "Imagem do sítio" com a atual, até 9 sugestões para tocar, "Usar uma foto nossa" (da galeria ou câmara) e "Sem imagem". Nas Definições, "Refazer as imagens automáticas" volta a procurar as que a app escolheu sozinha (nunca as escolhidas à mão). Cada troca usa um ficheiro novo (`<id>-<número>.jpg`) para não ficar em cache. A pesquisa pausa 1,2 s entre sítios porque o Wikimedia recusa pedidos a mais (erro 429). O OpenStreetMap não tem fotografias: só mapas e etiquetas.

**Retoques nas memórias e nas histórias (feito, 15 nov):** na linha de ações do cartão da viagem (`trip-post`) o "Voltávamos", as bolinhas e o custo passaram a ter uma zona cada, por isso as bolinhas já não tapam o "Voltávamos"; mostram-se no máximo 7, e a janela acompanha a foto atual. Nas histórias, mudar de viagem tem agora uma transição própria: o painel da viagem nova gira para dentro (de lado, como o cubo do Instagram; ao voltar atrás entra pelo outro lado) e o avatar faz um pequeno salto; passar de foto na mesma viagem continua sem animação. Com movimento reduzido não anima.

**Ecrã de arranque sem branco (feito, 15 nov):** o iOS mostra, ao abrir a app instalada e antes de a página carregar, uma imagem própria; sem ela é sempre branco (o `background_color` do manifesto não conta no iPhone). Há agora 22 imagens em `public/splash/` (11 tamanhos de iPhone × claro e escuro, com o ícone, "Conti·GO" e o lema ao centro, na mesma posição do splash da página para a passagem não saltar) ligadas no `index.html` com `apple-touch-startup-image` e `prefers-color-scheme`. Gerar de novo (e aos ícones PNG): `node scripts/make-images.mjs` (a partir de `app/`, precisa do Playwright). O nome e o lema são curvas (`scripts/splash-word.svg`), iguais na imagem e na página. O iOS só lê isto quando a app é adicionada ao ecrã principal: é preciso apagar e adicionar outra vez. Falta o iPad (a app é pensada para o telemóvel).

**Apagar uma viagem sorteada (feito, 15 nov):** o detalhe da viagem sorteada ganhou o botão "Apagar viagem" por baixo do veto, com um aviso próprio ("sai do sorteio e do plano; podem sortear outra vez"). Antes só havia o veto.

**Sítios por completar para o sorteio (feito, 15 nov, migração `20261115140000_best_months.sql`):** um sítio por ir está *pronto* quando tem duração mínima, estrelas dos dois, **altura ideal** (campo novo `places.best_months`, os meses 1–12; os 12 = "o ano todo") e coordenadas; o custo estimado é opcional e nunca conta (`wish-readiness.logic.ts`). O sorteio é **equilibrado**: os incompletos continuam a poder sair, mas com metade do peso (`INCOMPLETE_WEIGHT` em `buildPool`). A altura ideal **só informa**: aparece no cartão ("Melhor em abril a junho") e não pesa no sorteio; mas se o sorteado cai fora dela, o resultado avisa e oferece **"Sortear outro (não gasta o veto)"**, que apaga essa viagem, deixa a opção de fora e sorteia outra (as opções postas de lado valem só enquanto o ecrã está aberto). O assistente **Preencher** (`complete-wishes.modal`) passa pelos sítios a que falta algo, um de cada vez e só com o que falta: duração, as minhas estrelas (as da outra pessoa só ela as dá: aparece "à espera de …"), meses (`app-month-picker`, também no formulário de juntar um sítio) e localização (pesquisa no geocoder). Abre-se por um aviso no topo do Por ir ("N sítios por completar · Preencher"), pela linha "Falta: …" de cada cartão, pelo sorteio (linha no resumo da rotação e "Completar este sítio" no resultado).

**Ecrã de arranque, ajuste (15 nov):** as imagens que dependiam do tema (`prefers-color-scheme` no `media`) não resultaram no iPhone, por isso ficou só a versão **escura**, sem condição de tema, para 12 tamanhos (agora também os "mini", 360×780). Quem tem a app em tema claro vê um arranque escuro. É preciso apagar a app do ecrã principal e adicioná-la outra vez.

## Contagem decrescente no Início

Com uma viagem sorteada e datas confirmadas, a folha do cartão grande deixa de mostrar o mês/dia e passa a mostrar a contagem: "12 dias" (o número grande, "dias" na faixa). Durante a viagem mostra "DIA 2" e o texto "Dia 2 de 4". A data continua escrita por baixo do nome. Lógica em `tripCountdown` (`trips.logic.ts`). Sem viagem sorteada, a folha mostra a próxima janela livre como antes.

## Splash (ajuste final)

O `#splash` ultrapassa 120 px o ecrã em cima e em baixo (cobre a zona do indicador de início), `html`/`body` ficam escuros desde o primeiro desenho e o `background_color` do manifest é escuro.

## Contagem decrescente no Início

Com uma viagem sorteada e datas confirmadas, a folha do cartão grande deixa de mostrar o mês/dia e passa a mostrar a contagem: "12 dias" (o número grande, "dias" na faixa). Durante a viagem mostra "DIA 2" e o texto "Dia 2 de 4". A data continua escrita por baixo do nome. Lógica em `tripCountdown` (`trips.logic.ts`). Sem viagem sorteada, a folha mostra a próxima janela livre como antes.

## Splash (ajuste final)

O `#splash` ultrapassa 120 px o ecrã em cima e em baixo (cobre a zona do indicador de início), `html`/`body` ficam escuros desde o primeiro desenho e o `background_color` do manifest é escuro.

## Encontros (visitas sem ser viagem)

Tabela `meetings` (`20261115150000_meetings.sql`): dias em que estão juntos sem ser uma viagem. Tem `at_place` (`porto`, `madrid`, `other`), por isso serve nos dois sentidos (ela vem ao Porto ou ele vai a Madrid) e lê-se bem a partir dos dois telemóveis. O contador do Início conta para o próximo momento juntos: o que estiver a decorrer ou o que começar primeiro entre os encontros e a viagem sorteada (só com datas confirmadas); `nextEncounter` em `meetings.logic.ts`. Marcar: menu "+", botão no cartão do Início e secção "Encontros" na página Datas. Sem nada marcado, a folha mostra "dias ?".

**Terminar antes da hora (26 dez)** `[confirmado]`: enquanto o encontro decorre, o cartão do Início e o próprio encontro têm
"Terminar encontro", com confirmação. Guarda-se em `meetings.ended_at` (`supabase/manual/terminar-encontro.sql`); se faltavam
dias, o último passa a ser hoje. O Início passa logo ao próximo encontro, o dia de hoje conta como dia juntos, e o cartão "A caminho" da
volta e as despesas de hoje continuam disponíveis. No próprio dia dá para "Reabrir".

## Dias juntos (página Nós)

Cartão entre o cartão do outro e os atalhos: "23 dias juntos em 2026" e "O último encontro foi há 9 dias". `togetherStats` (`meetings.logic.ts`) junta os dias dos encontros e das viagens feitas a dois com o dia exato (as só com o mês ficam de fora), sem duplicar sobreposições, só até hoje e só do ano em curso. Sem nada marcado mostra 0 e um convite a marcar encontros.

## Splash sem salto

A imagem de arranque do iOS (grande: ícone a 30% da largura, nome a 11%, legenda a 4%) e o `#splash` da página tinham tamanhos diferentes, e o da página entrava com animação a partir de opacidade 0: o logótipo parecia desaparecer e voltar. Agora o `#splash` usa as mesmas proporções (em `vw`, com limite em ecrãs largos) e, na app instalada (`navigator.standalone` ou `display-mode: standalone`), fica escuro e parado, igual à imagem, e só depois esmorece. No browser normal mantém a animação de entrada.

## Atualizações sem interromper

O `UpdateService` já não recarrega a página quando acha uma versão nova a meio do uso (o que fazia o splash aparecer outra vez por cima da app). Procura ao abrir e ao voltar ao primeiro plano, só regista que há versão nova, e aplica-a (recarrega) apenas no momento em que a app volta ao primeiro plano, antes de lhe tocarem: parece uma abertura normal.

## Splash: passagem para a app

Medido a gravar o arranque no simulador (capturas seguidas): o splash da página animava a entrada (logótipo a saltar, nome a subir), saía antes de a primeira página estar desenhada (ficava um ecrã em branco) e a página de entrada repetia a animação do logótipo, parecendo um segundo splash. Agora o splash da página é parado (igual à imagem de arranque do iOS), só sai quando a primeira navegação acabou e foi desenhada (`firstPageDrawn` em `main.ts`, com limite de 4 s) e esmorece só com opacidade; o logótipo da página de entrada já não "salta".

O "piscar" na troca da imagem de arranque do iOS para a página tinha duas causas prováveis: o ícone do splash era um ficheiro à parte (aparecia depois do fundo) e o fundo escuro dependia de um script. Agora o ícone vai inline (`data:`) no `index.html` e `@media (display-mode: standalone)` põe o fundo e o splash escuros logo no primeiro desenho, sem esperar pelo script.

Visto num vídeo do iPhone (frames seguidas): na troca da imagem de arranque para o splash da página havia ~25 px de diferença na vertical (dois logótipos sobrepostos um instante), porque a altura que o iOS dá à página no primeiro desenho não é a final. Na app instalada o script fixa agora a altura do splash à do ecrã (`screen.height`, `top: 0`), que não muda, e o logótipo fica sempre no centro exato, onde a imagem de arranque o tem.

## Hora nos encontros e contador ao vivo

`meetings.start_time` (opcional, migração `20261116150000_meeting_time.sql`). Com hora e a menos de 24 h, a folha do Início vira um relógio ("FALTAM 2:26:55") que avança de segundo a segundo, e o texto diz "daqui a 2 h 26 min"; a 24 h ou mais conta dias de calendário, e depois da hora mostra "DIA 1/2". Sem hora, tudo como antes. O relógio da página só corre de segundo a segundo quando há horas a contar (senão, de minuto a minuto). A ordem dos encontros no mesmo dia usa a hora. `meetingCountdown` e `clockParts` em `meetings.logic.ts`.

A tabela `meetings` ganhou `updated_by`: a função `set_updated_at()` (audit) escreve nessa coluna, e sem ela qualquer edição de um encontro falhava.

## Roteiro da viagem (pedir a um chat, colar a resposta)

Sem IA dentro da app (não há chave de API): o detalhe da viagem tem a secção "Roteiro". "Pedir roteiro" compõe um pedido com o que a app sabe (sítio, datas, orçamento, pontos de partida, alojamento escolhido, o que já queriam ver/fazer/comer, as notas do plano), o ritmo e uma descrição livre do que querem (o que mais pesa), mais o formato JSON da resposta (`buildRequest` em `itinerary.logic.ts`). Copia-se, cola-se num chat, e a resposta cola-se de volta em "Colar roteiro": `parseItinerary` valida e corrige (horas, custos, categorias, só ligações http(s)) e conta o que não aproveitou. Entra como **rascunho** (`trip_itineraries`, status `draft`, com `trip_itinerary_items`), com aviso "sugestão do chat, confirma antes de ir"; só passa a roteiro aceite quando se toca em "Aceitar" (substitui o anterior). Cada viagem tem no máximo um rascunho e um roteiro aceite. Cada atividade: dia (1, 2, 3…, serve com datas por fechar), horas, título, categoria (ver/comer/fazer/deslocação/descanso/outro), descrição, sítio, morada (ligação ao mapa), custo estimado por pessoa, reserva a tratar, ligação e dica; mais um resumo e dicas gerais. Do roteiro aceite sai o custo estimado por categoria, e "Usar no orçamento" põe-no nas estimativas de comida, atividades, transportes e outros (só as categorias que o roteiro tem). Migração `20261116160000_trip_itinerary.sql`.

## Roteiro editável e pedir alterações

O roteiro deixou de ter o passo "aceitar" e passou a poder mudar-se depois de existir:
- **A primeira resposta colada passa logo a ser o roteiro** (status `accepted`). Pode mudar-se tudo à mão: tocar numa atividade (ou no lápis) abre o formulário (o que é, tipo, dia, começa/acaba, sítio, custo por pessoa, morada, descrição; reserva, dica e ligação em "Mais detalhes"). Mudar o dia passa a atividade para outro dia; cada dia tem "Juntar atividade" e há "Juntar o dia N" quando cabe mais um dia. Depois de guardar, os dias afetados reordenam-se pela hora (`reorderDay`). "Fazer à mão" começa um roteiro vazio.
- **Mudar com o chat**: "Pedir alterações" compõe um pedido com o roteiro de agora em JSON (`toChatJson`, já com as mudanças feitas à mão), o que querem da viagem, o ritmo e uma caixa "O que mudar", e pede o roteiro inteiro de volta (`buildChangeRequest`). "Pedir um roteiro novo, do zero" usa o pedido de sempre.
- **Com roteiro, o que se cola fica como proposta** (status `draft`) por cima do roteiro de agora, com a comparação (atividades e dias, novo e atual) e dois botões: "Usar esta versão" (confirma e substitui) e "Ficar com a atual" (apaga a proposta). Nada se perde sem querer.
- O ritmo e o "o que queremos" ficam guardados no roteiro (`pace`, `wants`; ficam em `localStorage` entre copiar o pedido e colar a resposta, porque o iPhone pode fechar a app pelo meio), para o próximo pedido vir preenchido.
- "Apagar roteiro" fica sempre visível no fim, com confirmação. Sem roteiro, o ecrã explica os três passos: pedir, colar, ajustar.
- Migração `20261201100000_itinerary_request.sql` (manual: `roteiro-editavel.sql`). Antes de se correr, a app guarda o roteiro sem o ritmo e o pedido em vez de falhar.

## Conta do guia (o puzzle)

Uma terceira conta que só serve para o puzzle: ao entrar, a app abre o **guia** (`/guide`, fora da app dos dois, sem menu; só tem uma seta no canto que volta ao ecrã de entrada, a terminar a sessão) em vez do Início.
- A conta é marcada à mão na tabela `guide_accounts` (sem políticas de escrita: ninguém a muda pela app; ver `supabase/manual/conta-guia.sql`, que também diz como a criar). **Esta conta é sempre o guia: nunca volta à app normal**, nem quando o puzzle acabar (o fim do puzzle será um ecrã do próprio guia). Nada de emails no código: o repositório é público.
- `GuideService.isGuide()` pergunta uma vez por conta (e lembra a resposta no telemóvel, para abrir no sítio certo sem rede). `authGuard` manda a conta do guia para `/guide`; `guideGuard` devolve as outras ao Início.
- **O servidor também a fecha:** `is_guide()` mais uma política restritiva `guia: sem acesso` em todas as tabelas (e em `storage.objects`, exceto num bucket `guide` para as imagens do puzzle) deixam a conta sem ler nem escrever nada dos dois. Os perfis: os dois não veem o do guia, e o guia só vê o seu (por isso não entra nas contas do coco nem em "Nós"). **Tabelas novas da app dos dois não ficam protegidas sozinhas:** volta-se a correr o ciclo do `conta-guia.sql` (é repetível) depois de as criar.
- **Pistas no ecrã de entrada:** ao escrever o email do guia, aparece por cima da palavra-passe uma pista; com 2 tentativas falhadas, a seguinte (`guide_login_hints`, função `guide_login_hint(email, falhas)`, ver `supabase/manual/pistas-do-guia.sql`). As pistas vivem na base de dados: a função só responde para o email do guia (para os outros vem vazia) e a tabela não se lê diretamente. As tentativas falhadas contam-se na página (recomeçam ao recarregar). **A palavra-passe do guia nunca fica no repositório.** O Supabase exige um tamanho mínimo de palavra-passe (8): por isso a palavra-passe do guia no Supabase é a palavra escrita duas vezes, e o ecrã de entrada completa o que a pessoa escreve (`guidePassword`: sem espaços, em minúsculas, repetido) **só quando o email é o do guia** (`is_guide_email`); para todos os outros a palavra-passe vai como foi escrita.
- O guia é um puzzle por passos (ver "O puzzle do guia").
- Conta de teste local: `guia@contigo.test` (criada por `scripts/create-local-users.mjs`, que a marca como guia).

## Voltar de um documento (PDF) à viagem

No iPhone, ao fechar um documento aberto fora da app, a PWA pode reabrir de raiz, no Início. Para voltar ao sítio onde se estava: ao abrir um documento (`TripDocsService.open`), a app guarda um **ponto de regresso** (`ReturnPointService`, no telemóvel: a página, e a viagem cujo detalhe estava aberto por cima). Se a app abre pouco depois (até 20 minutos), `ReturnToViewService` volta à página e reabre a viagem, uma única vez. Se a app não chegou a recarregar (voltou ao primeiro plano com a mesma página), o ponto apaga-se. Só repõe quando a app abriu no Início ou já na página guardada; se a pessoa já está noutro sítio, não mexe. Lógica pura em `return-point.logic.ts`.

## O guia e o pedido (versão simples)

Depois de se ver o puzzle de 13 passos e achar que era artificial, o guia ficou mínimo, e o momento é falado e físico (o ramo, a carta, a música no Spotify normal, o anel). O telemóvel entra só duas vezes:
- **No jantar:** ela descobre a palavra-passe no ecrã de entrada (pistas na base de dados; `amor`, escrito curto e completado pela app). O guia abre num **ecrã de espera** ("Até logo, amor. Logo, no quarto, tenho uma coisa para ti."), sem botões.
- **Depois do "sim":** o dono carrega ~2,5 s no **topo do ecrã** (zona secreta) e escreve o código de salto; aparece **CONTIGO SEMPRE** a brilhar; tocar na palavra desfaz-a em faíscas e abre o fim: **DIA 01** sobre um girassol enorme, com pétalas a cair. No fim, "Voltar ao início" (discreto, com confirmação).
- O conteúdo (3 passos: `tap` com `wait`, `tap` com `glow`, `celebrate` com `counter`) vive no `guide-content.local.sql`. O motor (foto, texto, contador de pétalas, escolha, cofre, ordem, dedo pousado, palavra, música) continua disponível para quem quiser passos, e o `guide-content.example.sql` mostra todos.

### Dias de namoro (página Nós)
O dia em que começaram a namorar marca-se **uma vez, por SQL** (`supabase/manual/namoro.sql`: tabela `couple_settings`, só de leitura para a app; a conta do guia não a vê): `insert into public.couple_settings (key, value) values ('dating_since', '2026-12-05') on conflict (key) do update set value = excluded.value;`. A página Nós mostra então "O nosso namoro: N dias" (o dia da data é o dia 1; antes da data, ou sem data, não aparece nada). Lógica pura em `couple.logic.ts`, leitura em `CoupleService`.

## O puzzle do guia (motor completo)

Um passo de cada vez, num único telemóvel (o do guia). Tudo o que é conteúdo vive na base de dados e nunca no código (o repositório é público): perguntas, respostas, textos, cartões e as imagens (bucket `guide`).
- **Servidor:** `guide_steps` (conteúdo), `guide_progress` (onde vai a conta do guia) e `guide_settings` (o código de salto) não têm políticas: só se lê pelas funções `guide_state`, `guide_answer`, `guide_advance` e `guide_skip`, que só servem a conta do guia e **nunca devolvem respostas**. Cada resposta certa passa ao passo seguinte; cada errada conta um erro, e as pistas do passo aparecem a partir de N erros. As respostas de texto ignoram acentos, maiúsculas e pontuação (`guide_norm`). Migração `20261205100000_guide_puzzle.sql` (manual: `guia-puzzle.sql`; o `guia-tudo.sql` junta a conta, as pistas e o puzzle numa só corrida, pela ordem certa).
- **Tipos de passo:** `photo` (foto que fica mais nítida a cada erro), `text`, `choice` (escolher uma de várias opções), `safe` (cofre de dígitos), `order` (cartões por ordem, com setas), `hold` (dedo pousado: o texto aparece palavra a palavra e desvanece se se largar), `word` (a palavra final), `tap` (um toque; com `style: dim` o ecrã fica quase preto com uma luz que respira, com `glow` brilha uma palavra que se toca) e `celebrate` (o fim: girassóis a cair e a mensagem). Cada passo pode acender uma **letra** na fila de cima (SEMPRE), e uma linha fina de progresso no topo vai enchendo (esconde-se nos ecrãs calmos do final).
- **O final (sem segundo telemóvel):** "Senta-te" (`tap`, dim) → "Ouve" (`tap`, dim: ela toca quando ele acabar de falar) → "Vira-te" (`tap`, glow: SEMPRE brilha; tocar na palavra lança o fim) → `celebrate`. A pergunta faz-se de viva voz.
- **Emoção (a camada de baixo):** o guia é uma pequena experiência e não um formulário. Fundo vivo (luzes quentes que derivam e pólen a subir; escurece nos ecrãs calmos), títulos que se escrevem letra a letra, "Camada N de 6", e **a cada camada resolvida o passo brilha, o ecrã escurece e nasce a letra no meio, com faíscas e uma frase, antes de subir para a fila** (as letras viram como cartas). A palavra final mostra o que o conteúdo mandar (`reveal`, por exemplo "Contigo sempre"). Os sons são sintetizados na hora (`GuideFx`: sinos, um coração a bater no dedo pousado, o cofre a abrir, um acorde no fim; sem ficheiros) e há vibração leve (no iPhone, o truque do interruptor, só nas versões recentes); um botão no canto liga e desliga o som. Cada tipo de passo tem o seu gesto: girassol que ganha pétalas com +/− (`input: counter`), cofre com rodas e cadeado, opções que se apagam quando erram, setas para ordenar, girassol que abre enquanto o dedo está pousado, e no fim uma explosão de pétalas, um girassol enorme e o contador **Dia 01** (`payload.counter`) que sobe de 0 ao valor. O "Voltar ao início" fica fixo ao fundo, sem mexer no centrar. Tudo está centrado na vertical (o bloco das letras e do passo). Os teclados acompanham o campo: o cofre abre o numérico ao tocar nos números (e as rodas seguem o que se escreve), e as respostas de texto aceitam `keyboard: "numeric"`.
- **A palavra:** a fila SEMPRE fica no topo e o passo da palavra pede a outra metade (CONTIGO). Ao acertar, o ecrã escurece, CONTIGO escreve-se no meio e as letras de SEMPRE saem do topo, descem e poisam por baixo (`GuideJoin`, a partir de `payload.reveal`); o ecrã "Vira-te" mostra CONTIGO SEMPRE. Com `input: tiles` a palavra monta-se com as letras acesas.
- **Música:** o passo `song` põe a moldura do Spotify (só aceita um código ou endereço de música válido). O som é do Spotify, sem ficheiros no código: sem sessão do Spotify no browser toca um excerto de cerca de 30 s; com sessão, a música inteira. Há sempre o "Continuar" e uma ligação para abrir no Spotify.
- **Voltar ao início:** no ecrã final há sempre um "Voltar ao início", discreto e com um segundo toque para confirmar (`guide_restart`, que o servidor só aceita no fim do puzzle). Serve para recomeçar e para ensaiar sem SQL.
- **Luz amena:** o guia é sempre escuro e quente (sem branco puro, animações lentas), seja qual for o tema da app, e o ecrã não apaga (Wake Lock, onde o sistema deixa).
- **Se algo correr mal:** carregar 2,5 s na fila de letras abre um campo para o código secreto (`guide_settings.skip_code`) que salta o passo de agora. Os passos `dim` e `glow` não têm fila de letras (nem salto).
- **Conteúdo e ensaio:** o conteúdo escreve-se num ficheiro só do dono, fora do repositório (`supabase/guide-content.local.sql`, a partir de `guide-content.example.sql`) e corre-se no SQL Editor; as imagens vão para o bucket `guide` pelo painel de Storage. Para ensaiar, a linha comentada no fim do exemplo repõe o progresso da conta.

## Documentos da viagem

- No detalhe da viagem, a secção **Documentos** (a seguir ao Roteiro) tem **post-its** (texto até 600 caracteres, 5 cores, fixar no topo) e **ficheiros** (PDF e imagens até 10 MB: bilhetes, reservas, seguros).
- Os post-its são sempre claros, com letra escura, também no modo escuro, e levemente inclinados: é o que lhes dá o ar de papel. Os novos saem de cores diferentes (rodam).
- Os ficheiros vão para o bucket privado `trip-documents` (`<viagem>/<documento>.<extensão>`); o nome verdadeiro e a nota ficam na tabela `trip_documents`. Abrem-se com um link temporário (10 min), numa janela aberta no toque (o iOS bloqueia janelas abertas depois de esperar).
- Apagar a viagem apaga também os ficheiros do bucket (`TripDocsService.removeFilesOfTrip`).
- SQL: `app/supabase/migrations/20261118100000_trip_documents.sql` e a versão repetível `app/supabase/manual/documentos.sql`.

## O coco e os depósitos

O coco é **tudo o que os dois têm para gastar agora**: o que sobrou dos meses fechados, mais o que entrou este mês
(as dotações de cada um e os depósitos), menos o que já se gastou. Pôr dinheiro faz o número subir no mesmo instante.
O ecrã Despesas mostra a conta à vista (de trás, dotações, depósitos, gasto) e tem "Como funciona o coco". Os
depósitos (`onion_deposits`) são dinheiro avulso, com dia e nota, que conta para o mês desse dia; um depósito marcado
para depois de hoje só conta quando chegar. A lógica vive em `core/expenses.logic.ts` (`coco`, `monthlyLedger`) e
`core/deposits.logic.ts`.

## O Coqueiro (o mealheiro da casa)

Pedido a 26 dez `[confirmado]`: além do Coco, que é das viagens, um **Coqueiro** para juntar dinheiro para a casa dos dois.
O resto desta secção é `[proposta]`.

- **À parte do Coco:** nada passa de um para o outro, e as contas do Coco não mudam. É um registo, não é dinheiro real.
- **O desenho** (`app-palm`): um coqueiro que cresce até ao objetivo, com um coco por cada 10%. A casa ao lado está
  apagada e acende-se quando se chega lá. Gradiente próprio `--ct-palm`, `135deg, #0B3B2C → #1B7748`.
- **O ecrã** (`/house`): o total, a barra e o que falta, "Regar o coqueiro" (pôr), o objetivo, o que cada um juntou e os
  movimentos. No mesmo formulário escolhe-se Pôr ou Tirar; não se tira mais do que lá está. Tocar num movimento corrige-o.
- **O objetivo é opcional** e um só para os dois. Sem ele, mostra-se o total e o coqueiro fica pequeno.
- **No Início, um só cartão para os dois mealheiros** (`app-pots-card`, pedido a 26 dez `[confirmado]`): o Coco em cima e o
  Coqueiro em baixo, ao lado de "Madrid agora"; cada metade abre o seu ecrã. O gasto do mês por extenso fica nas Despesas.
- **Onde se chega:** cartão no Início, linha em Nós e entrada no menu do computador.
- **Novidades e avisos:** pôr ou tirar avisa o outro, no assunto Despesas (`house_in`, `house_out`).
- **Base de dados:** `house_savings` e `house_goal` (`supabase/manual/coqueiro.sql`). Sem o SQL corrido, a metade dele no
  Início não aparece e o ecrã diz que não abriu; o resto da app não é afetado.

## Voltar (gesto do sistema)

O gesto de voltar (deslizar da borda no iPhone) anda para trás no histórico do navegador; o gesto próprio do Ionic
nunca arranca nesta app (as páginas ficam em pilhas diferentes), por isso não o usamos. `core/back-gesture.service.ts`
trata de dois casos: (1) com uma janela aberta, voltar **fecha a janela** (cada janela guarda uma entrada no histórico
que sai quando fecha) e não muda a página por baixo; (2) quando volta o sistema, a app não acrescenta a sua animação
por cima da do sistema. A seta da página (`appBack`) continua a animar como antes.

## Novidades

O que cada um foi fazendo na app, para o outro ver quando volta. Quem escreve é a base de dados (gatilhos em
`log_activity()`, tabela `activity`), nunca a app, por isso não há como registar o que não aconteceu. A app só lê,
mostra **o que o outro fez** (não o que fez a própria pessoa) e marca "lido" em `profiles.activity_read_at` com a data
da novidade mais recente (hora do servidor). Entradas: o sino com contagem e o aviso no Início, a página `/activity`
(por dia, com o que é novo destacado) e, no computador, o menu lateral. Novidades iguais e seguidas do mesmo autor na
mesma viagem juntam-se ("registou 3 despesas"). Lógica em `core/activity.logic.ts`.

## Vales

Cartões que um dá ao outro ("Vale uma massagem de 20 minutos"), em `/vouchers`. No Início há um cartão com os
vales que cada um tem para usar (os emojis, e um aviso quando pediram um a quem está a ver); também se chega pela
página Nós, pelo menu lateral e pelo "+". Cada vale tem emoji, título, detalhes opcionais, para quem é e uma validade opcional ("Vale até"; o
próprio dia ainda conta, e a partir de 7 dias antes fica a amarelo). Duas abas: **Para mim** (os que me deram) e **Que
dei**. Quem tem o vale toca em "Quero usar" e o outro recebe a novidade; qualquer um dos dois o dá como **Cumprido**,
e aí sai da lista com uma animação e passa para "Já cumpridos", em baixo. Também se pode dar um vale a si próprio (um
vale prometido que se quer deixar escrito).

Um vale pode valer **várias vezes** ("3 massagens", até 10): o bilhete mostra uma bolinha por vez e "Faltam 2 de 3", e
no Início o emoji leva "×2". Cada "Cumprido" conta uma vez e o vale volta a "por usar"; só na última fica cumprido.
Quem conta as vezes é a base de dados (`used` só o gatilho muda), e quem deu não pode baixar as vezes para menos do que
as já usadas. Cada vez usada gera a novidade `voucher_used` ("usou uma vez… faltam 2"). SQL para o remoto em
`supabase/manual/vales-varias-vezes.sql`.

Regras na base de dados (`vouchers`, `vouchers_guard()`): os dois veem todos; o título, os detalhes, o emoji, a
validade e para quem é só os muda quem o deu; pedir (ou desistir de pedir) só o faz quem o tem; só quem deu apaga. As
novidades `voucher_added`, `voucher_requested` e `voucher_done` vêm do gatilho `log_activity()`. A conta do guia não
vê nada. Lógica em `core/vouchers.logic.ts`; SQL para o remoto em `supabase/manual/vales.sql`.

## Navegação como numa app nativa

- Os ecrãs de detalhe (Viagens, Despesas, Por ir, Vales, Ideias, Definições, Novidades) abrem dentro do separador de onde se veio: "/us/vouchers", "/home/trips". Entram a deslizar da direita por cima do separador, a barra de baixo continua com esse separador aceso, e voltar desliza para trás.
- "/vouchers" sozinho (links antigos, menu lateral, novidades) vai para o separador em que se está; sem nenhum, para o "Nós".
- Tocar no separador em que se está volta à raiz dele. Trocar de separador volta ao ecrã onde se tinha ficado nesse separador.
- As entradas em escada (.ct-rise / .ct-pop) só se veem na primeira visita a cada ecrã; ao voltar, os cartões já lá estão.
- As páginas carregam-se em segundo plano depois do arranque, para o primeiro toque não esperar pela rede.
- O ecrã de abertura sai assim que a app está pronta (sem tempo mínimo; no Início espera pelos dados no máximo 1,2 s).

## Aviso diário da contagem

- Todas as manhãs, a partir das 9h da casa de cada um (Porto: hora de Lisboa, Madrid: hora de Madrid; nunca depois das 21h), chega um aviso: "Faltam 3 dias · Para o vosso encontro (5 dez)". No próprio dia, "Hoje é o dia! 🎉". Já a decorrer ou sem nada marcado, não há aviso. Um por dia, por pessoa.
- A função `daily-countdown` corre de hora a hora (pg_cron, aos 5 minutos) e escolhe o próximo encontro ou viagem com data confirmada, como o Início. É o quarto assunto das notificações ("Contagem"), que se liga ou desliga por telemóvel em Definições › Notificações.
- O aviso da contagem **não mexe no número do ícone** (o iPhone só deixa pôr um número no canto, nunca trocar o logótipo pelos dias): o número é o das novidades por ver. Uma contagem em grande só se faz com um widget (por exemplo, a app Scriptable a ler um endereço da app).
- Depois de mexer nas funções: `node scripts/bundle-functions.mjs` gera os ficheiros para colar no painel (`supabase/manual/*.painel.ts`).

## Versão da app

- Cada deploy carimba uma versão "1.0.<número do deploy>" (o maior.menor vem do `version` do package.json e muda-se à mão numa novidade grande; o número sobe sozinho). Guarda-se dentro da app (`core/version.ts`) e no servidor (`version.json`, escrito por `scripts/write-version.mjs` no passo "Marcar a versão" do deploy; não vai para o git).
- Em Nós (em baixo) e nas Definições vê-se "Versão 1.0.87 · 2 dez, 14:35 · a182c3f" com um estado: **A mais recente** (verde), **Há nova: 1.0.88** (laranja, com o botão "Atualizar agora" em Nós e nas Definições, um cartão no topo do Início com o mesmo botão, e um pontinho laranja no separador "Nós" e no menu lateral, para avisar mesmo noutros ecrãs), **Sem rede para verificar** ou **A verificar…**.
- A app pergunta ao servidor (sem usar a cópia guardada) ao abrir e sempre que volta ao primeiro plano. Em desenvolvimento (`npm start`) a versão é "dev" e não compara nada.

## Notificações

- **Tudo o que está no sininho (Novidades) vira um aviso no telemóvel**, com a mesma frase. Cada novidade (tabela `activity`) dispara um gatilho (`activity_push`) que chama a Edge Function `send-push` através do pg_net. A função marca a novidade como enviada (`push_sent_at`, uma vez cada), escolhe o texto na língua de quem recebe e envia ao outro membro do casal, só aos telemóveis com esse assunto ligado. Se o serviço de push diz 404/410, a subscrição é apagada. Avisos do mesmo tipo substituem-se uns aos outros (`tag`), para uma rajada não encher o ecrã de bloqueio.
- As frases vêm das traduções das novidades (`public/i18n`): `node scripts/make-push-texts.mjs` gera `supabase/functions/_shared/push-texts.ts`, e `node scripts/bundle-functions.mjs` gera os ficheiros para colar no painel (`supabase/manual/*.painel.ts`).
- Assuntos, ligados ou desligados por telemóvel em Definições › Notificações (uma linha "Escolher que avisos · 6 de 6 ligados" que abre uma lista com um interruptor por assunto): Vales, Encontros, Despesas (despesas e coco), Viagens (tudo o que é de uma viagem: planos, alojamentos, transportes, roteiro, documentos, post-its, fotos), Ideias e sítios, e Contagem (ver abaixo).
- **O número no ícone é o do sininho**: as novidades por ver. Cada aviso leva esse número e o service worker (`public/sw.js`: o do Angular mais um `setAppBadge`) põe-no no ícone; com a app aberta, `BadgeService` mantém-no certo e apaga-o quando se veem as novidades. O aviso da contagem não mexe no número. O iPhone só mostra o número com as notificações autorizadas, e só muda quando chega um aviso ou se abre a app.
- O service worker abre a página certa ao tocar (`navigateLastFocusedOrOpen`, relativo ao âmbito da app).
- No iPhone só funciona com a app instalada no ecrã principal, e a autorização só se pede a partir de um toque. Ao abrir a app, se este telemóvel ainda pode ligar os avisos, aparece um cartão em baixo (\"Não percas nenhum aviso\") com \"Ativar notificações\" e \"Agora não\" (volta ao fim de 7 dias).
- A chave pública (VAPID) está em `core/push-config.ts`; a privada e o contacto estão nos segredos do Supabase (`VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`).

## Estou a pensar em ti

- Um coração discreto na barra de cima do Início (entre o sino e o tema). Ao tocar, aparece uma pergunta ("Mandar um toque a Lucía? · Lucía vai receber um aviso: «Diogo está a pensar em ti 💗»") com "Agora não" e "Mandar 💗". Depois de mandar, sobem uns coraçõezinhos e aparece "Enviado 💗 Lucía já sabe".
- Quando é a Lucía a mandar, o coração fica **preenchido e a bater** (em tempo real). Ao abrir a pergunta, ela diz "Lucía está a pensar em ti 💗 · Mandou-te um toque há 5 minutos. Queres mandar um de volta?" e o coração volta a ficar vazio (a hora do último toque visto fica guardada neste telemóvel).
- O toque é uma novidade (`thought`): aparece no sininho do outro ("Lucía está a pensar em ti 💗"; vários seguidos juntam-se) e daí sai o aviso no telemóvel, no assunto "Toques". Quem o cria é a função `send_thought()` (manual/pensar-em-ti.sql): só um por minuto, e recusa a conta do guia.

## Barra de baixo

- **Só ícones** (sem o texto por baixo): a barra é mais baixa (49 px, como as barras do iOS, + a margem do iPhone) e mais leve. O separador escolhido tem o ícone **cheio**; os outros ficam com o ícone de contorno. Os nomes continuam lá para os leitores de ecrã (`aria-label`). O "+" sobe 12 px acima da barra, como antes.

- A barra tem fundo **opaco** (sem transparência nem desfoque) e continua a pintar para baixo, até ao fim do ecrã, e o espaço do "+" (`.fab-gap`) também tem fundo: no iPhone, onde a barra não pintava via-se o cinzento da janela (uma coluna atrás do "+" e uma faixa junto ao indicador de início). O `index.html` põe uma cor de fundo à pressa para não piscar; depois de arrancar, essa cor sai (`main.ts`) e manda o tema (`html { background: var(--ct-bg) }`).
- O botão "+" fica **fora** da barra (fixo, por cima dela, a meio): dentro dela, com o fundo meio transparente, no modo claro a coluna do botão ficava sem fundo e via-se um retângulo cinzento. A barra guarda o lugar dele (`.fab-gap`).

## O contador até à chegada

- O contador do Início (dias, e a menos de 24 h horas e minutos) conta **até ao momento da chegada**, nunca até à meia-noite do dia.
- **Encontro:** a "Hora da chegada" que se põe ao marcar o encontro. **Viagem:** a hora de chegada da ida escolhida (no fuso do destino, se o houver); se há duas idas escolhidas (uma de cada casa), conta até chegar a última, que é quando os dois estão juntos.
- **Sem hora de chegada não se conta em horas:** conta só por dias ("amanhã", "hoje"), porque não há momento até ao qual contar. O aviso da manhã do servidor também só diz dias.

## Faixa de cima na app instalada

- A faixa de cima (`.ct-status-band`) é da cor da página (branca no claro, escura no escuro), com a altura da barra de estado do iPhone.
- Experimentou-se uma faixa da cor da marca no modo claro (para o texto branco da barra de estado se ler sem o escurecimento que o iPhone põe atrás dele), mas não agradou e voltou-se ao branco.
- Consequência: no modo claro, na app instalada, o iPhone desenha um degradê cinzento atrás das horas e da bateria (o texto é branco, por causa de `apple-mobile-web-app-status-bar-style: black-translucent`). Para o tirar sem faixa colorida, a saída é `default` (texto escuro na barra de estado), que segue o modo do telemóvel e não o da app, e obriga a reinstalar a app.

### Barra de estado com texto escuro (em experiência)

- Agora `apple-mobile-web-app-status-bar-style` é `default` (em vez de `black-translucent`): a barra de estado do iPhone tem texto escuro numa barra da cor da página, e o iPhone deixa de pôr o degradê cinzento atrás das horas. Segue o modo do **telemóvel**, não o da app. Só vale depois de apagar e voltar a instalar a app.
- Se correr mal (por exemplo, app escura com o telemóvel claro), voltar a `black-translucent` no `index.html`.

## A carta (leitura)

- Cada página abre com um pequeno enfeite (um losango rosé entre dois pontos). (Experimentou-se uma letra capitular no início de cada página, e não agradou: foi retirada.) Os parágrafos têm mais espaço entre si e quebram de forma equilibrada (sem linhas órfãs, e uma palavra com hífen, como "escolhi-te", nunca se parte entre linhas).
- **Frases curtas** (até 32 letras: "Não é.", "Mas sei que sinto.", "Para sempre.") ficam maiores e cor-de-rosa, como um suspiro.
- No conteúdo (`guide-content.local.sql`), cada frase é um parágrafo, e `---` marca onde acaba uma página. As palavras são do dono; só se arruma a estrutura.

## Momentos (fotos que duram 24 horas)

- **No topo do Início, no lugar das histórias das viagens (26 dez)** `[confirmado]`: primeiro o círculo tracejado para partilhar;
  depois o outro, com o aro e o ponto verdes se está online ou há quanto tempo esteve; a seguir **um círculo por cada momento**
  do outro. Tocar num abre esse e segue para os seguintes. Substitui também o cartão "Momentos".
  - `[proposta]` Os por ver vêm primeiro, com aro em gradiente e desfocados. Os meus ficam juntos num só círculo, no fim ("Os teus").
  - Online: a app diz "estou cá" de minuto a minuto enquanto está à vista; passados dois minutos sem notícias, já não está.
  - As histórias das viagens continuam, no botão "Passar" das Memórias. O registo de uma viagem feita está no "+" e nas Memórias.
- **Respostas (26 dez)** `[confirmado]`: cada momento tem uma conversa, com texto ou um emoji de um toque, por cima da foto. Os dois
  podem responder, e o momento espera enquanto se escreve. Uma bolinha com o número marca as por ler. O outro recebe novidade
  e aviso. As respostas (e o texto delas nas novidades) desaparecem com o momento (`moment_replies`, `manual/momentos-respostas.sql`).
- **Partilhar:** o botão da **câmara** (o principal, cor-de-rosa) abre logo a câmara do telemóvel (`capture`), sem perguntar de onde vem a foto; ao lado, um botão mais discreto abre a **galeria**. (Desde 26 dez há só o círculo tracejado, e é o iPhone que pergunta: câmara ou galeria.) "Juntar outro" e o convite do cartão vazio também abrem a câmara; depois a foto em grande, uma legenda opcional (até 80 letras) e "Partilhar". A foto é comprimida como as das viagens. Depois de partilhado, um momento **não se muda: só se apaga ou se junta outro**.
- **Ver:** ecrã inteiro como as histórias (barras, tocar para avançar ou voltar, segurar para pausar, deslizar para baixo para fechar), a foto inteira com o fundo desfocado, "há 3 horas · desaparece em 20 h". Começa no primeiro por ver e marca-o como visto. Nos do outro há um **coração** (um por momento); nos meus, "Vista por Lucía às 14:32 💗" (ou "Ainda não vista"), **apagar** e **juntar outro**.
- **24 horas:** a base de dados só mostra os momentos que ainda não passaram das 24 h (`expires_at`); a função `daily-countdown`, que já corre de hora a hora, apaga os expirados e as fotos deles.
- **Regras (manual/momentos.sql):** cada um partilha só na sua pasta do bucket privado `moments` e nunca com mais de 24 h; ninguém edita; só quem partilhou apaga; só se marca como visto (e dá coração) um momento do outro; quem partilhou vê quem viu; a conta do guia não vê nada.
- **Novidades e avisos:** "Lucía partilhou um momento 📸" e "Lucía adorou o teu momento 💗" aparecem no sininho e chegam como aviso no telemóvel (assunto "Momentos" nas Definições).

### Vídeos nos momentos (até 30 s)

- A câmara e a galeria aceitam foto **ou vídeo** (na câmara do iPhone muda-se para "Vídeo"). Um vídeo sobe tal como foi gravado (não se comprime no telemóvel): **até 30 s** (com meio segundo de folga) e **até 50 MB**; acima disso, uma mensagem clara (gravar mais curto, ou em 1080p). A app lê a duração e tira a primeira imagem como capa (`core/video-poster.ts`), que é a pré-visualização desfocada do cartão, com "▶ 0:23".
- No visualizador o vídeo toca **com som** (se o telemóvel não deixar sem um toque, começa sem som); a barra dura o tempo do vídeo, segurar pausa, passa ao seguinte quando acaba, e há um botão para tirar ou pôr o som. Marca-se como visto quando começa a tocar.
- Base de dados (`manual/momentos-videos.sql`): `kind` (`photo`/`video`) e `duration_ms` (obrigatória num vídeo, até 31 000), e o bucket aceita `.mov`/`.mp4`/`.webm` até 50 MB. A limpeza das 24 h apaga o vídeo e a capa como as fotos.
- O envio mostra a percentagem e tenta uma segunda vez se a rede cair (recomeça do princípio, não retoma).
- **Robustez no iPhone (26 dez):** a capa é um extra (se o telemóvel não der a primeira imagem, usa-se um fundo liso), o tipo do ficheiro
  sai sempre da extensão, e os links renovam-se com a app aberta. Por confirmar num iPhone real.

## O dia do outro

- Na página Nós, no cartão do outro, por baixo da cidade: "18:35 · ☁️ 9° · nublado", a hora e o tempo agora na cidade dele (Porto ou Madrid, a "casa" do perfil).
- **No Início, um cartão "Madrid agora"** (a cidade do outro) ao lado do Coco, os dois a meia largura como widgets: a cidade e a fotografia do outro, a hora em grande, e o tempo (emoji, temperatura e "nublado"). As cores do cartão são as do céu de lá: azul de dia, azul-noite de noite, cinzento com chuva, etc. Toca para ir ao cartão do outro, em Nós. A Coco, ao lado, fica compacta (sem as fotografias, número mais pequeno). A cidade do outro é a que ele escolheu no perfil; se não escolheu, assume-se a contrária à minha (um no Porto, o outro em Madrid, `ProfileService.partnerHome`). Sem nenhuma das duas, o cartão não aparece e o Coco volta à largura toda. (Antes experimentou-se uma linha fina por baixo da barra de cima, e não agradou.)
- A hora é a do fuso da cidade (Madrid uma hora à frente de Lisboa no inverno) e muda ao minuto. O tempo vem do Open-Meteo (gratuito, sem conta, sem chave): só lhe vai o centro da cidade, nada sobre vocês. Pergunta-se de 15 em 15 minutos (é quando o serviço atualiza) e quando a app volta ao primeiro plano; o último fica guardado no telemóvel para aparecer logo, e deixa de se mostrar se tiver mais de 3 horas (sem rede).
- De noite, céu limpo é 🌙. Os tipos de tempo vêm dos códigos meteorológicos (WMO), traduzidos em pt, es e en (`core/weather.logic.ts`).

## Início compacto (cabem três cartões)

- Objetivo: num iPhone 17 (402×874) e num 15 Plus (430×932), com a barra de estado e o indicador de início, ver de uma vez o cartão do próximo encontro, os Momentos e o Coco/"Madrid agora".
- As medidas verticais principais **acompanham a altura do ecrã**, com mínimo e máximo: o número grande do encontro (56–72 px, 7,6 % da altura), os círculos das histórias (`--ring`: 58–74 px), as margens de cima e de baixo do cartão do encontro e o espaço antes do botão. O texto não muda de tamanho (ficaria ilegível num ecrã pequeno).
- O cartão do encontro tem a data numa linha só (com "…"), um botão um pouco mais baixo e margens mais justas (215 → ~180 px). O aviso das novidades fica numa linha ("Lucía fez uma coisa…" e a seta). Os Momentos vazios são uma linha só.
- Medido: no iPhone 17 o par Coco/Madrid acaba 35 px antes da barra de baixo; no 15 Plus, 84 px.

**Momentos e avisos (feito, 7 dez):** ver um momento do outro limpa o aviso dele sem ser preciso abrir as Novidades: o sininho e o número no ícone só contam avisos de "momento novo" cujo momento ainda não vi (`momentHandled`, em `activity.logic.ts`; o aviso e o momento têm o mesmo instante, por nascerem na mesma transação). Um momento que já desapareceu também deixa de contar. Ao ver o último, fecha-se o aviso que ficou no ecrã do telemóvel (`tag: moment_added`, via `getNotifications`). O coração que recebes num momento teu continua a limpar-se ao abrir as Novidades.

**O sininho limpa os avisos do telemóvel (feito, 10 dez):** abrir as Novidades fecha todos os avisos que ficaram no ecrã de bloqueio / centro de notificações (a contagem da manhã incluída), porque ficarem lá depois de vistos enganava. Também saem os que cheguem com o ecrã aberto, ou ao voltar à app nesse ecrã (`closeShownNotifications`, em `core/shown-notifications.ts`; os momentos usam a mesma função, só para o seu assunto). Por confirmar num iPhone: o WebKit já teve falhas em `getNotifications()`.

**Fotos dos momentos: qualidade e câmara (feito, 9 dez):** os momentos usavam o mesmo limite das fotos de viagem (lado maior 1600 px, alvo de 300 KB, qualidade até 0,4), por isso ficavam pastosos em ecrã inteiro. Agora têm perfil próprio (`MOMENT_PROFILE` em `photos.logic.ts`: 2560 px, alvo de 2,5 MB, qualidade de 0,92 a 0,66); as fotos de viagem não mudam (`TRIP_PROFILE`). A redução faz-se por metades (`draw` em `image-compress.ts`), porque reduzir uma foto de 12 MP de uma só vez dá serrilhado no Safari. A foto ignorada à primeira: o `<input type="file">` era criado e deitado fora a cada toque, sem nunca entrar no documento, e o iPhone podia largá-lo enquanto a câmara estava aberta. Agora há um só, criado uma vez e deixado fora do ecrã (`picker()` em `moments-flow.service.ts`).

**A caminho (feito, 8 dez):** nos dias de **ida** (o primeiro dia da viagem ou do encontro) e de **volta** (o último), quem viaja vê no Início um cartão (`app-journey-card`, logo a seguir ao cartão grande) com três passos: **Vou a caminho**, **Aterrei** (de avião, ou quando não se sabe o meio; nos outros meios diz **Cheguei à cidade**) e **Cheguei** (na volta, "…a casa"). O passo seguinte vem destacado; podem saltar-se passos. **Vou atrasado** abre +15 min, +30 min, +1 h, que se somam (máximo um dia); com a hora de chegada do roteiro (viagem) ou do encontro, a chegada prevista passa a incluir o atraso (`eta_at`, escrita no fuso do destino). Num encontro viaja quem não mora lá (os dois se é "noutro sítio" ou se ainda não escolheram onde moram); numa viagem, cada um avisa a sua. Num dia que é de ida e volta, a volta só aparece depois de chegar. O outro vê por baixo uma linha ("Lucía já está na cidade · atrasada 45 min · chega previsto às 18:40") enquanto está a caminho e durante 3 h depois de chegar; nada se mostra com mais de 36 h. Tabela `journeys` (uma linha por pessoa, viagem/encontro e sentido; só o próprio escreve; o guia não vê; SQL em `app/supabase/manual/a-caminho.sql`); quem escreve as novidades é o gatilho `log_journey_activity` (tipos `journey_departed|landed|arrived` mais `_back`, e `journey_delayed`), por isso cada passo vira também um aviso no telemóvel (assunto novo **A caminho**, ligável nas Definições) e uma linha nas Novidades. Sem localização em tempo real, de propósito. O contador grande do Início não muda (continua a contar até à hora prevista); o "já estão juntos" só se vê neste cartão.

**Anular um passo (feito, 11 dez):** carregar em "Cheguei" sem querer não tinha volta. Agora há "Anular «…»" no cartão, que apaga o passo mais avançado (um de cada vez, até ao início), e "Sem atraso" junto aos "+15/+30/+1 h". Anular não avisa o outro; um gatilho (`a-caminho-anular.sql`) tira das Novidades a notícia que tinha nascido desse passo. O aviso que já chegou ao telemóvel não se chama de volta: sai quando o outro abrir o sininho.

## Tarefas (fase 1, 11 dez)

O quadro dos dois, que substitui as Ideias. **Estados:** Ideias → Por fazer → Em curso → Feito. **Cada tarefa:** título (o único campo obrigatório), quem trata (eu, o outro, os dois, por decidir), prazo, passos, ligação a uma viagem ou encontro e notas.

- **Telemóvel:** um separador por estado; muda-se o estado dentro da tarefa. **Computador (≥ 1040 px):** quatro colunas, com arrastar.
- Numa tarefa que já existe, o estado e os passos guardam-se logo ao tocar; o resto com "Guardar", e só se escrevem os campos mudados (para não apagar o que o outro mudou entretanto).
- Os dois criam, mudam e apagam. Filtros: Todas, Minhas, Do outro (as "dos dois" aparecem nos dois).
- As ideias antigas passaram para o quadro (`tarefas.sql`): por ver → Ideias, a fazer → Por fazer, feita → Feito. A tabela `ideas` fica na base de dados até se confirmar que correu bem. Os endereços `/ideas` vão para `/tasks`.

**Fase 2 (11 dez):** três avisos e um cartão.

- **Dão-te uma tarefa** (sozinho ou aos dois) e **concluem uma em que entras:** aparece nas Novidades e chega ao telemóvel, no assunto "Tarefas". Se a tarefa voltar atrás, for tirada à pessoa ou for apagada, a novidade desaparece.
- **Prazo hoje:** de manhã, à mesma hora da contagem, um aviso com as tuas, as dos dois e as que ainda ninguém agarrou.
- **"As tuas tarefas" no Início:** até três por fazer ou em curso, **no fim da página** (não é para ter destaque); sem nenhuma, não aparece.
- Para publicar: `tarefas-avisos.sql`, depois as funções `send-push` e `daily-countdown` (ficheiros `.painel.ts`), depois o push.

**Início mais limpo (11 dez):** saiu o rodapé "Informação atualizada pela última vez…" (Início, Nós e Definições) e a faixa "Lucía fez N coisas desde a última vez" por baixo do cabeçalho. As novidades ficam só no sininho (com o número) e na página Novidades.

## Modo Quarto (refeito a 20 dez)

Um canto só dos dois, com outra cara (sempre escura, tons de vinho) e fora das barras da app. **Entrada escondida:** carregar sem largar no logótipo "Conti·GO" (no Início, ou no menu lateral no computador). Nada mais na app o mostra: nem separador, nem cartão, nem novidades, nem avisos.

A primeira versão (Sim/Não/Talvez, cartas, roleta) parecia um questionário. Refez-se com menos coisas, mais animação e conteúdo melhor: **o contador, Verdade ou Consequência e Dados**. O que estava guardado do Sim/Não/Talvez fica na base de dados, sem uso.

- **PIN obrigatório** de 4 algarismos. Cria-o quem entrar primeiro; muda-se lá dentro com o atual. Guarda-se cifrado (`intimate_settings`, só pelas funções); ao fim de 5 erros fica fechado 5 minutos. O modo fecha ao sair.
- **Segundo plano:** quando a app sai do ecrã, tapa-se logo (também no seletor de apps). Se voltar em menos de 3 minutos (o ecrã apagou a meio de um jogo), continua; se não, pede o PIN e, depois dele, volta ao jogo onde estava. Durante um jogo, o ecrã não se apaga sozinho (Wake Lock, onde o telemóvel deixa).
- **O nosso contador:** quantas vezes hoje (das 00:00 às 23:59), com + e −, e o **recorde** (o dia com mais vezes; no empate, o primeiro). Passar o recorde dá festa. Uma linha por dia em `intimate_log`, que só muda pela função `intimate_log_add`; os dois veem as mudanças na hora.
- **Juntos ou à distância** (escolhe-se no início do Quarto):
  - **Juntos:** um telemóvel, os dois; o jogo vive só nesse telemóvel.
  - **À distância:** em videochamada, cada um no seu telemóvel, numa sala partilhada (`intimate_room`, em tempo real) que guarda só o estado (ids, vez, tempo), nunca textos. Aparece "Lucía está à tua espera em Dados · Entrar".
  - Cada carta e face de dado diz onde faz sentido (`mode`: juntos, à distância ou nos dois), e só sai o que serve.
- **Intensidade:** 🔥 Aquecer (por defeito: começa suave, passa a picante à 6.ª jogada e a ousado à 14.ª, com aviso) ou Suave, Picante, Ousado fixos. Muda-se a meio.
- **Verdade ou Consequência:** quem começa é ao calhas. A carta sai do baralho e vira; as consequências podem ter tempo (anel a contar, vibra no fim). **Passar tem um preço:** sai um castigo (ou "tira uma peça de roupa"). Feito passa a vez.
- **Dados (dados 3D que rolam a sério):** **Carícias** (ação, zona do corpo, tempo; juntos, também quem faz a quem; à distância, quem tem a vez faz em si) e **Posições** (posição com uma explicação curta, e tempo; só juntos). "Começar" põe o tempo a contar; "Lançar outra vez" passa a vez.
- **As nossas cartas:** cada um escreve verdades e consequências (nível e, nas consequências, tempo) que **só saem ao outro**, a meio do jogo, com "✍️ Diogo escreveu esta para ti". Lá dentro vê-se só as próprias (e apagam-se); das do outro, só quantas são. Funções `intimate_card_add` e `intimate_card_delete` (cada um só apaga as suas).
- **O conteúdo não está no GitHub:** vive na base de dados e carrega-se com `manual/quarto-conteudo.local.sql` (ignorado pelo git; há um `quarto-conteudo.example.sql`). Correr outra vez desliga o conteúdo antigo e não toca nas cartas escritas por vocês.
- **Por fazer, se quiserem:** desafios para o próximo encontro, vales +18 e um aviso discreto sem conteúdo.

