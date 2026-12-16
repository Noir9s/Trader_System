# Trade Analyzer

**Version 5.0** · Created by **Nine**

A browser-based chart analysis tool that works on desktop and phone. It loads the tradable assets straight from the exchange, shows a live candlestick chart (REST + WebSocket), reads several timeframes at once, and backtests the exact same rule it uses for the live signal.

## Open it

- **On the computer:** double-click `index.html`. It runs in any modern browser (Chrome, Edge, Firefox, Safari). No installation, no server.
- **On the phone:** a phone cannot open a file from your PC, so the page needs an address. The simplest free option is GitHub Pages: create a repository, upload the files, then Settings > Pages > Deploy from branch > `main` / root. Open the address in the phone's browser. Netlify Drop (drag the folder onto the page) also works.

The layout adapts to the screen: on phones the sections become tabs at the bottom (Chart, Signal, Backtest, Settings).

## Strategies (Settings)

- **Trend confluence:** EMA 9/21, price vs EMA 50, MACD and RSI vote on every analyzed timeframe; a signal needs N closed candles in a row with every timeframe agreeing.
- **Breakout with volume:** the close breaks the high or low of the previous N entry candles with volume above a multiple of the 20-candle average, and the higher timeframes agree.
- **Trend filter (ADX):** optional minimum ADX on the entry timeframe; blocks signals in sideways markets.
- **Exit:** fixed ATR target, or a trailing stop that follows the close at one stop distance.

Signals use closed candles only. Higher timeframes are aligned to the last candle that had already closed, so there is no look-ahead.

## Trend portfolio (new in 1.8)

Weekly positions across several assets. Each asset is scored by the direction of its last 1, 3 and 12 months, positions shrink when volatility is high (40% a year per asset, never leveraged) and the capital is split equally. The history test uses the same code: on 10 large cryptos since 2018 it returned about 22% a year with a largest drop of 18%, against a 79% drop for buy and hold. That test uses today's assets, so it looks somewhat better than reality, and past results do not guarantee future ones.

### Weekly signals (new in 1.9)

Every Monday the portfolio compares this week's target positions with last week's and turns the difference into plain signals: BUY, SELL, CLOSE, INCREASE, REDUCE or TURN, with the size in % of capital (and in money, if you enter your capital). The dashboard also shows the daily-trend reading of the asset on screen. The app recalculates every 3 hours while open and can send a browser notification when new signals appear.

## Technical analysis and entry triggers (new in 2.4 and 2.5)

Under the chart, for the asset and timeframe on screen: bias (buy, sell or none) with a quality grade and every reason listed; support and resistance from real swing highs and lows (drawn on the chart); trend on the chart timeframe and the next two; momentum and volatility. A trade plan with entry, stop beyond the nearest level, two targets at the next levels, risk/reward, possible profit and loss in money from your capital and risk per trade (Settings), position size, and the historical chance of target 1 before the stop on this asset. Entry triggers (pullback to a level, or a candle closing beyond a level) can be turned into alerts: the app watches the price every minute while open and tells you when the trigger happens; the trade is then followed in the Journal.

## Radar (new in 2.1)

While the app is open, the radar scans a list of assets on its own (every 2 minutes by default): confirmed short signals (also recorded in the Journal), daily-trend turns, favorable probabilities by timeframe (hourly) and weekly portfolio changes. Each opportunity shows direction, levels or probabilities, and how much evidence is behind it, and can trigger a browser notification.

## Probabilities by timeframe (new in 2.0)

For the asset on screen, on 1m, 5m, 15m, 1h, 4h and 1d: how often a buy and a sell opened in a situation like the current one (same indicator score) ended in profit, using up to 3000 past candles, the stop/target in Settings and costs. Shows the 95% error margin, the usual rate for any moment and the average result in R. It only says "favored" when the whole 95% range of the average result is above zero.

## Signal journal (new in 1.8)

