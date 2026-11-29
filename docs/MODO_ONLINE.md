# Modo Online — Fases 2 a 10

Situação em 12/11/2026: o modo está aberto para todos (`on_config.public_open = true`). Para fechar de novo:
`update public.on_config set public_open=false;` (volta a valer a lista `on_config.testers`).

## Arquivos

| Fase | SQL (fonte) | Migration | Tela |
|---|---|---|---|
| 2 Partida ao vivo | `supabase/online/02_match.sql` | `20261110180000_online_phase2_match.sql` | `OnlineMatchLive.jsx`, `OnlineSquad.jsx` |
| 3 Leilões | `supabase/online/03_market.sql` | `20261110190000_online_phase3_market.sql` | `OnlineMarket.jsx` |
| 4 Clube | `supabase/online/04_club.sql` | `20261110200000_online_phase4_club.sql` | `OnlineClub.jsx`, `components/MiniGames.jsx` |
| 5 Copa e temporada | `supabase/online/05_cup_season.sql` | `20261110210000_online_phase5_cup_season.sql` | `OnlineCup.jsx` |
| 6 Experiência de clube | `supabase/online/06_experience.sql` | `20261111120000_online_phase6_experience.sql` | todas (ver abaixo) |
| 7 Jogadores reais | `supabase/online/07_real_players.sql` | `20261112120000_online_phase7_real_players.sql` | ver abaixo |
| 8 Preparação para o jogo | `supabase/online/08_preparation.sql` | `20261112130000_online_phase8_preparation.sql` | `OnlinePrep.jsx` |
| 9 Lendas e mercado | `supabase/online/09_market_legends.sql`, `10_legends_data.sql` | `20261112140000_…`, `20261112150000_…` | ver abaixo |

A migration é uma cópia literal do arquivo em `supabase/online/`. Altere o arquivo de `supabase/online/` e copie.

## Decisões tomadas (seção 9 do plano)

Todas ficam em `on_config` e podem mudar sem migration.

| Assunto | Decisão | Onde |
|---|---|---|
| Treino gasta condição | Sim: 6 pontos por sessão; a tela avisa no dia de jogo | `train_cond` |
| Caixa sem dinheiro para salários | A diferença vira dívida; dívida bloqueia lances; receitas pagam a dívida primeiro | `on_money` |
| Leilão | Mudou na Fase 6 (destaques por hora; técnico: 60 min; cada lance garante 5 min; teto de 6 h) | `featured_*`, `user_lot_minutes`, `bid_extend`, `lot_extend_max` |
| Conversão de moedas | 1 moeda = $ 1, sem teto por temporada; limitado ao saldo da carteira | `coin_rate`, `coin_cap` |
| Nomes de jogadores | Mantido o gerador atual | — |
| Horários | 09:00, 10:00, 11:00, 14:00, 15:30 e 17:00 desde a Fase 6 | `on_seasons.slots` |
| Prêmios | Liga: $ 200 mil (1º) a $ 10 mil (12º); copa: $ 120/60/30 mil; moedas na conta: 300 a 10 (+100 pelo título da copa) | `league_prizes`, `cup_prizes`, `league_coins`, `cup_coins` |
| Segurança | Revogar o token de acesso do Supabase usado nesta etapa | painel do Supabase |

## Como o motor online foi gerado

`on_clone` lê `mgr_engine_run_v2`, `mgr_ai_manage_v2`, `mgr_do_sub`, `mgr_set_positions`, `mgr_rate` e `mgr_event`
em produção e troca nomes de tabelas e funções. Cada trecho tem de aparecer o número exato de vezes; no fim só
podem sobrar referências às funções puras (`mgr_pick`, `mgr_card_chances`, `mgr_tactical_effect`,
`mgr_tactics_clean`, `mgr_cond_factor`, `mgr_ai_tactics`) e ao tipo `mgr_ep`. Se o motor do modo Temporadas
mudar, a migration falha. Nenhuma função `mgr_*` ou `cw_*` é alterada.

Diferenças em relação ao modo Temporadas: o relógio é real, então expulsão e lesão não param a partida; o lado
presente tem 8 minutos de jogo para trocar o lesionado; os atributos do motor vêm da nota do jogador online
(mesma relação nota → atributo do catálogo, por posição).

## Testes

```bash
npm install --prefix /tmp/pglite @electric-sql/pglite
```

```bash
PGLITE_DIR=/tmp/pglite node scripts/test-online-db.mjs
```

```bash
PGLITE_DIR=/tmp/pglite node scripts/test-online-db.mjs --calibrate
```

O primeiro roda o esquema duas vezes e todos os casos (relógio, abertura, intervalo, fim único, suspensão,
duplo clique, cron, leilões, treino, salários, obras, moedas e uma temporada sandbox inteira com copa e virada).
O segundo também simula 500 partidas. Resultado em 10/11/2026: 2,39 gols, 5,3 amarelos, 0,12 vermelho e
27,6 finalizações por partida (motor Temporadas em produção: 2,9 / 4,0 / 0,1 / 27,3); pior trecho de 5 minutos
9 ms e pior bloco de 45 minutos 57 ms.

Prévia das telas sem Supabase: `npm run dev` e abrir `/tests/preview/online.html?step=3`.
`&live=200` coloca o próximo jogo em andamento (200 s depois do pontapé).

## Publicação

1. Aplicar `02` a `05` em produção, nessa ordem, numa transação, e registrar as quatro versões em
   `supabase_migrations.schema_migrations`.
2. Conferir: `select jobname from cron.job where jobname='on_tick'` e
   `select tick_hooks, finish_hooks from on_config`.
3. Só então publicar o app.
4. Testar na sandbox: assistir uma partida inteira, mexer no time, sair e voltar, dar lance, treinar.
   Para jogos a cada 15 minutos, recriar a sandbox com `p_gap => interval '15 minutes'`.

A abertura para os 5 técnicos (seção 7 do plano) fica para depois do teste na sandbox.

## Fase 6 (11/11/2026): experiência de clube

A Fase 6 redefine funções das fases anteriores com `create or replace`. Os arquivos `01` a `05` não mudaram.

| Assunto | Regra | Onde |
|---|---|---|
| Moldura | O modo usa `AppShell` (coluna de 430 px no computador, como o modo Temporadas). O voltar do topo leva ao Início do modo; sair é o botão "Sair do modo Online" | `OnlineScreen.jsx`, `online-v2.css` |
| Horários | 09:00, 10:00, 11:00, 14:00, 15:30 e 17:00 (padrão de `on_seasons.slots`) | `06_experience.sql` |
| Craques | Cartas com retrato, nota e seis atributos. O id do craque é fixo (`on_star_id`), então a carta mostrada é a do jogador contratado | `on_draft_read`, `on_card`, `OnlineDraft.jsx` |
| Leilões em destaque | Sempre 3 jogadores do sistema (faixas 77–85, 70–77 e 62–70), os mesmos para todos, das 08:00 às 22:59. Cada um fica até a virada da hora; sem lances, o jogador é apagado e entra outro. Cada lance garante mais 5 minutos (`bid_extend`), até 6 horas depois do fim original (`lot_extend_max`) | `on_market_tick`, `on_gen_featured` |
| Bots no leilão | Só entram depois do lance de um técnico, nos últimos 3 minutos, até 70% a 90% do valor | `on_market_tick` |
| Resultado do leilão | Todo técnico que deu lance recebe um aviso `auction` com vencedor e preço. A tela inicial mostra até ser visto | `on_lot_settle`, `on_status.results`, `on_news_seen` |
| Moedas | Investir e completar lances: 1 moeda = $ 1 (`coin_rate` e `coin_bid_rate`). Ambos permitem usar todo o saldo da carteira, sem teto por temporada. `coins_conv` é apenas histórico acumulado em bigint; `coins.unlimited` indica a ausência de teto. As moedas viram caixa e não voltam quando o lance é coberto | `online_coins_convert`, `on_bid(p_lot,p_amount,p_coins)` |
| Identidade | Nome, sigla (2 a 4), duas cores, desenho e formato do escudo e estádio, tudo em `on_clubs.colors` | `on_club_identity`, `OnlineClub.jsx` |
| Treino | Seis mini-games (finalização, passes, desarme, reflexo, drible, explosão). 1 jogador rende 150%, 2 a 6 rendem 100%, 7 a 11 rendem 65% | `on_train_scale`, `MiniGames.jsx` |
| Partida | Consulta a cada 20 s e tela ~3 minutos de jogo atrás do servidor (antes 40 s e ~6 minutos). Barra de postura (defensivo, equilibrado, ofensivo, contra-ataque) muda a tática na hora | `OnlineMatchLive.jsx`, `onlineUtils.js` |

### Campo 2D (`src/features/match2d/director.js`, usado também no modo Temporadas)

Só apresentação: placar e eventos continuam vindo do motor no servidor.

- Finalização: quem recebe para chutar conduz até a zona de chute (gol de 8 a 17 m). Longe demais, faz uma tabela.
- Impedimento: o time leva a bola ao campo de ataque e lança um atacante nas costas do último zagueiro.
  Se o lance não se forma, o impedimento aparece só no relato.
- Cartão: o adversário precisa estar com a bola; o infrator chega no lance, há o choque, a falta, o cartão, a
  barreira e a cobrança.
