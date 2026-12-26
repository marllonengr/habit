# Habit 2.0.0

PWA de hábitos em português para iPhone e computador. React, TypeScript, Vite, Lucide, Recharts e IndexedDB. O núcleo de calendário, recorrência e validação reutiliza o formato JSON da geração 1.0.3. O aplicativo web funciona sem Scriptable ou iCloud.

## Desenvolvimento no Windows

Use Node.js 22 LTS e npm. A configuração foi testada também no Node 20.17.

~~~powershell
npm ci
Copy-Item config.example .env.local
npm run dev
~~~

Pule a cópia se já tiver .env.local. Deixe os dois valores vazios para trabalhar apenas no navegador. Para ativar a nuvem, defina VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY com o endereço HTTPS do projeto e a chave publicável sb_publishable_. Nunca informe segredos ou chaves administrativas. As variáveis VITE são incorporadas ao frontend.

Acesse http://localhost:3000. O Vite atualiza a interface durante o desenvolvimento. O service worker é exclusivo do build de produção. Use npm run build e npm run preview para testar a instalação e o cache no computador.

## Primeiro acesso e migração

1. No Habit anterior, exporte o JSON em Ajustes. Guarde o original em local privado. Não coloque backups no repositório.
2. No navegador ou PWA instalado, abra Ajustes → Primeiro acesso. Cadastre o endereço autorizado, confirme o e-mail e entre. Mantenha a confirmação de e-mail habilitada no Supabase.
3. Espere o indicador Sincronizado. Em Ajustes → Importar JSON, escolha o arquivo e confirme a substituição. Verifique Histórico e Estatísticas. Importe uma única vez e deixe os demais dispositivos receberem a atualização.
4. O perfil local e a conta têm bases separadas. Para transferir o perfil local, exporte antes de entrar. A opção Baixar cópia anterior protege a última substituição neste navegador. Exporte com frequência, especialmente antes de limpar dados ou trocar de dispositivo.
5. Em Hoje, toque no círculo para concluir ou no título para preencher as medidas. Gerenciar permite editar, ordenar e excluir. A semana começa na segunda-feira. A sequência considera os dias completos com atividades, mantendo o dia atual em aberto. A data acompanha o fuso local. O Histórico permite corrigir conclusões passadas.

## Supabase e acesso

As migrações em supabase/migrations devem ser aplicadas em ordem em um projeto dedicado. A segunda restringe a criação de usuários de todo o projeto. Não a aplique em um projeto compartilhado. A lista privada de convites não contém dados no Git. No editor SQL administrativo, inclua o e-mail autorizado com um comando separado, substituindo apenas o endereço de exemplo.

~~~sql
insert into habit_private.invites(email) values ('usuario@example.test') on conflict do nothing;
~~~

A autorização vem de app_metadata atribuída pelo gatilho. Remover um convite não revoga uma conta existente. Para revogá-la, bloqueie o usuário no painel e revogue sessões. As políticas de habit_state exigem identidade e autorização. Dados pessoais ficam em JSONB por conta, com limite de 8 MiB. O banco valida estrutura, proprietário e sequência de revisões. O cliente valida os hábitos e medições antes de gravar.

Em Authentication → URL Configuration, defina a Site URL como a origem HTTPS definitiva e adicione a mesma origem com barra final e http://localhost:3000/ às Redirect URLs. Evite curingas. Ative Email com confirmação e cadastro para o primeiro acesso autorizado. Após cadastrar a conta pessoal, é possível desativar novos cadastros. Confira as restrições de entrega e limites do SMTP padrão no painel. Use Esqueci a senha para recuperar o acesso.

## Cloudflare Pages

Use o plano Free. Em Workers & Pages abra a opção Pages, conecte o GitHub, autorize apenas este repositório privado e importe-o. Selecione main, raiz do repositório, comando npm run build, saída dist, NODE_VERSION=22 e as duas variáveis publicáveis de produção. Não conecte prévias de branches não confiáveis ao banco de produção. Salve e publique. A integração Git publica automaticamente novos commits de main. Use a URL HTTPS pages.dev gerada e atualize os redirecionamentos no Supabase. Não há servidor de aplicação, funções pagas ou necessidade de domínio próprio.

## Instalação, conexão e atualizações

No iPhone, abra a URL HTTPS no Safari, toque em Compartilhar e em Adicionar à Tela de Início. Se aparecer a opção Abrir como App da Web, deixe-a ativa. Abra pelo ícone e faça login nesse contexto. No Windows use o comando de instalação do Edge ou Chrome. O app instalado não cria widgets nativos do iOS.

A primeira abertura online prepara o cache. Verifique o modo avião antes de depender do acesso offline. A sincronização acontece ao editar, reabrir, reconectar ou voltar à janela e periodicamente enquanto ela está visível. O iOS pode suspender apps fechados. O envio usa atualização condicional de revisão. Alterações independentes por data e hábito se combinam. Versões incompatíveis exigem uma escolha, com download de ambas disponível. Cada navegador conserva dados em IndexedDB mesmo após sair. Use um perfil de navegador pessoal. Não limpe o armazenamento com alterações pendentes.

A nova versão aguarda a confirmação de atualização. Salve os formulários, espere a sincronização e feche outras abas antes de aceitar. O cache contém apenas recursos da interface. Se uma publicação falhar, restaure o deployment anterior no Pages e reverta o commit correspondente.

## Verificações

- npm test executa as regras, importação, IndexedDB, conflitos e migrações em PostgreSQL local com identidade simulada.
- npm run build verifica TypeScript e cria dist com o cache versionado.
- npm run e2e usa Chrome instalado para testar quatro larguras, interação, recarga offline, exportação, restauração e erro de login simulado quando configurado.
- Para WebKit no PowerShell, use npx playwright install webkit e depois $env:WEBKIT=1 antes de npm run e2e. O WebKit no Windows não reproduz integralmente o iOS.
- Antes de uso definitivo, valide confirmação de e-mail, redefinição de senha, instalação no iPhone e uma conclusão de teste que apareça no computador. Não use dados reais em capturas de teste.