Every confirmed signal is recorded while the app is open and followed with the same stop and target rules as the backtest, so you can see the real hit rate and average result over time. Export to CSV.

## Backtest

Replays the live rule on up to 15000 past entry candles, on one or several assets at once (comma-separated list), with spread and commission per side. It reports results for the first 70% and the last 30% (validation) separately, with the 95% range of the average result per trade, and says plainly when the result could be luck.

## Data sources

- **Binance spot** (default). No key needed. If `api.binance.com` is blocked in your region, the app switches automatically to Binance's public market-data mirror (`data-api.binance.vision`, `data-stream.binance.vision`).
- **Exness** (forex, gold, indices, crypto CFDs) through a small free relay that holds your read-only key. Step-by-step guide in Portuguese: `relay/COMO-CONFIGURAR.md`. Settings has a **Test connection** button that checks every step. With Exness, the backtest uses the real spread of each candle.

Settings and keys are stored only in this browser.

## Disclaimer

This app shows signals and does not place orders. Nothing here is financial advice and no signal guarantees a result. Test on a demo account and always use a stop.

## License

MIT, see `LICENSE`. Copyright (c) 2026 Nine.


## v2.6: sinais em sintonia e automáticos

- **Veredito único** no topo da análise: Comprar, Vender, Aguardar gatilho ou Ficar de fora. A tendência diária (a estratégia testada) decide a direção; análise técnica, sinal curto e probabilidade só escolhem o momento e aparecem como "a favor", "contra" ou "neutro".
- Sinais curtos, plano de operação, gatilhos, radar, diário e backtest só aceitam entradas a favor da tendência diária. Para desligar: Ajustes > Estratégia > "Sinais em sintonia".
- **Gatilhos automáticos**: o radar arma sozinho os gatilhos de entrada de cada ativo vigiado, retira os que deixam de valer e avisa quando o veredito muda ou um gatilho é atingido. Funciona enquanto o app está aberto.
- O veredito só diz "Comprar/Vender" se houver plano com risco/retorno de pelo menos 1,2 ou o sinal curto confirmar.


## v2.7: aba Hoje (operação diária)

- Nova tela inicial **Hoje**: diz se o dia é **favorável**, **normal** ou se é para **não operar**, juntando a tendência diária (testada) com o posicionamento da multidão nos futuros da Binance (razão long/short das contas e open interest em 7 dias; regra **em teste**, validada só no BTC).
- **Gatilhos de hoje** com quantidade calculada pelo risco por operação, perda se bater o stop e lucro se bater o alvo.
- **Sua sessão**: registre o resultado de cada operação; o dia trava no limite de perda (padrão 2% do capital) ou depois de 2 perdas seguidas. Meta diária opcional, só como lembrete para parar.
- **Últimos dias**: o que a regra disse em cada dia e quanto o ativo andou.
- O veredito do Painel também respeita o dia: se Hoje diz "não operar", o Painel não mostra "Comprar/Vender".
- O automático já começa ligado. No celular, Carteira, Backtest e Ajustes ficam em "Mais".
- Intermediário (relay) v1.3: rota `/api/fut` para buscar os dados de futuros se o navegador não conseguir direto. Opcional: só é preciso publicar se a aba Hoje mostrar "Indisponível" na multidão.


## v2.8: limite de pedidos da Exness

- Corrige o erro `AUTH_RATE_LIMIT` (código 1003) da Exness. O intermediário v1.4 guarda o ponto de acesso por horas, faz um único pedido de autenticação mesmo com várias chamadas ao mesmo tempo, e respeita o horário que a Exness manda esperar.
- O app faz no máximo 2 pedidos ao intermediário por vez, espera sozinho pausas curtas e mostra "A Exness pediu uma pausa" nas longas. A carteira tenta de novo sozinha quando a pausa acaba.
- **Publique o novo `relay/worker.js` (v1.4) na Cloudflare** para a correção valer por completo.