- Escanteio: parte das defesas vira espalmada para fora e parte dos chutes travados sai pela linha de fundo.
  A cobrança termina em corte da zaga, saída do goleiro ou cabeçada por cima. Não gera evento nem estatística.
- Postura: `setStyle` sobe ou recua o bloco conforme a tática do lado.
- Com mais de 3 lances na fila (relógio que não espera), os menos importantes aparecem só no relato.

Medição com 400 lances simulados sem tela (antes → depois): distância do chute de gol, mediana 31 m e máximo
59 m → mediana 16 m e máximo 20 m; bola no impedimento a 62 m do gol → 9 m; nenhum roteiro preso.

### Reiniciar o modo

`supabase/releases/online_reiniciar.sql` apaga a temporada (só tabelas `on_*`) e cria outra com os técnicos de
teste, que voltam para a escolha dos craques.

### Publicação da Fase 6

1. Rodar `supabase/releases/online_fase_6.sql` no SQL Editor (aplica a fase e registra a versão `20261111120000`).
   O app antigo continua funcionando com o banco novo.
2. Publicar o app (merge do branch).
3. Rodar `supabase/releases/online_reiniciar.sql` para recomeçar com a escolha dos craques.

## Fase 7 (12/11/2026): jogadores reais e ajustes

| Assunto | Regra | Onde |
|---|---|---|
| Jogadores reais | Elencos, craques e leilões vêm de `sim_players` + `sim_player_base` (linhas sem `career_id`). `on_players.src` guarda o id do catálogo e tem índice único: cada jogador real existe uma vez no modo. Sem real livre na faixa, entra um gerado | `on_real_pick`, `on_real_insert`, `on_gen_squad`, `on_star_add` |
| Faixas de nota | Elenco base: nota do clube ±4 (técnico 62; bot 60 a 64). Craques do técnico 78 a 82; dos bots 76 a 80. Leilão: 77–85, 70–77, 62–70 | `07_real_players.sql` |
| Craques | As nove opções ficam reservadas (`hold`, `hold_slot`) até a escolha; as duas não escolhidas de cada linha voltam a ficar livres | `on_draft_prepare`, `on_draft_pick` |
| Leilão | Todo lance põe o relógio em 5 minutos (`bid_extend`), mesmo que faltasse mais; teto em `hard_end` | `on_bid_as` |
| Venda | O técnico não leiloa jogador do elenco. Venda direta por 60% do valor; o jogador sai do modo e, se for real, volta a ficar livre | `on_sell` (as funções `on_lot_create` e `on_lot_cancel` ficaram sem permissão para o app) |
| Energia de treino | 40 moedas da conta por treino extra no dia, até 5 por dia. Na Loja (aba Treino) e na tela de treino | `online_train_energy_buy`, `train_energy_cost`, `train_energy_max`, `TrainEnergyTab.jsx` |
| Pênaltis | Mini-game individual (grupo de ataque): 5 cobranças, arrastando até o canto; o goleiro tenta adivinhar | `MiniGames.jsx`, `on_train_start` |
| Aviso de jogo | Em qualquer tela do jogo, aviso 10 e 5 minutos antes do pontapé. Não aparece no vestiário nem na partida. Só para quem tem acesso ao modo | `OnlineKickoffAlerts.jsx`, `App.jsx` |
| Vestiário | Quando o relógio zera, a tela mostra "A partida vai começar" até a partida abrir | `OnlineMatchLive.jsx` |

`on_squad`, `on_lot_json`, `on_club` e `on_status` recebem os campos novos por `on_patch`, que troca um trecho do
texto da função e falha se o trecho não aparecer exatamente uma vez.

Os testes usam um catálogo fictício de 3.000 jogadores (`tests/support/stub.sql`).

## Fase 8 (12/11/2026): preparação para o jogo

Motivo: dar ao técnico o que fazer entre um jogo e outro, com efeito real em campo.

| Tarefa | Vale | Como conta |
|---|---|---|
| Escalação | 30 | Salvar ou montar a escalação depois do último jogo (`on_lineup_save`, `on_lineup_auto`) |
| Treino | 15 por sessão, até 30 | Sessões concluídas com resultado acima de zero desde o último jogo |
| Adversário | 20 | Abrir o relatório do olheiro (`on_scout`): formação, postura, campanha, força por setor e os 3 melhores |
| Preleção | 20 | Escolher uma das três (`on_team_talk`); a escolha é só de estilo, as três valem o mesmo |

- No pontapé (`on_prep_apply`, chamado por `on_match_open`) o percentual multiplica a forma do time: até +3%
  (`prep_bonus`). A forma sorteada vai de 0,90 a 1,10, então o bônus pesa mas não decide sozinho.
- 100% rende 5 moedas na conta (`prep_coins`) e soma na sequência. A cada 5 jogos seguidos com 100%
  (`prep_streak_every`), mais 30 moedas (`prep_streak_coins`). Menos de 100% zera a sequência.
- A partida mostra o preparo do técnico ("preparo 85% (+2,55%)"). Bots não têm preparação.
- As marcas ficam em `on_clubs.prep` e valem só para o próximo jogo.

## Fase 9 (12/11/2026): lendas, especial do dia e ajustes de tela

| Assunto | Regra | Onde |
|---|---|---|
| CSS | Um arquivo só (`online.css`). Com dois arquivos, o build de produção carregava o antigo por último e desfazia o layout novo (cartas em coluna, botões sobre o menu). Para conferir, gere a prévia com build de produção | `online.css` |
| Catálogo | `on_pool`: reais com nota-base (6.058), reais só com nível `attr_level` (2.594, antes fora do modo) e lendas (`on_legends`, 338 aposentados escritos à mão) | `09_market_legends.sql`, `10_legends_data.sql` |
| Tipos de carta | Normal até 80 (aço), especial 81+ (roxo), lenda (preto e dourado) | `cardTier`, `online.css` |
| Leilões comuns | Três, sempre até 80: 74–80, 68–74, 62–68 | `on_gen_featured` |
| Especial do dia | Criado na primeira hora do dia, travado, mostrando o horário; abre às 19:00 (`special_hour`) e dura uma hora (mais 5 min a cada lance). A cada três dias é uma lenda. Bots não disputam | `on_market_tick`, `on_gen_special` |
| Preço | Especial: $ 400 mil + $ 40 mil por ponto acima de 80. Lenda: $ 600 mil + $ 50 mil por ponto acima de 85 | `on_start_price` |
| Moedas | Teto de investimento por temporada: 5.000. Investir pede confirmação | `coin_cap`, `OnlineClub.jsx` |
| Energia de treino | Estoque (`on_clubs.train_energy`). Os 3 treinos do dia são grátis; cada treino além deles gasta 1. Compra: 1 por 40 moedas ou pacotes por diamantes (5/15, 20/50, 50/100), na tela de treino e na Loja | `online_train_energy_buy(p_pack)`, `energy_packs` |
| Treino | Dois passos: toque no mini-game, depois escolha quem treina e comece. Sem energia, abre a tela que explica como conseguir mais | `OnlineClub.jsx` |
| Pênaltis | Toque no gol para mirar; segure o botão para dar força. Força baixa: fácil de defender. Força demais: a bola sobe e abre, podendo sair. O goleiro escolhe um lado e precisa alcançar a bola | `MiniGames.jsx` |
| Melhor time | Escolhe a melhor dupla jogador-vaga a cada passo; goleiro só no gol | `on_auto_lineup` |
| Dispensar | Em Elenco > Jogadores. O clube recebe 60% do valor e o jogador volta a ficar livre para leilão | `on_sell` |
| Vestiário | Posição e formação dos dois times, confronto por setor, destaques e preparação | `OnlineMatchLive.jsx`, `on_scout(false)` |
| Preleção do intervalo | Seis conversas. O efeito na forma do segundo tempo (de -4,5% a +5%, mais um sorteio de ±0,8%) depende do saldo e de quem é o favorito | `on_talk_effect`, `on_match_talk` |

Tabela da preleção (saldo no intervalo): elogiar ajuda vencendo por pouco e atrapalha perdendo; pedir foco ajuda
vencendo; cobrar mais ajuda no empate como favorito ou perdendo por 1, e atrapalha vencendo por 2 ou perdendo por
3; incentivar ajuda perdendo por 1 ou 2; tirar a pressão ajuda o azarão que perde ou a goleada sofrida; bronca
ajuda perdendo por 2 ou mais sem ser azarão e atrapalha muito vencendo.

## Fase 10 (12/11/2026): abertura para todos

