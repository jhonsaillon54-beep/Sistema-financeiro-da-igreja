# IB Shalom Internacional — Controle de Vendas

Sistema local de controle de vendas da **IB Shalom Internacional**, com **login**, **cadastro de conta**, **produtos**, **vendas por evento**, **clientes com Google Maps** e **planilha Excel automática**. Roda direto no Windows, sem instalar Node, Python, banco de dados ou pacotes.

## Como usar

1. Dê **duplo clique no atalho `IB Shalom - Controle de Vendas`** na sua Área de Trabalho (ele abre o sistema no **Google Chrome**).
2. Se preferir, abra a pasta do projeto e dê duplo clique em `iniciar.bat`.
3. O navegador abre em `http://localhost:8787` (se não abrir, acesse esse endereço manualmente).
4. **Não abra o arquivo `app\index.html` direto no navegador.** O sistema precisa do servidor local rodando; aberto como arquivo, o cadastro e o login não conseguem salvar.
5. Crie a primeira conta (nome, e-mail e senha) — ao criar a conta você já entra no sistema, sem precisar fazer login de novo.
6. Cadastre **produtos** (nome, valor, estoque e, se quiser, uma foto), **clientes** (nome e telefone; endereço, cidade e localização do Google Maps são opcionais) e registre **vendas** informando o **evento da igreja** (ex.: Bazar de Natal, Culto de Missões).
7. Acompanhe o **Dashboard** com faturamento total, ticket médio, gráfico dos últimos 7 dias, produtos mais vendidos e **faturamento por evento**.
8. Na tela **Planilha**, baixe o arquivo Excel ou clique em **Atualizar planilha**.

No campo de senha, use o **ícone de olho** para mostrar ou esconder o que foi digitado.

Para encerrar o sistema, feche a janela preta do servidor ou pressione `Ctrl + C`. Você continua conectado na próxima vez que abrir o sistema (a sessão fica salva por até 7 dias).

> **Importante:** a janela preta do servidor precisa ficar aberta enquanto você usa o sistema. Se ela for fechada, o cadastro e o login mostram o aviso **"O sistema não está conectado ao servidor"**.

## Onde ficam os dados

| Conteúdo | Local |
| --- | --- |
| Planilha principal | `dados\planilha\Controle_de_Vendas.xlsx` |
| Cópia diária da planilha | `dados\planilha\backups\` |
| Registros | `dados\usuarios.jsonl`, `produtos.jsonl`, `clientes.jsonl`, `vendas.jsonl`, `recebimentos.jsonl` |
| Trilha de auditoria | `dados\auditoria.log` |
| Sessões ativas | `dados\sessoes.json` |

A planilha tem as abas **Resumo**, **Vendas**, **Eventos**, **Contas a Receber**, **Recebimentos**, **Itens da Venda**, **Clientes**, **Produtos** e **Usuários**.

## Vendas por evento

Toda venda é vinculada a um **evento da igreja**, para a administração saber exatamente quanto cada evento arrecadou.

- O campo **Evento da igreja** é obrigatório ao registrar a venda.
- O sistema sugere os eventos já usados, evitando nomes repetidos com grafias diferentes.
- O Dashboard mostra o **faturamento por evento**, e a planilha ganhou a aba **Eventos** com vendas, itens e total de cada um.

## Pagamentos, contas a receber e estoque

- **A combinar** é tratado automaticamente como **A receber** (o cliente ainda vai pagar). O vencimento padrão é de **10 dias**, e você pode alterar esse prazo na venda.
- O **Faturamento total** considera apenas vendas **pagas/recebidas**. Enquanto a venda estiver como **A receber**, ela aparece somente no cartão **A receber** e passa a somar no faturamento depois que você clicar em **Receber** (ou registrar a venda já como paga).
- No Dashboard, o cartão **A receber** mostra o total pendente, e a lista **Contas a receber** permite clicar em **Receber** para confirmar o pagamento.
- A venda também pode ser registrada como **A receber** mesmo com outra forma de pagamento; nesse caso informe em quantos dias o cliente vai pagar.
- A aba **Estoque** mostra a quantidade **disponível** de cada produto (estoque inicial menos o que já foi vendido), o valor parado em estoque e o alerta de **estoque baixo** ou **sem estoque**.
- O sistema **não deixa vender mais do que existe em estoque**: ao adicionar um item ou salvar a venda, a quantidade é conferida e a venda é recusada se passar do disponível.
- Quando um produto fica com **5 unidades ou menos**, aparece um aviso de **estoque baixo** (e a aba **Estoque** passa a mostrar um alerta fixo). Ao chegar a **zero**, o produto fica marcado como **sem estoque**.

## Editar e excluir lançamentos

- Produtos, clientes e vendas podem ser **editados** e **excluídos** pela própria tela, usando os botões **Editar** e **Excluir** de cada lista.
- Antes de excluir, o sistema mostra uma janela de confirmação própria, no visual do sistema (não é a janela padrão do navegador).
- Toda edição ou exclusão também fica registrada na **trilha de auditoria** (`dados\auditoria.log`).
- A tela **Planilha → Integridade dos dados** confere se os arquivos de dados estão legíveis e se a trilha de auditoria está encadeada corretamente.

Se alguém editar um arquivo `.jsonl` manualmente e deixar o conteúdo inválido, a verificação acusa o problema.

## Clientes e Google Maps

Ao cadastrar um cliente, o endereço é **opcional**. Se você preencher endereço, número, complemento ou cidade, o sistema monta um link do Google Maps. Se o cliente mandar a localização pelo WhatsApp, cole o link no campo **Localização do cliente** — ele tem prioridade. Na lista de clientes, o botão **Abrir localização** (ou **Abrir no Maps**) abre o mapa em uma nova aba, e o botão **WhatsApp** abre a conversa com o telefone cadastrado.

## Segurança

- Senhas são guardadas com **PBKDF2-SHA256** (60.000 iterações) e salt aleatório — nunca em texto puro.
- Sessões com token aleatório, expiração de **7 dias** e limite de tentativas de login. O token fica salvo no navegador e a sessão é preservada quando o servidor é fechado e reaberto — só é encerrada ao clicar em **Sair** ou depois de 7 dias.
- Em `dados\sessoes.json` só ficam os **hashes** dos tokens ativos, nunca o token em si.
- O servidor escuta apenas em `localhost` (não fica exposto na rede).
- Toda validação é refeita no servidor; a interface também valida para dar retorno rápido.

## Backup

- A pasta `dados\planilha\backups` recebe **uma cópia por dia**.
- Para backup completo, copie a pasta `dados` inteira (de preferência com o sistema fechado).

## Usar pela internet (Vercel + banco na nuvem)

O link do Vercel (`https://sistema-financeiro-da-igrejaibi-app.vercel.app`) abre o sistema **sem precisar do servidor do seu PC**, mas para os dados ficarem salvos e **compartilhados entre celular e computador** você precisa conectar um banco na nuvem (Supabase, gratuito).