## v2.9: laboratório de padrões

- Nova opção na aba **Backtest > Laboratório de padrões**: testa 7 configurações clássicas de entrada (recuo na média 20, rompimento com volume, rejeição em suporte/resistência, divergência de RSI, exaustão RSI 2, squeeze de Bollinger e cruzamento do MACD), em compra e venda, em 1m, 5m, 15m, 1h, 4h e 1d, no histórico do ativo escolhido e com o spread real da Exness em cada candle.
- Mostra uma grade com o resultado médio por operação (em R, já com custo), o custo médio de cada tempo gráfico e se o padrão **se manteve** no período mais recente (últimos 30% do histórico).
- No BTC e no PAXG (ouro) pela Binance, só "rompimento de compra no diário" se manteve; no 1m e no 5m o custo passa de 0,6R por operação.


## v3.0: sinais ao vivo, melhores horários e blindagem contra o limite da Exness

- **Sinais ao vivo** (aba Hoje): o sistema confere cada ativo do Radar (até 8) em cada tempo gráfico escolhido (1m a 4h) no exato fechamento de cada candle e mostra o sinal com **hora em que formou, até quando vale a entrada**, entrada, stop, alvo, risco/retorno e quantidade pelo seu risco. Cada sinal traz o **histórico daquele padrão naquele gráfico** (vezes, acerto, R médio) e se está a favor da tendência. Por padrão aparecem só os sinais a favor da tendência e sem histórico negativo; "Mostrar todos" mostra o resto. Contagem regressiva para o próximo fechamento de cada tempo gráfico. Os resultados dos sinais mostrados são medidos depois (stop, alvo ou 30 candles).
- **Melhores horários** (aba Hoje): quanto o ativo anda em cada hora do seu relógio comparado com o custo; diz se agora é um horário bom, médio ou fraco.
- **Blindagem contra o limite da Exness**: o app só busca um gráfico de novo depois que um candle dele fecha (o ativo na tela, no máximo uma vez por minuto) e reaproveita os dados entre todas as telas. Em uso normal são cerca de 18 pedidos por minuto. Se a Exness pedir pausa, aparece um único aviso no topo e o app continua com os últimos dados.
- **Intermediário v1.5**: se a Exness recusar um pedido, devolve a última resposta boa (até 30 minutos) em vez de erro. **Publique o novo `relay/worker.js` na Cloudflare.**


## v3.1: carteira multi-mercado com paridade de risco

- **Paridade de risco** na Exness: cada mercado entra com o mesmo risco (40% de volatilidade por ativo antes de dividir pelo número de ativos). Moedas, que variam pouco, recebem posições maiores, limitadas pela **alavancagem máxima por ativo** (padrão 3×). Na Binance (à vista) continua 1×, sem alavancagem.
- **Swap estimado** (padrão 3% ao ano sobre a posição) descontado no teste. Contas sem swap: use 0.
- O teste da carteira agora mostra a **exposição média**, o **ganho por classe** (metais, energia, índices, moedas, cripto) e **por ativo**, e o tempo posicionado.
- Validação com dados reais da Binance desde 2020: só cripto deu Sharpe 0,86 (0,53 nos últimos 30%); cripto + ouro + euro com paridade 3× deu Sharpe 1,04 (0,91 nos últimos 30%) e queda máxima menor.
- Correção: no celular, a coluna "Comprar e segurar" do teste da carteira ficava escondida.


## v3.2: lotes reais da Exness

- A Carteira mostra a coluna **Lotes**, calculada com o tamanho de contrato, o lote mínimo e o passo de lote de cada ativo na sua conta Exness (convertendo índices em euro, libra ou iene para dólar). Posições abaixo do lote mínimo aparecem marcadas, e o app diz quanto capital seria preciso para montar a carteira inteira.
- Gatilhos, sinais ao vivo e o plano da análise técnica mostram a quantidade também em lotes.
- **Intermediário v1.6** (rota `/api/conditions`, só leitura). Publique o novo `relay/worker.js` na Cloudflare para ver os lotes.
- Supõe conta em dólar (padrão da Exness).