| Assunto | Regra | Onde |
|---|---|---|
| Acesso | `public_open = true`. O cartão e a aba do modo deixaram de ser só do dono; os avisos de jogo valem para todos | `App.jsx`, `home/data/gameModes.js`, `home/data/tabs.js` |
| Entrada na hora | Quem entra com a temporada em andamento assume o clube de bot pior colocado que não esteja jogando nem liderando leilão. Recebe elenco real novo (19), $ 150 mil e a escolha dos três craques; o clube mantém calendário e pontos. Se o jogo chegar antes da escolha, o time entra com os 19 | `on_join_queue`, `join_instant` |
| Liga cheia | Com os 12 clubes ocupados por técnicos, o próximo entra na fila e assume um clube na virada da temporada | `on_join_queue`, `on_season_end` |
| Mercado | Quatro leilões comuns até 80 (76–80, 72–76, 68–72, 63–68). Todo dia um destaque (81+, 19:00) e uma lenda (20:00), visíveis e travados desde cedo | `on_market_tick`, `on_gen_featured`, `on_gen_special` |
| Copa | As quartas usam os quatro clubes que folgaram na primeira fase. Antes recalculavam os quatro primeiros da liga e um clube podia ficar fora ou entrar duas vezes | `on_cup_stage`, `on_cup` (via `on_patch`) |
| Fim de partida | Painel com resultado, escudos, melhor em campo e botão | `OnlineMatchLive.jsx` (`.onm-final`) |
| Anúncio | Tela "O modo Online chegou", uma vez por carreira, com botão que leva ao modo | `update/OnlineNews.jsx`, `ONLINE_NEWS_RELEASE` |

Limite atual: uma liga de 12 clubes. Com mais de 12 técnicos ativos será preciso criar ligas paralelas
(em 12/11/2026 havia 9 contas com carreira).

### Equilíbrio da economia online (12/11/2026)

Aplicado em produção, nesta ordem: `online_economy_shared_season_cap` e `online_investments_unlimited_one_to_one`. Os scripts correspondentes estão em `supabase/releases/online_economia_equilibrada.sql` e `supabase/releases/online_aportes_sem_limite.sql`; executar atomicamente e uma única vez após a Fase 10 em instalações novas. A segunda atualização prevalece: câmbio 1:1, sem limite de aporte por temporada, conforme solicitado.

A conversão antiga registrada foi estornada com devolução integral das moedas e lançamento compensatório no extrato, sem apagar o histórico. Carteiras pessoais, prêmios, jogadores e temporadas foram preservados. O saldo é validado no servidor e bloqueado durante o débito, impedindo gasto duplicado por chamadas simultâneas.

Os payloads mantêm compatibilidade com clientes antigos: `cap - converted` equivale ao saldo atual da carteira. O campo de configuração `coin_cap` permanece por compatibilidade, mas não restringe aportes ou lances. A interface nova oferece aportes de 1.000, 10.000, 30.000 ou todo o saldo, além de um campo para digitar qualquer quantidade disponível.

Verificação: `supabase/online/tests/economy_regression.sql`, com testes revertidos ao final.

### Acesso temporário a Temporadas

O modo Temporadas está indisponível para o público; somente a conta `contatodavidcaua@gmail.com` mantém acesso. A interface mostra cadeado no banner e no menu e bloqueia a navegação. A migration `20261112165026_restrict_seasons_to_owner.sql` protege as RPCs públicas de Temporadas, conferindo `auth.uid()` contra o email armazenado em `auth.users`. Não usa metadados editáveis e não apaga progresso. O modo Online e as carteiras permanecem disponíveis.
## Fase 11 — ranking pelo online, horário do mercado e rodadas a cada 7 horas (13/11/2026)

Fonte: `supabase/online/12_ranking_market_hours.sql` (migração `20261113130000`, pacote `supabase/releases/online_fase_11.sql`).

- **Ranking geral**: só o modo online pontua. `on_ranking` guarda os pontos por usuário; `on_rank_hook` soma a cada partida e `on_rank_season` no fim da temporada. Regras em `on_config.rank_rules`: vitória 30 (+10 contra outro técnico), empate 10, 2 por gol (até 5 por jogo), 5 por jogo sem sofrer gol, 5 por preparação completa; liga 1000/600/400/250/150/100/50/50; copa 400 (campeão), 200 (vice), 80 (semifinal). `ranking_overall` devolve as regras para a tela.
- **Moedas por resultado**: `win_coins` (15) e `draw_coins` (5) caem na conta do técnico.
- **Horário do mercado**: `market_open` (8) a `market_close` (23), no fuso da temporada. Fora dele não há lance, anúncio nem leilão novo; `on_market` devolve `hours`.
- **Destaque e lenda**: trocam a cada `special_every` horas (janelas 08–13, 13–18, 18–23). Ficam à mostra travados; o destaque abre na penúltima hora da janela e a lenda na última.
- **Bots**: não dão lance em destaque nem em lenda (recusa em `on_bid_as`). No pontapé usam `on_bot_lineup`: testa cada formação e fica com a que soma mais nota em campo.
- **Leilão do próprio jogador**: `on_lot_create` voltou para o técnico. Uma hora, lance inicial de 50% a 300% do valor (`on_lot_range`), sem lance do dono, cada lance põe o relógio em 5 minutos. Sem lances, um bot paga o preço pedido só se ele for até 80% do valor; acima disso o jogador volta ao elenco.
- **Calendário**: rodada a cada `round_gap` (7 horas), jogos da rodada espaçados em `match_stagger` (10 minutos). A fase K da copa entra meia janela depois da rodada 5K. A condição física recupera 5 pontos por hora.
- **Força do clube** (`on_strength`): média de titulares e reservas relacionados. A tela de escalação mostra força dos onze, com reservas e do banco.
- **Idade**: não sobe mais na virada de temporada.

## Fase 12 — mercado das 08:00 às 18:30

Fonte: `supabase/online/13_market_hours_minutes.sql` (migração `20261113150000`). `on_config.market_close_min` guarda os minutos do fechamento (18 + 30). `on_market_hours` devolve `open_label` e `close_label`. As janelas de destaque e lenda passam a ser duas por dia: 08–13 (destaque 11:00, lenda 12:00) e 13–18 (destaque 16:00, lenda 17:00). A tela de escalação mostra a mesma "Força geral" do início do modo (média de titulares e reservas).

## Fase 13 — prêmios em moedas e confronto direto

Fonte: `supabase/online/14_coin_prizes_head_to_head.sql` (migração `20261113170000`).

- Vitória rende 5.000 moedas e empate 1.500 (`win_coins`, `draw_coins`).
- Fim de temporada: o técnico recebe moedas pela colocação (`league_coins`: 500 mil, 400 mil, 320 mil … 40 mil) e pela copa (`cup_coin_prizes`: 250 mil, 120 mil, 60 mil). O caixa do clube dele não recebe prêmio; bots continuam recebendo em caixa.
- Ranking: vencer outro técnico soma 20 além dos 30 da vitória; perder para outro técnico tira 15 (`rank_rules.human`, `human_loss`).
- Energia de treino com moedas custa 5.000.
- O aviso de leilão encerrado abre em qualquer aba (a tela consulta o servidor a cada 15 a 30 segundos).

## Fase 14 — nada passa do fechamento

Fonte: `supabase/online/15_market_close_cleanup.sql` (migração `20261113180000`). Leilão do mercado marcado para depois do fechamento é retirado; o último leilão comum do dia termina no fechamento; lance perto do fechamento não empurra o relógio para depois dele.

## Fase 15 — escalações do jogo e ficha do jogador

Fonte: `supabase/online/16_fixture_lineups.sql` (migração `20261113190000`). `on_fixture_lineups(fixture)` devolve formação e onze de cada lado: antes do pontapé, a escalação salva; com a partida aberta, quem está em campo agora. A tela (`LineupsSheet`) abre no vestiário ("Ver escalações") e durante o jogo ("Adversário") e se atualiza sozinha. Em Elenco > Jogadores, tocar em um atleta abre a ficha (`PlayerSheet`) com nota atual, potencial, valor, salário, contrato e as ações de leiloar, renovar e dispensar. O botão Novidades do Perfil aparece para todos.

## Fase 17 — recuperação por hora, obras rápidas e bilheteria

Fonte: `supabase/online/18_recovery_gate_build.sql` (migração `20261114140000`).

- Condição física: +6 por hora, mais +1,5 por hora a cada nível do departamento médico (`on_recovery_rate`). Entre duas rodadas (7 horas): 42 pontos sem médico, 73 no nível 3, 94 no nível 5. O bônus diário do médico saiu.
- Lesão: 1 ou 2 dias; com médico nível 3 ou mais, sempre 1 dia.
- Obras: 1 hora por nível (`on_build_time`), de 1 h a 5 h. Obras em andamento foram encurtadas para o prazo novo.
- Bilheteria por jogo em casa: $ 15 mil + $ 10 mil por nível do estádio (`on_gate_value`); copa paga 50% a mais.

## Fase 18 — bots dão lance como um técnico

Fonte: `supabase/online/19_bot_bidding.sql` (migração `20261114160000`). `on_bot_limit(clube, leilão, jogador)` devolve o teto de cada bot: 0 se o jogador não melhora o elenco (nota abaixo da força do clube menos 2, ou menos 6 em posição carente) ou se aquele clube não entrou na disputa (perfil fixo por leilão e clube, 45% de chance); senão, entre 50% e 90% do valor. O bot só cobre lance até o próprio teto, e só compra jogador anunciado por técnico se tiver interesse.

## Fase 19 — lance superado devolve as moedas

Fonte: `supabase/online/20_bid_coin_refund.sql` (migração `20261114170000`). O dinheiro do clube num lance fica só reservado e é liberado quando outro clube cobre. As moedas usadas para completar o lance ficam registradas em `on_bids.coins`; ao ser superado, `on_bid_refund` devolve essas moedas à conta do técnico e tira o valor correspondente do caixa do clube (até o que estiver livre). O técnico recebe uma notícia com o valor devolvido.

