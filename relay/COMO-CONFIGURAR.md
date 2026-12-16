# Como ligar o Analisador de Trade à sua conta Exness

O app não fala direto com a Exness porque cada pedido precisa ser assinado com a sua chave privada, e essa chave não pode ficar no navegador. Por isso existe um **intermediário**: um pequeno servidor gratuito na Cloudflare que guarda a chave, assina os pedidos e entrega ao app só os preços e os candles.

```
App (navegador ou celular)  →  Intermediário (Cloudflare, grátis)  →  API oficial da Exness
         senha do intermediário        chave de leitura da Exness
```

Leva uns 15 minutos. Você só faz uma vez.

---

## 1. Criar a chave de leitura na Exness

1. Entre na **Área Pessoal** da Exness e abra **API Management** (gerenciamento de API).
   Se essa opção não aparecer, a sua conta ou a sua região pode ainda não ter acesso à API.
2. Crie uma chave nova.
3. Em escopos, escolha **Trading** com **Read-only** (somente leitura).
   **Nunca escolha Full access.** O app só lê preços e não envia ordens.
4. Marque as contas que o app pode ler. Pode marcar a demo e a real, até 10 contas.
5. Deixe a Exness gerar o par de chaves e **copie e guarde**:
   - o **identificador da chave**, que começa com `exnsk-`;
   - a **chave privada**, um texto de 128 caracteres. Ela aparece **uma vez só**.
6. Copie o endereço que aparece no **widget DNS** da tela de chaves. Esse é o **Gateway**.
7. Anote os **números das contas** que você marcou, sem o `#`.

## 2. Publicar o intermediário na Cloudflare

1. Crie uma conta grátis em <https://dash.cloudflare.com>.
2. Vá em **Workers & Pages**, crie um **Worker** novo (o modelo "Hello World" serve) e dê um nome, por exemplo `trade-relay`. Publique.
3. Abra o editor do worker (**Edit code**), apague todo o código de exemplo, cole o conteúdo do arquivo **`worker.js`** desta pasta e clique em **Deploy**.
4. Anote o endereço do worker. Ele fica assim: `https://trade-relay.SEU-USUARIO.workers.dev`

## 3. Cadastrar as chaves no intermediário

No worker, vá em **Settings → Variables and Secrets** e adicione cada item abaixo com o tipo **Secret**:

| Nome | O que colocar |
|---|---|
| `EXN_API_KEY` | o identificador da chave (`exnsk-…`) |
| `EXN_PRIVATE_KEY` | a chave privada de 128 caracteres |
| `EXN_GATEWAY` | o endereço do widget DNS, com `https://` |
| `EXN_ACCOUNT_IDS` | os números das contas separados por vírgula, por exemplo `111111,222222` |
| `RELAY_TOKEN` | uma senha longa que você inventa. Use só letras, números, `.`, `-` e `_`: assim ela nunca aparece em endereços nem em registros |
| `ALLOWED_ORIGIN` | de onde o app vai abrir (veja abaixo) |

**`ALLOWED_ORIGIN`:**
- se você abre o `index.html` direto do computador, use `null`;
- se publicou o app (por exemplo no GitHub Pages), use o endereço dele, como `https://seunome.github.io`;
- para os dois casos, separe por vírgula: `null,https://seunome.github.io`.

Salve. Se o worker pedir, publique de novo.

## 4. Ligar no app

1. Abra o app e vá em **Ajustes → Fonte de dados → Exness (relay)**.
2. Em **Endereço do intermediário**, coloque o endereço do worker.
3. Em **Senha do intermediário**, coloque o mesmo texto do `RELAY_TOKEN`.
4. Clique em **Testar conexão**. Cada etapa aparece com ✓ ou ✗ e, se algo falhar, uma dica do que corrigir.
5. Quando tudo estiver ✓, clique em **Salvar ajustes**.

No topo vai aparecer a escolha entre a conta **Demo** e a **Real**. Os nomes dos ativos são os da sua conta: em algumas contas o ouro aparece como `XAUUSDm`, por exemplo.

## 5. Ações dos EUA (opcional, para XTB e Exness)

A partir da versão 1.7, o intermediário também traz preços de ações americanas, para os sinais de ações do app.
A XTB não tem API desde março de 2025, então os preços vêm da bolsa por um serviço de dados (Twelve Data).

1. Crie uma conta grátis em <https://twelvedata.com> e copie a sua **API key**.
2. Confirme que o worker está com o `worker.js` desta pasta (versão 1.7). Se não, cole e publique de novo (**Deploy**).
3. Em **Settings → Variables and Secrets**, adicione `TD_API_KEY`, tipo **Secret**, com a chave da Twelve Data.
4. No app: **Hoje → Sinais ao vivo → Ações dos EUA (para XTB e Exness)** → marque **Analisar ações dos EUA**.
   A linha de status deve dizer "Ligado: 20 ações".

O plano grátis permite 8 consultas por minuto e 800 por dia: cabem cerca de 20 ações em 1h e diário.
O intermediário espaça as consultas sozinho. Num plano pago, adicione a variável `TD_PER_MIN` com o limite por minuto do plano.

## Se der erro

| O teste mostra | O que fazer |
|---|---|
| ✗ Intermediário: senha errada | A senha no app tem que ser idêntica ao `RELAY_TOKEN`. |
| ✗ Intermediário: não consegui chegar | Confira o endereço do worker e o `ALLOWED_ORIGIN` (para arquivo aberto do computador, `null`). |
| ✗ Intermediário: versão antiga | Cole o `worker.js` novo no editor do worker e publique de novo. |
| ✗ Configurações do intermediário | Falta algum secret. O nome dele aparece na mensagem. |
| ✗ Chave privada | Cole a chave de 128 caracteres inteira, sem espaços. |
| ✗ Acesso à Exness (Gateway) | Confira `EXN_API_KEY`, a chave privada e o `EXN_GATEWAY`. A chave pode ter expirado ou sido revogada. |
| ✗ Conta | A chave não tem leitura dessa conta. Edite a chave na Exness ou corrija `EXN_ACCOUNT_IDS`. |
| App: "O relay ainda não tem a chave da Twelve Data" | Publique o `worker.js` versão 1.7 e crie o secret `TD_API_KEY` com esse nome exato. |
| App: "Erro nas ações: Twelve Data: …" | A Twelve Data recusou a chave. Cole a chave inteira, sem espaços. |

## Segurança

- Use **somente chave de leitura**. Mesmo que alguém descubra a senha do intermediário, só consegue ver preços.
- **Nunca** cole a chave privada nem a chave da Twelve Data em conversas, prints, GitHub ou no próprio app. Elas ficam só nos secrets da Cloudflare.
- Se achar que a chave vazou, revogue no **API Management** da Exness e crie outra.