## v3.5: o sistema aprende com os resultados

- Cada sinal ao vivo que encerra (stop, alvo ou 30 candles) fica registrado para sempre no tipo de sinal dele: ativo, tempo gráfico, padrão e lado.
- Cada tipo de sinal ganha uma **nota** (resultado esperado por operação, em R). Ela junta o histórico do padrão naquele gráfico, que conta pela metade, com o resultado real ao vivo, que conta inteiro, e é puxada para zero até haver evidência.
- Os sinais ao vivo aparecem **ordenados pela nota**. Um tipo de sinal com 10 ou mais resultados ao vivo e nota negativa **deixa de aparecer sozinho**.
- O quadro mostra o que o sistema aprendeu: quantos sinais mediu e quais tipos estão indo melhor e pior.
- **Guia de uso.pdf** na pasta: o passo a passo para usar o sistema.


## v4.0: visual em vidro, verificação de dados e qualidade do sinal

- **Novo visual:** painéis de vidro com desfoque sobre um fundo escuro com luz difusa, tipografia Geist com números alinhados, bordas finas e menos ruído. No celular o desfoque é mais leve, para a rolagem ficar fluida.
- **Verificação silenciosa dos dados:** cada candle da Exness usado pelos sinais ao vivo é comparado com uma fonte independente (Binance: a mesma cripto, PAXG para o ouro, EUR/USDT para o euro). Sem referência, o sistema procura picos isolados. Nenhum sinal é gerado em candle suspeito. O único rastro é o registro em Ajustes > Estratégia > Verificação dos dados.
- **Qualidade do sinal (A/B/C):** cada sinal ao vivo ganha um grau e um medidor que juntam a nota (histórico + resultado ao vivo), a tendência, o horário, o dia e a verificação dos dados. Os sinais são ordenados por ele.


## v4.1: motor de estratégias automático

- Roda sozinho, escondido, uma vez por dia para os ativos da Carteira, com o histórico diário da sua corretora e os custos reais.
- Estratégias documentadas: tendência 1/3/12 meses, rompimento 55/20 (Turtle), médias 50/200, reversão RSI 2 (Connors), reversão de Bollinger e virada do mês.
- **Regra de escolha:** todo mês, cada ativo fica com a tendência, a menos que outra estratégia tenha batido a tendência com folga (Sharpe 0,3 maior) nos últimos 3 anos. Escolher livremente "a melhor do passado" foi testado e perdeu para a tendência (Sharpe 0,67 contra 0,94), por isso não é usado.
- **Autoteste:** o motor compara a própria escolha com a tendência, sem olhar o futuro. Se ficar para trás, desliga e a carteira segue só a tendência.
- Quando ligado, a estratégia ativa de cada ativo define a posição da Carteira e dos Sinais da semana, e aparece embaixo do nome do ativo. O resumo fica em Carteira > Motor de estratégias.


## v4.2: mais mercados nos sinais ao vivo

- Os sinais ao vivo vigiam até **15 ativos** (antes 8). A lista padrão é a da Carteira. Com mais mercados, aparecem compras nos ativos em alta e vendas nos ativos em queda ao mesmo tempo.
- Um sinal **contra a tendência** aparece quando aquele padrão, naquele lado, **se manteve** no histórico daquele gráfico e tem nota positiva. Fica marcado como "Contra a tendência, com histórico".
- Testado e não adotado: liberar compra e venda em todo mercado lateral. No BTC 1h, os padrões contra a tendência perderam também em mercado lateral.


## v4.3: revisão para Android