## Fase 20 — mercado cheio a cada hora

Fonte: `supabase/online/21_market_more_players.sql` (migração `20261114180000`). Um destaque e uma lenda por janela de 5 horas era pouco. Agora, toda hora com o mercado aberto, entram leilões que abrem na hora e vão até a virada da hora:

- **5 cartas base** (`featured` 1 a 5, até 80), cada uma numa posição diferente: 78–80; 75–78; 72–75 com até 27 anos; promessa (até 23 anos, 66–74, potencial 6+ acima da nota); joia (até 21 anos, 60–74, potencial 10+ acima). `on_gen_base` busca no catálogo e, sem ninguém livre na faixa, gera um jogador com o mesmo perfil.
- **5 destaques** (81+, `featured` 9) e **5 lendas** (`featured` 8), cada grupo em posições diferentes (`on_pick_pos` escolhe a posição menos ofertada). Bots continuam fora.
- Quantidades em `on_config`: `featured_count` (base, até 5), `star_count` e `legend_count`. `special_every` deixou de ser usado.
- Sem lances, o jogador é apagado e volta ao catálogo, então lendas e destaques não esgotam.
- O fechamento de leilões vencidos passou de 10 para 60 por minuto. Especiais antigos ainda travados (regime de janelas) saem na migração.
- Tela: filtro Todos / Lendas / Destaques / Base e selo "Promessa" em carta base de até 23 anos com potencial 6+ acima.

## Fase 21 — catálogo maior e lendas que evoluem

Fonte: `supabase/online/22_catalog_expansion.sql` e `23_catalog_data.sql` (migrações `20261114190000` e `20261114190100`).

- **Lendas** são lendas do futebol, em atividade ou não. 300 novas (Messi, Cristiano Ronaldo, Neymar, Benzema, Salah, Lewandowski…), total de 638. `on_legends.pot`: a lenda evolui no treino até ele, e ele pode passar de 100 (Messi 98 → 107, Pelé 97 → 106). Regra: nota + 9 (96+), + 7 (92+), + 6 (88+) ou + 5. Lendas já contratadas receberam o pot novo. `on_real_insert` aceita pot até 110 para lendas (os demais seguem até 95).
- **`on_catalog_extra`**: jogadores reais que faltavam no catálogo do jogo, só para o online. 100 destaques (81+) de ligas fora do catálogo (Arábia Saudita, MLS, México, Turquia, Escócia, Rússia, Grécia, Holanda, Alemanha) e 53 conhecidos do Brasileirão (`br`). Os nomes foram conferidos contra `data/squads`, `data/tier-b` e os seeds; se o mesmo nome aparecer em `sim_players`, o extra sai do `on_pool`.
- **Brasileirão no mercado**: o catálogo já tem os elencos da Série A 2026 (~900 jogadores). As cartas base das faixas 2, 3 e 4 preferem jogadores da Série A (`on_is_br`: `sim_clubs.tier = 'serie_a'` ou extra `br`), então toda hora aparecem até 3 do Brasileirão.
- **Carta**: lenda mostra "Lenda · POT".

## Fase 22 — lendas caras

Fonte: `supabase/online/24_legend_prices.sql` (migração `20261114200000`). `on_start_price`: lenda com pot acima de 100 começa em $ 5 milhões + $ 500 mil por ponto acima de 101 (Messi, pot 107: $ 8 milhões; Cristiano Ronaldo, 106: $ 7,5 milhões); as demais lendas em $ 800 mil + $ 120 mil por ponto de nota acima de 80. Destaque e comum não mudaram. Referência: a moeda vale $ 1 no lance, e um técnico bom junta uns $ 0,5–1 milhão por temporada entre caixa e moedas.

## Fase 23 — cartas na escalação

Fonte: `supabase/online/25_lineup_cards.sql` (migração `20261114210000`). No online, o campo do elenco, do vestiário ("Times") e do editor da partida (escalação e banco) mostra a carta de cada jogador (normal, especial ou lenda, com nota na vaga, posição, retrato e nome) e a condição física embaixo. O `Pitch` das Temporadas não muda: o online troca a ficha por `PitchTokenContext` (`seasons/components/pitchToken.js`) com `PitchCard` (`online/components/PlayerFut.jsx`). `on_fixture_lineups` passa a mandar `legend`, `nat` e `pot` de cada titular (`on_card_meta`).

## Fase 28 — Apito de Ouro (item de treino de elite)

`supabase/online/30_training_item.sql`. Item comprado com diamantes na Loja (aba **Itens**) e usado no Elenco, na ficha
do jogador: leva o jogador na hora à nota máxima (potencial), sem gastar condição nem os treinos do dia.

- Preço 300 diamantes, uma unidade por compra, até 3 guardadas (`on_config.item_price`, `item_max`). Estoque por conta
  (`on_items`), usos registrados em `on_item_uses`.
- RPCs: `online_items()`, `online_item_buy(p_item)`, `online_item_use(p_player, p_item)`.
- Liberado só para o administrador (`on_item_gate()` → `is_admin()`). Para abrir a todos, troque `on_item_gate()`.

## Fase 29 — Apito de Ouro para todos

`supabase/online/31_items_for_all.sql`: `on_item_gate()` aceita qualquer usuário logado.
`supabase/evolution/76_inbox_item_rewards.sql`: a premiação de avisos aceita `golden_whistle` (vai para `on_items` no
resgate, uma vez por conta) e cria o aviso de lançamento com 7 Apitos de Ouro, tutorial de uso e de como conseguir mais.

## Fase 30 — Premiação da Liga e da Copa, insígnias de campeão

`supabase/online/32_competition_prizes.sql` e `supabase/evolution/77_inbox_champion_rewards.sql`.

- Prêmio em dinheiro no **caixa do clube**, medido pelo mercado (`on_config.prize_league`, `prize_cup`):
  liga 1º $ 5 mi … 12º $ 250 mil; copa campeão $ 3 mi, vice $ 1,5 mi, semifinal $ 800 mil, quartas $ 400 mil, 1ª fase $ 200 mil.
- Técnicos recebem ainda diamantes, energia e XP por comunicado na caixa de entrada (resgate); pontos de ranking da copa
  entram na hora (a liga segue em `on_rank_season`).
- Copa paga no fim da final (`on_award_cup`, gancho em `on_cup_hook`); liga no fim da temporada (`on_award_league`).
- Insígnias (`on_honors`): "Primeiro Campeão" da liga e da copa existem uma vez só (índice único, só na liga principal);
  os seguintes recebem "Campeão". Aparecem na vitrine do topo do perfil depois do resgate (`profile_build.honors`).
- Primeiro campeão: +$ 1 mi, +300 diamantes e 1 Apito de Ouro (`prize_first`).
- Comemoração de título (`ChampionCelebration`): abre ao fim do jogo do título e na caixa de entrada.
- Lances iniciais: lenda $ 2,5 a 3,5 mi; destaque a partir de $ 700 mil; nível Messi a partir de $ 5 mi.

## Fase 31 — Planos de jogo e motor que obedece à tática e aos jogadores

`supabase/online/33_tactical_plans.sql`. Medido com o laboratório `scripts/online-lab.mjs` (temporadas inteiras de 12
clubes com elencos gerados, PGlite, nada em produção):

```bash
PGLITE_DIR=<pasta com @electric-sql/pglite> node scripts/online-lab.mjs --seasons 40 --duels 120 --out r.json
PGLITE_DIR=<pasta> node scripts/online-lab.mjs --seasons 40 --upto 32   # motor antes desta fase, para comparar
```

O laboratório tem quatro técnicos: bot, usuário ativo (escala o melhor time e escolhe o plano pelo elenco),
usuário passivo (escalou uma vez e nunca mexeu) e usuário que escolhe o plano ao acaso. Ele mede vitórias do favorito
por diferença de força, pontos acima do esperado por perfil, posição do mais forte no fim da liga e a matriz de planos
(dois elencos idênticos, só o plano muda).

- **Planos** (`tactics.plan`): equilibrado, posse, pressao, contra, retranca, direto (bola longa), pontas, total.
  Cada um tem um jeito de jogar (`on_plan_effect`), confrontos (`on_plan_vs`, antissimétrica) e aderência
  (`on_plan_edge`: atributo-chave do meu time contra o mesmo atributo do rival, −1,5 a +1,5).
- **Instruções** por cima do plano: resultado (segurar, padrão, buscar), entrada, chutes de fora, bola parada e
  marcar o craque (`mark`: o jogador marcado finaliza pior).
- **O plano do adversário nunca é mostrado**, nem no olheiro nem ao vivo. A tela mostra só a aderência, que compara
  os jogadores (`on_plan_fit`).
- Formato antigo vira o plano mais próximo (`on_tactics_clean`, `on_plan_legacy`); as escalações salvas são convertidas.
- Força pesa mais (expoente 0,65 → 1,20), o atributo do finalizador contra a defesa pesa mais (0,0025 → 0,0055) e a
  vantagem de casa cai (1,16 → 1,10).
- Bot e usuário ausente jogam com as mesmas regras: durante o jogo a IA só substitui. O bot escolhe o plano pelo
  elenco e pela força (`on_ai_plan`), sem saber o plano do usuário.
