# Análise técnica — Sistema financeiro da igreja

**Repositório:** `jhonsaillon54-beep/Sistema-financeiro-da-igreja`  
**Data da análise:** 16/12/2026  
**Escopo:** inspeção estática dos arquivos versionados. A aplicação não foi executada neste ambiente; portanto, esta análise não equivale a um teste funcional em produção.

## 1. Visão geral

Apesar do nome do repositório, o código implementa principalmente um sistema de gestão de vendas e operação para a IB Shalom Internacional, identificado na interface como **VendaPro / Controle de Vendas**.

A aplicação é construída principalmente com HTML, CSS e JavaScript no navegador. Ela possui dois caminhos de persistência:

- **Modo local:** API e armazenamento em arquivos JSON operados por scripts PowerShell; os dados ficam na máquina/servidor local.
- **Modo nuvem:** autenticação e persistência no Supabase, com configuração em `app/nuvem-config.js` e camada de integração em `app/nuvem.js`.

O repositório também contém scripts BAT para iniciar o servidor e criar cópias dos dados locais, além de scripts SQL para preparar o banco Supabase.

## 2. Funcionalidades identificadas no código

- Autenticação, cadastro e encerramento de sessão.
- Cadastro, edição, listagem e exclusão de produtos.
- Controle de estoque, inclusive por sabor e acompanhamentos.
- Cadastro e gestão de clientes.
- Registro, edição, consulta e exclusão de vendas.
- Registro de recebimentos e acompanhamento de contas a receber.
- Criação e atualização de pedidos.
- Associação de vendas a eventos/finalidades.
- Painel com métricas, gráficos, produtos mais vendidos e últimas vendas.
- Fechamento por período/evento e visualização detalhada.
- Exportação/geração de planilha CSV e rotinas de integração com planilha.
- Preferência de tema e navegação adaptada para dispositivos móveis.

## 3. Pontos positivos encontrados

1. **Separação de responsabilidades:** interface em `app/app.js`, lógica de dados e sincronização em `app/nuvem.js`, e rotinas locais em arquivos PowerShell.
2. **Proteção de senhas no modo local:** o código usa PBKDF2 com salt, em vez de armazenar a senha em texto puro.
3. **Sessões locais:** os tokens são gerados e armazenados por hash no servidor.
4. **Limite de tentativas de login local:** há bloqueio após cinco falhas por um período de cinco minutos.
5. **Isolamento de dados no Supabase:** a tabela `public.registros` usa Row Level Security (RLS), com políticas que restringem operações ao `user_id = auth.uid()`.
6. **Arquivos de dados locais ignorados pelo Git:** `.gitignore` exclui a pasta `dados/` e a pasta de backups, reduzindo o risco de publicar registros reais por engano.
7. **Cabeçalhos de segurança no servidor local:** foram encontrados `Cache-Control: no-store`, `X-Content-Type-Options: nosniff` e uma política de Content Security Policy.

## 4. Problemas e riscos que merecem atenção

### Alta prioridade — política de atualização da configuração do Supabase

No arquivo `supabase/registros.sql`, a tabela `vendapro_config` permite leitura pública e possui uma política de atualização para usuários autenticados com:

- `USING (true)`
- `WITH CHECK (true)`

Isso significa que qualquer usuário autenticado pode atualizar qualquer linha dessa tabela, inclusive o indicador `tem_conta`. A tabela não contém os registros financeiros, mas essa permissão é mais ampla do que o necessário e pode permitir alterações indevidas no controle de primeiro acesso.

**Recomendação:** restringir a atualização à linha de instalação e, preferencialmente, substituir a escrita direta por uma função/RPC controlada, validando a transição do estado de instalação. Revisar também se todos os clientes precisam realmente de acesso de leitura anônima a essa tabela.

### Alta prioridade — modo de servidor acessível pela rede

O script `iniciar-rede.bat` inicia `servidor.ps1` com o parâmetro `-Publico`, permitindo acesso pela rede local. Isso é útil para vários dispositivos, mas aumenta a exposição do servidor.