- Todas as telas conferidas em 360 e 412 px: nada passa da largura da tela.
- Toques maiores (mínimo de cerca de 44 px em títulos recolhíveis, caixas de marcar e filtros) e campos com letra de 16 px.
- Cards de sinal ao vivo mais compactos: qualidade numa linha e números em 3 colunas.
- Carteira: no celular, a coluna de tendência sai para a posição caber inteira.
- O site pode ser adicionado à tela inicial do Android como app (manifest com ícone).


## v4.4: probabilidades calibradas

- **Chance de lucro em cada sinal ao vivo**, com faixa de 90%, a chance mínima para empatar com o custo (equilíbrio) e o resultado esperado em R e em dinheiro, com o veredito Favorável, Neutro ou Desfavorável. Uma barra mostra tudo isso de relance.
- **Mapa de probabilidades** (aba Hoje): para cada ativo vigiado e tempo gráfico, a chance de uma compra e de uma venda feitas agora darem lucro (stop 1 ATR, alvo 1,5 ATR), com faixa, equilíbrio e resultado esperado. O melhor fica em cima.
- Os modelos foram treinados com BTC, ETH e SOL em 15m e 1h (2018–2022) e conferidos em 2023–2026, sem ver esses anos. A chance prevista bateu com a real (ex.: previu 48%, deu 47–51%).
- O que mais pesa: o histórico do próprio gráfico para aquele padrão e lado, a posição no intervalo recente, a confluência de padrões, a volatilidade e o tipo de mercado.
- Resultado honesto: no 15m, nem os melhores sinais passaram do equilíbrio depois do custo; no 1h, os 10% melhores ficaram levemente positivos (+0,03R).
- A qualidade A/B/C passa a usar o resultado esperado do modelo.

## v4.5: horário de lançamento dos sinais
- Cada sinal ao vivo mostra **quando foi lançado**: dia, hora com segundos e há quanto tempo (atualiza sozinho).
- Mostra também a que candle o sinal pertence (ex.: "candle de 15m fechado às 10:30").
- Alertas, notificações e o feed do radar começam com a hora do lançamento.

## v4.6: ações dos EUA (XTB e Exness), resultados reais da XTB e números mais honestos (ações e XTB removidas na v4.8)

**Ações dos EUA.** Os sinais ao vivo agora também analisam ações americanas (até 40), nos tempos de 1h e diário (15m opcional).
Cada sinal de ação mostra quantas ações comprar na XTB e, se a tua conta Exness tiver a mesma ação, quantos lotes usar.
Na XTB, a ação comprada de verdade só permite comprar; para vender, use o CFD da ação. As ações só dão sinal com a bolsa aberta
(9:30–16:00 de Nova Iorque). Os preços vêm pelo teu relay, de um serviço de dados da bolsa (Twelve Data).
A XTB fechou a API em março de 2025, então não há ligação direta com ela.

Como ligar (uma vez):
1. Crie uma conta grátis em twelvedata.com e copie a tua chave da API (API key). Não mande a chave para ninguém.
2. No Cloudflare: Workers & Pages → o teu relay → Edit code → cole o conteúdo de `relay/worker.js` (versão 1.7) → Deploy.
3. Ainda no relay: Settings → Variables and Secrets → Add → tipo **Secret**, nome `TD_API_KEY`, valor = a chave da Twelve Data → Deploy.
4. No app: Hoje → Sinais ao vivo → "Ações dos EUA (para XTB e Exness)" → marque "Analisar ações dos EUA" e ajuste a lista.

O plano grátis da Twelve Data permite 8 consultas por minuto e 800 por dia: cabem cerca de 20 ações em 1h e diário.
O relay espaça as consultas sozinho. Num plano pago, adicione a variável `TD_PER_MIN` com o limite por minuto do plano.

**Operações reais da XTB.** Em Sinais → Diário, importe o relatório de posições fechadas do xStation (CSV, HTML ou Excel).
O app mostra o resultado real, a taxa de acerto e a comparação entre operações que seguiram um sinal e as que não seguiram.