- Tela: `PlanPanel` (Elenco → Táticas e no editor da partida) e a barra de planos na partida ao vivo.

## Fase 32 — Ajuste fino dos planos

`supabase/online/34_plan_tuning.sql` (medido com `scripts/online-lab.mjs`, 40 temporadas e 160 jogos por confronto):
Ataque total sem bônus de criação próprio (a postura +2 já cria muito), Pressão alta cansa mais e não cria a mais por si só,
Pelas pontas finaliza um pouco melhor, vantagem de casa 1,10 → 1,07 (mandante vence ~43%).

## Fase 33 — Condição (setas), estilos de jogo e ficha completa

`supabase/online/35_condition_styles.sql` (só no modo online; medido com `scripts/online-lab.mjs --arrows N --styles N`).

- **Condição** (`on_players.arrow`, 1 a 5): seta vermelha ↓, laranja ↘, amarela →, verde ↗, azul ↑. Soma de −5 a +5 em todos
  os atributos do motor naquela partida (`on_arrow_delta`). Muda ao fim de cada jogo do clube, para o próximo
  (`on_arrow_next`, chamado em `on_match_finish`). Regularidade (`form`): lendas B (só amarela ou melhor), demais C
  (qualquer seta). Nota ≥ 7,5 e vitória puxam para cima; nota < 5,8 puxa para baixo; extremos voltam ao meio.
- **Estilos** (`on_styles`, nomes em português): um com a bola (`style_off`), um sem a bola
  (`style_def`) e até dois da IA (`ai_styles`), escolhidos pela posição e pelos pontos fortes próprios do jogador
  (`on_style_pick`; gatilho em `on_players`). No motor mudam o peso no ataque, na defesa, na criação e o desgaste
  (`on_match_players.s_aw/s_dw/s_cw/s_dr`). Estilos que combinam com o plano de jogo dão bônus (`on_style_synergy`:
  5 titulares compatíveis valem tanto quanto vencer o confronto de planos).
- **Ficha** (`on_sheet`, RPC `on_player_sheet`): 26 atributos no formato eFootball, um valor por atributo (nível com o
  treino feito, igual à nota da carta; a seta vale só na partida e aparece à parte), derivados dos 11 atributos do motor
  com regras de coerência (Chute colocado e Curva vêm de finalização e criação; Impulsão de cabeceio e força; e assim por diante).
  A tela mostra só nomes em português (`on_styles.en` guarda o original do eFootball, para referência).
- Tela: seta na carta do campo, linha "Condição" na ficha e "Detalhes do jogador" (estilos e Qualidade).

## Fase 34 — Especialidades e perfil das lendas

`supabase/online/36_legend_traits.sql` e `37_legend_profiles_data.sql` (gerado por `scripts/build-legend-profiles.py`).

- **Especialidades** (`on_traits`, `on_players.traits`): o que o jogador fazia de melhor na vida real (cobrança de falta,
  cabeceio, drible, chute de longe, passe, lançamento, velocidade, finalização, desarme, marcação, força, fôlego, pênalti,
  pegador de pênalti, reflexos, cruzamento). Somam pontos na ficha (`sheet`) e nos atributos do motor (`bump`), então a
  ficha e a partida contam a mesma história. Exemplo: Zico tem falta, Chute colocado e Curva no topo.
- **Lendas** (638): estilo com a bola, sem a bola, da IA e até 3 especialidades escritos à mão (`on_legend_profiles`).
  O gatilho de `on_players` aplica o perfil quando a lenda entra num clube. Para mudar, edite o script e gere de novo.
- Os demais jogadores ainda não têm especialidades (dependem de uma fonte de dados real).
- Gols: a chance base de cada jogada virar ataque caiu de 0,335 para 0,285 (estilos e setas aumentavam o ataque).
- Bot × usuário: com o mesmo elenco duplicado, ser bot não dá vantagem na partida (A fez 43,6% dos pontos com os dois
  usuários, 46,6% como bot e 47,6% quando o outro era bot). A diferença que o laboratório mostra em temporadas
  (média de +0,05 ponto por jogo em 9 rodadas) é variação; quem perde de verdade é o usuário que nunca mexe no time.

## Fase 35 — Séries A, B, C e D, Copa Online de todas as séries e calendário de dois jogos por dia

`supabase/online/38_series.sql` (migração `20261119160000`). Para ligar em produção, depois da migração:
`select public.on_series_bootstrap(date 'AAAA-MM-DD');` (`supabase/releases/online_series.sql`). Ela fecha a temporada ao
vivo sem premiar (títulos, insígnias e histórico ficam), leva os clubes dos técnicos para a Série D com o mesmo elenco e
caixa, cria os 94 clubes (bots com nomes reais) e sorteia o calendário e a 1ª fase da copa.

| Série | Clubes | Formato | Elenco dos bots |
|---|---|---|---|
| A | 20 (Série A 2026) | Turno e returno, 38 rodadas. Os 4 últimos caem | Elenco real do catálogo em cartas de destaque: potencial pelo menos 5 acima da nota, +0,5 por jogo com 45 minutos ou mais (`on_star_grow`) |
| B | 20 (Série B 2026) | 38 rodadas; 1º e 2º sobem; 3º×6º e 4º×5º em ida e volta (empate no agregado: melhor campanha). Os 4 últimos caem | Elenco real em cartas base |
| C | 24 (Série C 2027) | Turno único (23 rodadas); 8 primeiros em dois quadrangulares (1-4-5-8 e 2-3-6-7) em ida e volta; 2 de cada grupo sobem; final em ida e volta. Os 4 últimos caem (a real rebaixa 2) | Elenco real da Wikipédia em cartas base (18 clubes); os outros 6, cartas geradas (nível 60) |
| D | 30 (técnicos + participantes reais da Série D 2026) | 2 grupos de 15 em turno e returno (30 rodadas, 1 folga por turno); 4 de cada grupo nas quartas (1A×4B, 2A×3B, 1B×4A, 2B×3A) em ida e volta: quem vence sobe; semifinal e final | Elenco real da Wikipédia em cartas base (17 clubes, que entram primeiro); os outros, cartas geradas (nível 56) |

- **Clubes reais**: `on_real_clubs` (nome, sigla, cores, cidade, `crest` para o escudo oficial quando houver). A e B
  apontam para `sim_clubs` (elenco real). A Série C 2027 tem 24 clubes; os 4 que caíram da B 2026 (Avaí, Londrina,
  América-MG e Ponte Preta) ficam na B do catálogo, e as 4 vagas foram para quem subiu da C 2026 (Maringá, Ferroviária,
  Inter de Limeira e Santa Cruz). A lista da D pode ser editada na tabela.
- **Técnicos**: começam na D. Quem chega depois assume o bot pior colocado da D (`on_take_seat`). Mais de 30 técnicos
  na D não cabem (a função recusa).
- **Copa Online**: 1ª fase com C, D e os 6 piores da B (60, jogo único, mando de quem é de série mais baixa); 2ª fase com
  A e o resto da B (64); 3ª fase (32); oitavas, quartas, semifinal e final em ida e volta. Jogo único empatado ou volta
  empatada no agregado vai direto para os pênaltis (sem prorrogação). Prêmios por fase em `prize_cup` (r1, r2, r3, r16,
  qf, sf, final, champion).
- **Calendário** (`on_round_slot`, `on_slot_kick`): 51 turnos (25 dias e meio), dois por dia — manhã (08:00 a 10:30) e
  tarde (13:00 a 15:30), com horários que mudam a cada dia (`kick_am`, `kick_pm`) e alguns minutos entre as séries
  (A +0, B +5, C +10, D +15). Último pontapé às 15:45. Copa nos turnos 3, 8, 13, 18, 22, 27, 31, 36, 40, 45 e 49; A e B
  usam os outros 40 em sequência, C e D se espalham por eles. As fases seguintes (playoffs, quadrangulares, mata-mata,
  copa) são sorteadas pelo gancho `on_series_hook` quando a fase anterior termina.
- **Suspensão por competição** (`on_players.susp`, `ylw`): vermelho tira do próximo jogo; cada 2 amarelos acumulados
  também. Liga e copa contam separado.
- **Fim de temporada** (`on_series_end`): histórico com série, posição e resultado; prêmios da liga pela posição
  (tabela de `prize_league`, proporcional ao tamanho da série, vezes `series_mult`: A 1, B 0,6, C 0,4, D 0,25); insígnias
  "Campeão da Liga Online A/B/C/D" (`on_honors.comp` LA, LB, LC, LD; a primeira de cada é a rara); acesso e rebaixamento
  (4 entre cada par de séries); bots que mudam de série trocam de elenco; nova temporada dois dias depois.
- **Telas**: aba **Partidas** (`OnlineMatches.jsx`, `matches.css`): calendário do mês com os dois jogos de cada dia (casa,
  fora, copa e resultado), ingresso do jogo do dia, rodada de qualquer série, tabelas com zonas de acesso, playoff e
  rebaixamento, mata-matas e a copa por fase. Logos das séries em `assets/online/serie_[a-d].webp`.