**Recomendação:** usar esse modo apenas em rede confiável, restringir o acesso pelo firewall e não publicar o servidor diretamente na internet sem uma camada adequada de HTTPS, controle de acesso e proteção contra abuso.

### Média prioridade — cópias de segurança

Existe um script `backup-dados.bat` que copia a pasta `dados` para `backups-dados`. O backup é manual e permanece na mesma máquina.

**Recomendação:** criar rotina de backup agendada, manter cópias em outro dispositivo/local seguro e testar periodicamente a restauração. Proteger os arquivos porque podem conter dados de usuários e informações comerciais.

### Média prioridade — configuração e segredos

A configuração do Supabase fica no arquivo `app/nuvem-config.js`. A chave pública/anon do Supabase pode estar no frontend, desde que as políticas RLS estejam corretas. **Nunca colocar nesse arquivo a chave `service_role`, senhas ou outros segredos privilegiados.**

**Recomendação:** conferir as chaves configuradas no painel do Supabase e revisar todas as políticas RLS antes de disponibilizar o sistema publicamente.

### Média prioridade — testes automatizados e validação de implantação

Na inspeção dos arquivos principais, não identifiquei uma suíte de testes automatizados ou um fluxo de integração contínua que comprove as operações principais.

**Recomendação:** criar testes para cadastro/login, isolamento entre contas, estoque, vendas, recebimentos, pedidos, fechamento de evento, exportação e recuperação de backup.

## 5. Arquivos importantes

| Arquivo/pasta | Responsabilidade |
|---|---|
| `app/index.html` | Estrutura da aplicação web |
| `app/app.js` | Interface, eventos, renderização e navegação |
| `app/nuvem.js` | Lógica de dados, autenticação e integração local/nuvem |
| `app/nuvem-config.js` | URL e chave pública do projeto Supabase |
| `supabase/registros.sql` | Criação das tabelas, índices, permissões e políticas RLS |
| `servidor.ps1` | Servidor local em PowerShell |
| `lib/auth.ps1` | Senhas, sessões e controle de tentativas no modo local |
| `lib/api-auth.ps1` | Rotas de autenticação e cadastro locais |
| `lib/api-dados.ps1` | Operações locais de produtos, clientes, vendas e pedidos |
| `iniciar-rede.bat` | Inicialização para acesso na rede local |
| `backup-dados.bat` | Cópia manual dos dados locais |
| `.gitignore` | Exclusão de dados locais e backups do versionamento |

## 6. Plano recomendado de correção

1. Corrigir e restringir a política RLS da tabela `vendapro_config`.
2. Revisar as políticas RLS e os privilégios das demais tabelas no Supabase.
3. Revisar a exposição do servidor PowerShell no modo de rede e as regras do firewall.
4. Implementar rotina confiável de backup e teste de restauração.
5. Criar testes automatizados para as operações financeiras e de estoque.
6. Executar testes reais em ambiente de homologação antes de alterar a versão publicada.
7. Atualizar o README com instruções de instalação, configuração do Supabase e operação local.

## 7. Resultado e limitações desta análise

A estrutura do projeto apresenta uma base funcional abrangente para controle de vendas de eventos, estoque, clientes, pedidos e recebimentos. A separação entre modo local e modo nuvem é um ponto importante da arquitetura.

O principal ajuste de segurança identificado nesta leitura é a política permissiva de atualização da tabela `vendapro_config`. Também é necessário tratar com cuidado o servidor iniciado em modo de rede e fortalecer os procedimentos de backup.

**Ainda não foi confirmado por execução:** funcionamento ponta a ponta, comportamento em celulares, sincronização real com o Supabase, permissões efetivas no projeto remoto, desempenho com muitos registros ou funcionamento do deploy. Esses pontos precisam de testes no ambiente configurado.

---
*Documento gerado a partir da leitura estática dos arquivos do repositório. Nenhum dado de cliente, senha ou chave privilegiada foi incluído neste relatório.*