**Valor esperado corrigido.** O "esperado" de cada sinal usava uma conta que supõe que toda operação termina no alvo ou no stop.
Testei em 130 mil sinais de ações (100 ações do S&P 500, 2020–2025) e 170 mil de cripto: os sinais que a conta antiga dava como
positivos perderam, na prática, de 0,03R a 0,10R por operação. A correção foi medida nos dados até 2022 e conferida em 2023–2025.
A chance de lucro já batia com a realidade, também em ações. A nota A agora exige valor esperado corrigido maior ou igual a zero.

**Custo contra o stop.** Quando o custo da operação passa de 25% do risco, o sinal perdeu de 0,2R a 0,5R em média em todos os testes.
Esses sinais ficam escondidos por padrão, e a qualidade do sinal passou a contar o custo.

**Correções.** A lista de sinais só é redesenhada quando muda (antes era a cada segundo), o que alivia o celular.
Também removi textos duplicados nas traduções.

## v4.7: revisão de qualidade (velocidade, acessibilidade, traduções)

Medido com o Lighthouse (a ferramenta do Google) e com o axe (padrão WCAG 2.1 AA de acessibilidade), em todas as abas:
- **Acessibilidade 100** no Lighthouse e **nenhum problema** no axe, no PC e no celular. Ganhou título principal para leitores de tela,
  abas de Sinais e Backtest anunciadas como abas, contraste do número da versão e rótulos corrigidos.
- **Velocidade:** a fonte não trava mais a abertura. O conteúdo não pula enquanto os dados chegam (a mudança de layout caiu de 0,41 para 0,03).
  O trabalho pesado em segundo plano (estatísticas de 5000 candles por gráfico) começa só depois que a primeira tela está pronta.
  No celular, os painéis não usam mais o desfoque de vidro, que custava caro para desenhar e quase não mudava o visual.
  Na abertura, o app baixa cerca de 2,4 MB em vez de 14 MB.
- **Binance:** os preços públicos vêm primeiro do endereço de dados oficial da Binance (data-api.binance.vision), que funciona em qualquer país,
  sem a tentativa que falhava antes. Os dados de futuros passam pelo relay quando ele está configurado.
- **Traduções:** 125 textos em espanhol estavam em português e foram traduzidos. Textos antigos que citavam versões velhas do relay foram atualizados.
- **Celular:** a linha de preços do gráfico quebra em duas linhas em telas estreitas, em vez de cortar os números.
- **Abertura sem saltos:** até o primeiro desenho completo aparece só a moldura do app (menu e topo), e o conteúdo surge já no lugar certo.
- **Lista de ativos da Binance guardada no aparelho:** a lista completa (cerca de 3 MB) não é mais lida a cada abertura. Na primeira visita
  o app abre com os pares principais e completa a lista alguns segundos depois; a lista se atualiza sozinha duas vezes por dia.

Resultado no site publicado (Lighthouse): PC 100 em velocidade, 100 em acessibilidade, 96 em boas práticas e 100 em SEO.
No celular, 100 em acessibilidade e SEO e cerca de 75 em velocidade na simulação do Lighthouse. Os 4 pontos que faltam em boas práticas
vêm dos dados de futuros da Binance, que não respondem do servidor de teste.

## v4.8: hora exata de entrar (confirmação) e só Exness

**Quando entrar.** O sinal não manda mais entrar na hora em que aparece. O cartão mostra:
- **ENTRAR ÀS 16:00** (amarelo): o sinal apareceu; a entrada é no fechamento do candle seguinte, se ele fechar a favor
  (o cartão mostra o preço). O app avisa para se preparar.
- **ENTRE AGORA** (verde): o candle confirmou; entre a mercado na hora. Entrada, stop e alvo são recalculados no preço de
  confirmação, e o app manda notificação.