- **Laboratório**: `PGLITE_DIR=<pasta> node scripts/series-lab.mjs` cria a estrutura em cima da suíte antiga (mesmo
  caminho da migração), joga a temporada inteira pelo relógio (`on_tick`) e confere tamanhos, horários, fases,
  acesso e rebaixamento, copa e a virada.
  Resultado em 19/11/2026 (catálogo fictício dos testes): 1.596 jogos em 204 ticks; todas as fases nasceram sozinhas
  (playoff da B, quadrangulares e final da C, quartas/semi/final da D, copa da 1ª fase à final); caíram 4 de A, B e C e
  subiram 4 de B, C e D; 24 clubes trocaram de série na virada; 2,46 gols por jogo, mandante vence 41%.
  Em produção, ensaio com rollback: estrutura criada em 8 s; bots da A com 457 jogadores reais (força média 73, Palmeiras
  79,9), B com 458 (61), C 60 e D 56; os 4 técnicos foram para a D com elenco e caixa (força 80 a 82).
- Testes rápidos: `supabase/online/tests/series_tests.sql` (no `scripts/test-online-db.mjs`) passa por todas as fases com
  resultados marcados direto e testa a suspensão por competição.

## Fase 36 — Disputa de pênaltis lance a lance

`supabase/online/39_shootout.sql` (migração `20261119170000`). Antes o placar dos pênaltis aparecia de uma vez no apito
final. Agora, quando o jogo decisivo termina empatado (no agregado, na volta), a disputa acontece em tempo real:

- A cada 18 s uma cobrança: "Fulano ajeita a bola para a 3ª cobrança. Goleiro X no gol" (`so_ready`, com o fôlego do
  batedor) e, 7 s depois, o resultado: gol, defesa do goleiro ou para fora, na trave ou por cima, com o canto da batida e
  o lado do pulo (`so_goal`, `so_save`, `so_miss`; detalhe `resultado|canto|pulo`).
- 5 cobranças para cada lado, alternadas (quem começa é sorteado); depois alternadas até um errar. Ordem: o cobrador
  oficial, depois os melhores batedores em campo, o goleiro por último.
- Cada cobrança (`on_pen_odds`) usa, no momento: finalização, controle e nota do batedor, condição física (abaixo de
  70% pesa), especialidade "Pênalti", pressão (cobrança que decide ou alternadas) e, do outro lado, a nota de goleiro e a
  especialidade "Pega pênalti". Os atributos do motor já trazem a seta de condição do dia. Conta a diferença entre
  batedor e goleiro (o mesmo duelo vale igual na A e na D). Batedor e goleiro do mesmo nível, descansado: ~77%.
  Laboratório (temporada inteira, 23 disputas): 72% de conversão, 19% defendidos, 9% para fora ou na trave.
- Cada lance tem `at_s` (segundo desde o pontapé em que a tela mostra). A tela (`components/Shootout.jsx`) mostra o
  placar das cobranças com bolinhas e a narração; o "Fim de jogo" só aparece depois da última cobrança. Sem ninguém
  assistindo, a disputa sai inteira de uma vez.

## Fase 37 — Elencos reais das Séries C e D

`supabase/online/40_lower_squads.sql` e `41_lower_squads_data.sql` (migrações `20261119180000` e `20261119180100`).
O catálogo do modo Temporadas só tem os elencos da A e da B. Os da C e da D vêm da Wikipédia (seção do elenco atual):

```bash
python3 scripts/fetch-lower-squads.py          # baixa para data/squads-lower/<clube>.txt (respeita o limite da Wikipédia)
python3 scripts/build-lower-squads.py          # gera supabase/online/41_lower_squads_data.sql
```

- Nome, número, nacionalidade e posição vêm da fonte. Quando a fonte só diz goleiro/defensor/meia/atacante, a posição
  detalhada é estimada pela camisa (2 lateral-direito, 6 lateral-esquerdo, 5 volante, 8 meio-campista, 10 meia, 7 e 11
  pontas, 9 centroavante) e pelo que falta no elenco (`on_lower_players.pos_est`). Nota e idade são estimativas de jogo:
  nível da série no jogo + papel no elenco (camisa 1 a 11 e capitão um pouco acima, números de base abaixo).
- Elenco com data anterior a 2025 fica de fora. Alguns elencos não têm data na fonte (marcados `unknown`).
- Resultado em 19/11/2026: 35 clubes, 991 jogadores. Série C: 18 de 24 (Anápolis, Floresta, Uberlândia, Gama,
  Goiatuba e Nacional-AM não têm elenco publicado). Série D: a lista passou a priorizar participantes
  reais da Série D 2026 com elenco publicado (17 de 30). Os demais seguem com cartas base geradas e nome real.
- Ao mudar de série, o elenco real é refeito no nível da série nova (cartas base).

## Fase 38 — Escudos oficiais

`supabase/online/42_crests.sql` (migração `20261119190000`, gerado por `scripts/build-online-crests.py`).

- Todos os 94 clubes reais (bots) usam o escudo oficial: A e B, os do modo Temporadas (`public/crests/<id>.svg`);
  C e D, baixados da Wikipédia (`scripts/fetch-online-crests.py` → `public/crests/online/<clube>.webp`, miniatura de
  250 px; fontes em `data/clubs/online_crest_sources.json`).
- O escudo fica em `on_real_clubs.crest` e em `on_clubs.colors.crest`, então todas as telas que já mostram escudo
  (`OnlineCrest`) mostram o oficial. Clubes de técnicos continuam com o escudo desenhado e personalizável; quando um
  técnico assume um clube de bot, o escudo oficial sai (`on_take_seat`). `on_club_identity` não aceita `crest`.

## Fase 39 — Horários espalhados, bots no máximo, estilos de jogo, marcação individual e funções

`supabase/online/43_schedule_styles_roles.sql` (migração `20261119200000`).

- **Horários**: cada jogo tem um horário só dele. Manhã das 08:00 às 13:22, tarde das 14:00 às 16:55 e das 18:40 às
  21:08 (nada entre 17:00 e 18:40), um jogo a cada 7 minutos. As vagas das séries se intercalam (`on_lane_min`) e,
  à tarde, quem jogou cedo de manhã joga cedo de novo (`on_retime`): o descanso entre os dois jogos do dia fica entre
  ~3 h 20 e ~10 h (média ~6 h 45 na temporada atual). Jogos novos (mata-matas, copa) reordenam o turno ao entrar
  (`on_fx_add`). A temporada em andamento foi reordenada pela migração (`on_retime_season`).
- **Bots**: todo jogador de clube bot está no nível máximo da carta (nota = potencial) desde o primeiro jogo
  (`on_bot_max`, chamado em `on_bot_squad`).
- **Estilos de jogo** (`tactics.plan`): Posse de bola (`posse`), Contra-ataque rápido (`contra`), Contra-ataque com
  bolas longas (`contra_longo`), Pelas pontas (`pontas`), Bola longa (`direto`) e Sobrecarga (`sobrecarga`).
  Cada um vence dois, perde para dois e empata com um (`on_plan_vs`); a aderência do elenco vem dos atributos-chave
  contra os do adversário (`on_plan_edge`) e dos estilos dos titulares (`on_style_synergy`). Planos antigos viram o
  estilo mais próximo (equilibrado → posse, pressão → contra rápido, retranca → contra longo, ataque total →
  sobrecarga). A tela mostra um ícone de informação em cada estilo com a explicação e os atributos que ele mais usa.
- **Bola parada**: a instrução sai. Falta perigosa: o batedor de faltas chuta direto (mais vezes quanto melhores a
  finalização e a técnica) ou cruza; escanteio: o batedor do lado (direita ou esquerda) cruza e ganha a assistência
  no gol de cabeça. Sem batedor definido em campo, cobra quem cruza/chuta melhor.
- **Marcação individual** (`tactics.marks`, até 2 pares `{by, on}`): substitui "marcar o craque". O alvo aparece
  menos nas finalizações (×0,75) e finaliza pior (−0,03 a −0,16 na qualidade, pela defesa/desarme/velocidade do
  marcador contra o ataque/velocidade do alvo); o marcador ataca e cria menos e cansa ~8% mais.
- **Funções** (`on_lineups.roles = {captain, pen:[ordem], fk, ck_r, ck_l}`): ordem dos pênaltis (o 1º em campo cobra
  no jogo; na disputa, a ordem, depois os melhores e o goleiro por último), faltas e escanteio de cada lado. Quem sai
  substituído passa função e marcação para quem entra (`on_roles_inherit` em `on_do_sub`); no pontapé, o titular
  trocado por lesão ou suspensão também passa (`on_roles_remap` em `on_kickoff_lineup`).
- **Elenco**: o banco aparece inteiro em grade (filtro de posição e físico em %); o botão Jogadores lista só os não
  relacionados. No campo e no banco, encostar e arrastar já move a carta (sem esperar); tocar sem arrastar abre o menu.
- **Correção**: `on_standings` dava "column reference d is ambiguous" (variável `d` com o mesmo nome da coluna de
  empates); a variável virou `v_div`.