### Como funciona

- **Sem configurar o banco:** o site abre em "modo local" e salva os dados **só neste aparelho/navegador** (útil para testar). Um aviso amarelo aparece na parte de baixo da tela.
- **Com o banco configurado:** os dados ficam no Supabase e o mesmo login funciona no celular e no notebook pelo link.

### Configurar o banco (uma vez)

1. Crie uma conta gratuita em [https://supabase.com](https://supabase.com) e clique em **New project** (escolha um nome e uma senha de banco).
2. No menu do projeto, abra **SQL Editor** > **New query**. Cole **todo** o conteúdo do arquivo `supabase/registros.sql` deste projeto e clique em **Run**.
3. Em **Authentication > Providers > Email**, desligue **"Confirm email"** e salve (assim o primeiro acesso entra na hora).
4. Em **Project Settings (engrenagem) > API** (ou **Data API**), copie:
   - **Project URL** (ex.: `https://xxxx.supabase.co`)
   - **anon public** (a chave pública)
5. Coloque esses dois valores no arquivo `app/nuvem-config.js` (campos `url` e `anonKey`) e faça o deploy/push — **ou** abra o site com `?config=1` no final do link (ex.: `...vercel.app/?config=1`), cole os valores e clique em **Salvar e recarregar**.
6. Crie a conta pelo próprio site. Depois disso, entre com o **mesmo e-mail e senha** no celular e no computador para ver os mesmos dados.

> Observação: no modo nuvem o download da "planilha" gera um arquivo **CSV** (abre no Excel normalmente). O servidor local do PC continua funcionando como antes.

## Solução de problemas

- **Porta 8787 em uso:** abra o terminal na pasta e rode
  `powershell -ExecutionPolicy Bypass -File servidor.ps1 -Porta 8788`.
- **Excel não atualiza:** feche o arquivo no Excel e use o botão **Atualizar planilha**.
- **Windows bloqueou o script:** use o `iniciar.bat` (ele já libera a execução só para este script). Alternativamente:
  `powershell -ExecutionPolicy Bypass -File servidor.ps1`.
- **"Failed to fetch" ou "Sem conexão com o servidor local":** a página foi aberta direto do arquivo `app\index.html` ou a janela do servidor foi fechada. Feche a aba, dê duplo clique em `iniciar.bat` e use o endereço `http://localhost:8787`. A janela preta precisa ficar aberta.
- **Esqueci a senha:** crie uma nova conta com outro e-mail. (O histórico permanece na planilha e na auditoria.)
- **Pediu login de novo:** verifique se você clicou em **Sair** e se passaram menos de 7 dias. Se o navegador estiver limpando dados ao fechar, ele apaga o token salvo — use a opção de manter os dados do site.

## Estrutura do projeto

```
servidor.ps1            Servidor HTTP local e inicialização
iniciar.bat             Atalho para abrir o sistema
app\                    Interface (HTML, CSS e JavaScript)
lib\xlsx-*.ps1          Gerador de planilhas .xlsx (Open XML + ZIP)
lib\base.ps1            Armazenamento das coleções, edição/exclusão, hash e auditoria
lib\auth.ps1            Senhas, sessões e limite de login
lib\negocio*.ps1        Dashboard e montagem da planilha
lib\api-*.ps1           Endpoints de autenticação e cadastros
lib\http.ps1            Respostas HTTP, validações e rotas
dados\                  Criada automaticamente na primeira execução
```