- **NÃO ENTRE** (vermelho): o candle não confirmou ou chegou ao stop.

Testei cinco jeitos de entrar em 300 mil sinais (BTC, ETH e SOL em 1h e 15m, 2018–2026, e 40 ações em 1h, 2020–2025),
escolhendo nos dados até 2022 e conferindo em 2023–2026. Esperar a confirmação reduziu a perda média por operação em cerca de um terço em todos os conjuntos
(cripto 1h: de −0,076R para −0,047R; 15m: de −0,156R para −0,113R; ações: de −0,089R para −0,058R) e descartou metade dos sinais.
Esperar um recuo do preço (ordem limitada) ficou igual ou pior, e escolher a hora mais ativa do dia não se repetiu entre os períodos.
O valor esperado de um sinal confirmado soma esses 0,03R medidos. Os sinais rápidos continuam sem vantagem comprovada depois dos custos.

**Só Exness.** Saíram as ações pela Twelve Data e a importação da XTB. Ações da Exness (quando a tua conta tem) entram como
qualquer ativo, pela lista do Radar. O relay 1.7 continua funcionando; o segredo `TD_API_KEY` pode ser apagado no Cloudflare.

## v4.9: filtro de notícias e proteção contra a mesma aposta

**Notícias de alto impacto.** Com o relay 1.8, o app lê o calendário econômico da semana (só alto impacto) e cruza com as
moedas de cada ativo: as duas moedas de um par, a moeda do país de um índice, e dólar para ouro, petróleo, índices dos EUA e cripto.
Um sinal com notícia dessas moedas entre 30 minutos antes do candle de confirmação e 30 minutos depois da entrada vira
**NÃO ENTRE**, com o nome e o horário da notícia. O quadro de sinais ao vivo mostra as notícias de alto impacto do dia.
Teste em BTC, ETH e SOL (2018–2026): sinais confirmados com o Payroll dos EUA nessa janela perderam de 3 a 8 vezes mais
(poucos casos, sem prova estatística); outras notícias das 8:30 de Nova Iorque deram resultado misto. Na Exness o spread
também abre nesses minutos, o que os dados da Binance não mostram. É uma regra de proteção, não uma promessa de ganho.

**A mesma aposta duas vezes.** Quando dois sinais vivos são, na prática, a mesma posição (o mesmo ativo em dois tempos
gráficos, ou dois ativos com correlação de 0,7 ou mais nos últimos 200 candles, no mesmo sentido), o cartão avisa
"Mesma aposta que …" e mostra meio lote em cada, para o risco total não dobrar.

Para ativar o filtro de notícias, publique o `relay/worker.js` versão 1.8 na Cloudflare (Edit code → colar → Deploy).
Sem ele, o app avisa que o filtro precisa do relay novo e o resto funciona normalmente.

## v5.0: o sistema gerencia o risco sozinho

- **Gestão da operação aberta:** em +1R o cartão vira **GERIR AGORA**: realizar metade e mover o stop para a entrada, com notificação.
  Testei cinco formas de gerir em cripto 1h e 15m e em 40 ações, com a escolha feita nos dados até 2022 e a conferência em 2023–2026. Esta foi a melhor em todos os conjuntos.
  Cripto 1h passou de −0,047R para −0,023R por operação, 15m de −0,113R para −0,089R e ações de −0,059R para −0,034R.
  Stop no zero a zero sozinho e stop móvel quase não mudaram nada. O placar dos sinais ao vivo já mede as operações com essa gestão.
- **Limite de risco aberto:** novas entradas viram NÃO ENTRE quando as operações abertas e ainda não protegidas já somam o limite (padrão 2% do capital, ajustável).
- **Pausa automática:** um ativo e tempo gráfico com média abaixo de −0,25R nos últimos 12 ou mais sinais confirmados fica 3 dias em pausa.
- **Só os melhores:** botão que deixa só os sinais com nota A.