- **Laboratório** (`scripts/online-lab.mjs --duels 160`, elencos idênticos): os 15 confrontos de estilos saem para o
  lado previsto (quem tem vantagem leva 61–71% dos pontos); média por estilo entre 1,26 e 1,51 ponto por jogo.
  Três temporadas completas (`scripts/series-lab.mjs --seasons 3`, 4.824 partidas): vantagem no confronto 1,68 ponto
  por jogo, empate de estilos 1,35, desvantagem 1,07; nenhum suspenso/lesionado em campo, ordem dos pênaltis e
  batedores de escanteio respeitados, função herdada em todas as substituições, 2,2–2,4 gols por jogo.
- **Correções**: Série A voltou a ter cartas de destaque (a regra tinha ficado só no ramo dos elencos reais desde a
  fase 37); escalação de emergência nunca usa suspenso (o time joga com menos gente).

## Fase 40 — Prêmios balanceados, título na hora, ficha no mercado e "já vi" por conta

`supabase/online/44_prizes_seen_sheet.sql` (migração `20261119210000`).

- **Prêmios das séries** (`on_league_prize`): dinheiro pela tabela da liga vezes o peso da série (A 1, B 0,6, C 0,4,
  D 0,25 — os salários da A são ~7x os da D); diamantes, XP e energia pela raiz do peso (A 1, B 0,77, C 0,63, D 0,5),
  para o título de qualquer série valer. Bônus de acesso: 40% do prêmio de campeão da série de destino
  (D→C $ 800 mil, C→B $ 1,2 mi, B→A $ 2 mi; o campeão da B leva o mesmo que o da A). Ajuda de rebaixamento: um quarto do prêmio de campeão da série que o clube
  deixa (A→B $ 1,25 mi, B→C $ 750 mil, C→D $ 500 mil). Ajustes em `on_config.series_mult` e `on_config.series_bonus`.

  | Campeão | Dinheiro | Diamantes | XP | Energia |
  |---|---|---|---|---|
  | Série A | $ 5 mi | 300 | 3.000 | 50 |
  | Série B | $ 3 mi + $ 2 mi de acesso | 232 | 2.324 | 39 |
  | Série C | $ 2 mi + $ 1,2 mi de acesso | 190 | 1.897 | 32 |
  | Série D | $ 1,25 mi + $ 800 mil de acesso | 150 | 1.500 | 25 |
  | Copa | $ 3 mi | 200 | 2.000 | 30 |

- **Título na hora** (`on_series_div_award`): cada série é paga quando termina (o campeão comemora logo depois do jogo
  do título, sem esperar a final da copa); `on_seasons.div_paid` evita pagar de novo no fim da temporada.
- **Ficha no mercado**: tocar na carta do leilão abre a ficha completa (posições, idade, nota/potencial, valor,
  salário, estilo de jogo, especialidades e atributos); a confirmação da proposta também mostra a ficha.
  `on_player_sheet` aceita jogador em leilão aberto.
- **"Já vi" por conta** (`ui_seen`, `ui_seen_bump`): a festa de título do modo Temporadas e a animação de subir de
  nível guardavam o "visto" só no aparelho; quem abria no PC e no celular via a festa duas vezes, como se recebesse de
  novo. Agora a conta decide (o primeiro aparelho mostra, os outros não). Os prêmios em si sempre foram entregues uma
  vez só: todo resgate (caixa de entrada, eventos, sequência diária, presente) trava a carreira e confere se já foi feito.
- **Comemoração por campeonato**: cores, fundo e confete de cada série (A verde e dourado, B azul, C vermelho, D roxo)
  e da copa.
- **Elenco de bot**: as cartas geradas só completam as posições que faltam (antes podiam apagar jogadores reais e
  deixar o time sem goleiro); elenco real com menos de 2 goleiros é completado (Madureira tinha 1).

## Fase 41 — Mercado com cópias, bots compradores e promoção relâmpago

`supabase/online/45_market_copies.sql` (migração `20261120090000`).

- **Cópias**: o mesmo jogador pode estar em vários clubes, uma cópia por clube (índice `on_players_club_src`).
  Depois de comprado no mercado, ele volta a leilão como nova cópia passada a quarentena (`on_config.copy_rules`):
  base 7 dias, destaque (81+) 14 dias, lenda 21 dias. Destaques têm até 5 cópias vendidas por temporada e lendas até 3.
  Nunca há duas cópias livres ao mesmo tempo. Toda compra fica em `on_src_log`. A montagem de elencos (draft, bots)
  continua só com jogadores sem dono; a regra das cópias vale no mercado (`on.copies`).
- **Quem já tem não compra outra cópia**: o lance é recusado e o lote mostra "Você já tem esse jogador no elenco".
- **Bots compradores** (`on_bot_limit`): entram em cartas base, reposição, relâmpago e destaques (lendas seguem só
  para técnicos). Só querem quem vira titular ou primeiro reserva da posição, não é fraco demais para o time, cabe em
  40% do caixa livre e com elenco abaixo de 26. Teto: base 50%–90% do valor; destaque 100%–160% do lance inicial.
  Dão lance nos 10 minutos finais (sozinhos ou disputando com técnico). Bot com 25+ jogadores anuncia o pior da
  posição mais cheia (1 hora, 60% do valor).
- **Promoção relâmpago** (`on_market_buzz`): `flash_per_day` vezes por dia (padrão 3), em horários sorteados dentro do
  horário do mercado, entra um lote de 30 minutos com lance inicial 30% menor (1 em 3 é destaque) e todos os técnicos
  recebem aviso. Aparece no topo do mercado com o selo "Relâmpago".
- **Setores sempre com oferta**: se faltar lote aberto, entra carta base para garantir goleiro (1), defesa, meio e
  ataque (2 cada).

## Fase 42 — Cartas Big Time e caixas da loja

`supabase/online/46_big_time.sql` (migração `20261120090100`).

- **Big Time** (`on_bigtime`): carta vermelha de uma atuação real num dia (ex.: Ronaldinho × Real Madrid, 19/11/2005).
  Overall máximo de 106 a 115, regularidade sempre B, foto real, data, adversário, time, competição, placar, idade naquele
  dia, história, posições, estilos e habilidades. **Chega com o overall inicial** (`start_rating`, padrão máximo − 10) e
  o técnico treina até o máximo, como as outras cartas (o Apito de Ouro também vale). Na loja a carta aparece com o
  máximo. No motor, a força acompanha o overall atual, e acima de 99 os atributos passam do teto até `99 + 70%` do que
  passa de 99 (`on_attr_cap`, `on_comp_cap`). Não pode ser vendida, leiloada nem dispensada; bots nunca têm.
- **Caixas** (`on_packs`, `on_pack_items`, `on_pack_draws`): período, preço em diamantes por giro e conteúdo: cartas
  Big Time, **cartas base** do catálogo (vão para o elenco e podem ser dispensadas) e itens (energia de treino, moedas,
  dinheiro do clube, Apito de Ouro, cada um com quantas vezes está na caixa). Sorteio sem reposição por técnico; carta
  que o clube já tem sai da caixa dele. **A loja não mostra quantidades nem chances.** Padrão do painel: 100 diamantes
  por giro, 7 dias, ~70 cartas base e ~60 itens; com 2 Big Time, a média para tirar as duas fica perto de 9 mil
  diamantes (média de giros para k cartas entre N prêmios = k(N+1)/(k+1); pior caso N). Os números só aparecem no painel.
- **Caixa da semana**: ao criar uma caixa nova, a anterior sai da loja quando a nova começa. Quando a caixa começa,
  `on_pack_notify` (tick) manda a cada técnico do modo Online um aviso na caixa de entrada com o nome dele, as cartas e
  a data de fim, e uma notícia no clube. A loja mostra o contador ao vivo (dias, horas, minutos e segundos).
- **Elenco sem limite** de jogadores (lances no mercado e caixas).
- **Painel → Big Time**: cadastro da carta (overall máximo e inicial), envio da foto (reduzida para 1000 px, Storage,
  bucket público `bigtime`, gravação só do administrador), enquadramento e prévia ao vivo; montagem da caixa (cartas,
  sorteio de cartas base por faixa de overall, itens, preço e período) com a média e o pior caso de diamantes; números de
  cada caixa (giros e diamantes). Editar a carta atualiza as cópias entregues, mantendo o treino feito.
- **Loja**: aba principal "Big Time" com o banner (cartas em leque e contador), conteúdo da caixa (Big Time, cartas base e
  itens, sem quantidades) e a revelação animada do prêmio.

## Fase 43 — Mercado de transferências fechado

`supabase/online/47_market_off.sql` (migração `20261120120000`). Chave `on_config.market_off`: ligada, o mercado fica
fechado para todos (inclusive o administrador): nenhum leilão abre, sem lances nem anúncios, e o app mostra "Mercado de
transferências fechado". Ligada em 20/11/2026; os 17 leilões abertos (sem lances) foram cancelados. Para reabrir:
`update on_config set market_off=false` (volta o horário normal).

## Fase 44 — Tipo de carta fixo, mercado por série e reinício dos clubes

`supabase/online/48_card_tiers_restart.sql` (migração `20261120130000`).

- **Tipo da carta gravado** em `on_players.tier`: `base` < `destaque` < `epica` < `bigtime`. A nota nunca muda o tipo (o
  app deixou de pintar de azul a carta base com 81 ou mais). As antigas lendas são as cartas **Épicas**.
- **Teto de overall por tipo** (gatilho `on_players_tier`): base 84, destaque 94, épica 104; Big Time passa de 105. Vale
  para nota, nível e potencial, inclusive de promessas.
- **Mercado por série** (`on_tier_lock`): Séries C e D só cartas base, Série B base e destaque, Série A tudo. Vale para
  lances de técnicos e bots; o leilão bloqueado mostra o motivo (`locked`).
- **Clube novo**: elenco base real do catálogo no nível da Série D (`series_level.D + 3`), sem o rascunho dos três
  craques (`on_config.draft_on=false`) e caixa inicial de `on_config.start_cash` ($ 1 milhão).
- **Reinício** (`on_restart_club`, só pelo banco): o caixa do clube Online (menos a dívida) vai para o clube do técnico no
  modo Temporadas (`cw_cash`, em milhares; tipo `online_transfer`), o elenco é apagado (ficam as cartas tiradas na caixa
  da Loja), os lances abertos são desfeitos e o clube recebe o elenco base da Série D com $ 1 milhão.
- Em 20/11/2026: Online fechado de novo para todos menos o administrador (`public_open=false`, aba travada no app), aviso
  "O modo Online foi liberado!" encerrado e os 4 clubes de técnicos reiniciados (caixas de $ 1,7 mi, $ 7,6 mi, $ 2,3 mi e
  $ 4,9 mi transferidos para o modo Temporadas).

## Fase 45 — Estádio escolhido pelo clube

`supabase/online/49_club_arena.sql` (migração `20261120230000`). Na aba Clube → Identidade, o técnico escolhe o modelo do
estádio (os 6 de `src/features/match3d/stadiumData.js`); fica em `on_clubs.colors.arena` e o `on_club_identity` só aceita
os ids de `on_arenas()`. Nas partidas em casa, o modo pixel monta esse estádio e o sobrevoo mostra o nome que o técnico deu
(`colors.stadium`). Clube sem escolha (bots) recebe um modelo fixo sorteado pelo id.

## Fase 46 — Estádio pago com diamantes

`supabase/online/50_arena_shop.sql` (migração `20261120233000`). O Campo do Interior é o estádio inicial e grátis de todo
clube de técnico. Os outros modelos são comprados uma vez por conta, com diamantes (`on_config.arena_prices`: Estádio do
Povo 300, Municipal 500, Orla 800, Arena Central 1.200, Arena Neon 1.500), e ficam em `on_arena_owned` (valem em todas as
temporadas). `online_arenas()` devolve a vitrine (preço, comprado, atual e saldo); `online_arena_buy(p_arena)` cobra pelo
`econ_apply` (motivo `online_arena`) e já coloca o estádio no clube. Trocar entre estádios comprados é grátis
(`on_club_identity` recusa modelo não comprado). Tela: Clube → Identidade → Estádio do clube.

## Fase 47 — Aviso do caixa transferido no reinício

`supabase/online/51_online_cash_notice.sql` (migração `20261121090000`). O caixa transferido no reinício (fase 44) entrava
sem aviso e no clube em que o técnico estava naquele momento. Agora `on_restart_club` chama `on_cash_notice`: notícia
"Caixa do Online chegou ao clube" no modo Temporadas e aviso "Seu caixa do Online foi transferido" no jogo. Correção de
21/11/2026: o técnico do F&E Futebol tinha trocado do Náutico para o Athletic depois do reinício; os R$ 1.705.000 saíram
do Náutico (`online_transfer_move`) e entraram no Athletic, e os 4 técnicos receberam a notícia e o aviso com o valor.

## Fase 48 — Quatro turnos por dia e fila de jogos por campeonato

`supabase/online/52_four_turns.sql` (migração `20261123190000`).

- **Quatro turnos**: 08:00, 11:30, 15:00 e 18:40. Não há jogo entre 17:30 e 18:40 nem de madrugada. A temporada passa de
  ~26 para ~13 dias. Temporadas novas (`on_seasons.layout = 2`): turno = `slot % 4`, dia = início + `slot / 4`. As duas
  primeiras fases da copa (30 e 32 jogos) ficam nos slots 3 e 7, que caem no turno da noite (`on_round_slot(season,…)`).
- **Temporada 9 (em andamento, layout 1)**: do slot 6 em diante (24/11), o início de cada turno fica em `on_turns`.
  A 2ª fase da copa (slot 8) vai para a noite de 24/11; os outros slots seguem em sequência e a temporada acaba em
  05/12. Os jogos até o slot 5 (23/11) ficaram como estavam.
- **Fila por campeonato** (`on_plan_group`): dentro de um turno, cada série (ou a copa) joga no máximo duas partidas
  ao mesmo tempo, todas da mesma rodada. Cada jogo ocupa a vaga por 13 min (12 de jogo + 1). No fim de cada partida,
  `on_chain_hook` (em `finish_hooks`) refaz a fila: o próximo jogo começa no minuto seguinte, e um jogo que demorou
  (pênaltis) atrasa só a fila daquele campeonato. A ordem segue o turno anterior (quem jogou cedo joga cedo), e o
  descanso entre turnos fica perto de 3h30 para todos. Duração de um turno: Série D 1h31, A e B 1h05, copa grande 3h15.
- **Recuperação física**: `on_recovery_rate` = 10 por hora + 1,5 por nível do departamento médico (antes 6).

## Fase 49 — Quatro jogos de liga por dia para todos e copa às 20:30

`supabase/online/53_league_run_cup_night.sql` (migração `20261123210000`). Substitui o mapa de turnos da fase 48.

- **Liga em sequência por série**: slot = rodada − 1 + `on_seasons.cal->>série` (0 nas temporadas novas). Turno do slot
  `s`: dia = início + `s/4`, horário (08:00, 11:30, 15:00, 18:40)`[s % 4]`. Nenhuma série fica com turno vazio; o
  único dia com menos de 4 jogos é o da folga da Série D (um clube por grupo em cada rodada).
- **Copa às 20:30** (quinto jogo do dia para quem está nela): slot = 100 + fase, dia = fase − 1 + `cal->>'K'`.
  Duas partidas por vez; as fases de 30 e 32 jogos terminam por volta das 23:57.
- **Fila** (`on_plan_group`): duas partidas por vez por campeonato, 13 min por jogo, ordem pelo último jogo de cada
  clube antes do turno. `on_chain_hook` faz a fila andar no fim de cada partida (só no layout 2).
- **Temporada 9**: passou para o layout 2 com `cal = {A:7, B:7, C:8, D:7, K:2, min_slot:12}`. Jogos a partir de 24/11
  remarcados (os de 23/11 não mudaram; `on_turns` da fase 48 apagado). Copa: 2ª fase em 24/11 20:30, final em 03/12.

## Fase 50 — Reserva do clube (caixa do reinício de volta ao Online)

`supabase/online/54_cash_reserve.sql` (migração `20261123230000`). O caixa que foi para o modo Temporadas no reinício de
20/11/2026 voltou para o Online como **Reserva do clube** (`on_reserves`): 10% do total entram no caixa a cada dia
(`on_reserve_tick`, em `tick_hooks`, à meia-noite do fuso da temporada), com linha no extrato (`reserve`) e notícia.
A primeira parte entrou em 23/11; a última entra em 02/12. O mesmo valor saiu do clube do técnico no modo Temporadas
(`cw_finance.kind = 'online_transfer_back'`), com notícia e aviso. Valores: FC Jeff $ 7.567.087, David Caua
$ 4.911.189, Bruno FC $ 2.346.421 e F&E Futebol $ 1.705.321. A tela de Finanças mostra a barra da reserva (`on_finance.reserve`).

## Fase 51 — Temporada 9 encerrada no domingo 29/11 até as 22:00

`supabase/online/55_season9_finish_sunday.sql` (migração `20261127143000`; só dados da temporada 9). As rodadas que
faltavam ganharam novos horários em `on_turns` (turnos mais próximos: ~10 min entre o fim de um turno e o começo do
próximo, dentro das janelas 08:00–17:30 e 18:40–00:00) e as filas foram refeitas por `on_plan_group`. Nenhum jogo
disputado mudou. Copa: volta das oitavas em 27/11 21:55, quartas e semis no sábado e domingo, final (volta) em 29/11
às 21:10. Série A termina em 29/11 19:05; mata-mata de acesso da B em 29/11 20:20 e 20:45. Descanso mediano entre dois
jogos de um clube: 1h52 (mínimo 56 min).

## Fase 52 — Recuperação dobrada até o fim da temporada 9

`supabase/online/56_season9_recovery_boost.sql` (migração `20261127150000`). Com o calendário acelerado da fase 51,
`on_recovery_rate` dá +20 por hora (+1,5 por nível do médico) enquanto a temporada 9 está em andamento e volta sozinho
para +10 quando ela termina.

## Fase 53 — Temporada 9 encerrada no domingo 29/11 até as 16:00

`supabase/online/57_season9_finish_16h.sql` (migração `20261129123500`). Pedido do dono: cada rodada restante joga todas
as partidas ao mesmo tempo (exceção à regra de duas por campeonato, só na temporada 9 a partir do slot 40), uma rodada a
cada 15 minutos, de 12:33 a 15:00 (final da copa). `on_s9_fresh` (tick) deixa todo jogador fora de partida ao vivo com
condição 100 enquanto a temporada 9 estiver em andamento.
