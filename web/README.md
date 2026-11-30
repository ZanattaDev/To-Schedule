# To Schedule — web

Agendamento e gestão para barbearias, salões e clínicas estéticas. Requisitos em [`../REQUISITOS.md`](../REQUISITOS.md).

Stack: Next.js 15 (App Router, Server Actions) · Prisma · SQLite (trocar por Postgres em produção) · Tailwind 4.

## Rodar

```bash
npm install
cp .env.example .env   # gere um AUTH_SECRET: openssl rand -base64 32
npx prisma migrate dev
npm run dev
```

## O que já existe

- Login, cadastro, esqueci/redefinir senha e 2FA, tudo por **rotas de API** (`src/app/api/auth`, `src/app/api/account`).
- Tela de acesso animada (vitrine 3D com parallax, aurora, cascata) em `src/app/(auth)` + `src/app/auth.css`.
- Onboarding: **cadastrar minha empresa** ou **entrar em uma empresa** por código de convite.
- Empresa com segmento (barbearia, salão, clínica estética, outro), CPF ou CNPJ validados, endereço, cor e logo.
- Equipe: dono aprova/recusa pedidos, define perfil (Dono, Recepção, Profissional) e permissões por módulo.
- Painel responsivo (PC e celular) com a marca da empresa.
- **Agenda** (`/painel/agenda`): visão de dia (uma coluna por profissional) e de semana, horário livre calculado pelo expediente, bloqueios e atendimentos; clicar num espaço vazio já abre o agendamento naquela hora; status (confirmar, concluir, faltou, cancelar), remarcar e lembrete por WhatsApp.
- **Cancelar e bloquear (barbeiro no celular)**: botão **Bloquear** na Agenda e no Início (algumas horas, resto do dia, dia inteiro ou férias); tocar num horário vazio também permite só bloquear; tocar num bloqueio libera. Se já houver cliente marcado, o sistema pergunta se cancela ou mantém e monta a mensagem de WhatsApp para cada um. Cancelamento com motivo e aviso pelo WhatsApp; horário com pagamento precisa de estorno antes. Cancelados ficam escondidos na grade (dá para mostrar).
- **Serviços** (`/painel/servicos`): duração, preço, cor e quem faz.
- **Horários da equipe** (`/painel/horarios`): expediente semanal com pausas, quem atende, folgas/bloqueios.

- **Clientes / CRM** (`/painel/clientes`): segmentos automáticos (VIP, ativo, novo, em risco, sumido), aniversariantes, busca por nome/telefone/etiqueta, mensagens prontas de WhatsApp (reconquista e parabéns); ficha com visitas, total gasto, ticket médio, ritmo de volta, gasto por mês, serviço e profissional preferidos, histórico e anotações da equipe. "Agendar" na ficha abre a agenda com o cliente escolhido.

- **Financeiro** (`/painel/financeiro`):
  - *Visão geral*: faturamento × período anterior, taxas, comissões, despesas e lucro; entradas/saídas por dia; faturamento por cadeira/profissional, formas de pagamento, serviços e categorias de despesa.
  - *Caixa*: abrir/fechar com conferência do dinheiro (sobra/falta), recebimentos do dia, venda avulsa (produtos), concluídos sem pagamento e estorno com motivo.
  - *Despesas*: por categoria, pagas/a pagar, alerta de contas vencendo.
  - *Comissões*: por profissional no período, pagamento que vira despesa automaticamente; o profissional vê só a dele.
  - *Taxas e comissões*: taxa da maquininha por forma de pagamento e % de cada profissional.
  - Na agenda, "Receber e concluir" fecha a comanda: desconto, divisão em até 3 formas e cálculo de troco.

- **Início** (`/painel`): painel do dia conforme o acesso de cada um — próximos atendimentos (ou os de amanhã), recebido hoje com tendência de 7 dias, mês × mesmo período do mês anterior, a receber, aniversariantes do dia com parabéns pelo WhatsApp, clientes em risco, comissão do profissional e lista do que falta configurar.
- **Relatórios** (`/painel/relatorios`): resumo com dicas automáticas e 12 meses de faturamento × lucro; agenda (mapa de calor dos horários de pico, faltas, cancelamentos, dia da semana); clientes (novos × recorrentes, taxa de retorno, origem, quem mais gastou); equipe (faturamento, ticket, ocupação, fidelização); serviços. Exportação CSV para Excel (atendimentos, entradas/saídas, clientes, equipe, serviços), registrada em Segurança e protegida contra fórmulas maliciosas.

- **Minhas finanças** (`/painel/financas`, plano Pro): controle de dinheiro **pessoal** de cada pessoa da equipe — entradas e gastos por categoria, contas a pagar/receber, lançamentos que se repetem todo mês, limite por categoria, metas/caixinhas, gráfico de 6 meses e a comissão do mês lançada com 1 clique. Os dados pertencem ao usuário (não à empresa): o dono não vê, não entram em relatórios nem exportações. Liberado para quem está ativo em pelo menos uma empresa Pro.
- **Plano** (`/painel/plano`): mostra Grátis × Pro. Enquanto não há cobrança online, o plano é definido com `node prisma/set-plan.mjs "Nome da empresa" PRO` (ou `FREE`).

- **Painel admin** (`/admin`, só para a equipe To Schedule): visão geral da plataforma (empresas, pessoas, cadastros por dia, planos, testes acabando), lista de **empresas** (filtro por tipo, CNPJ/CPF e plano; tornar **VIP**, Pro até uma data, +7/30/90 dias, voltar para Grátis, suspender/reativar), lista de **pessoas** (VIP pessoal, desbloquear, desconectar aparelhos, desativar/reativar) e **registro** de tudo que o admin fez.
  - O primeiro admin vem do comando `node prisma/make-admin.mjs email` (com `--remove` tira). Depois, em **Equipe do painel**, um admin adiciona outros **admins** ou **moderadores** (confirmando com a própria senha). Moderador vê tudo, estende teste grátis, desbloqueia e desconecta contas; VIP, planos, suspensão, desativação e a equipe ficam só com admin.
  - Em produção o admin precisa estar com a verificação em duas etapas ligada. No Mac, `ADMIN_REQUIRE_2FA="false"` no `.env` dispensa.
  - Para quem não é admin, `/admin` responde 404. O admin vê contagens, mas não os clientes das empresas nem as finanças pessoais de ninguém.

Regras do financeiro (em `src/lib/finance.ts`): valores sempre em centavos; a soma dos pagamentos tem que fechar com o valor do atendimento; desconto só antes do primeiro pagamento; estorno não apaga (fica registrado com motivo e o atendimento volta para "a receber"); lucro por competência = recebido − taxas − comissões geradas no período − despesas (a despesa "Comissões" do pagamento não entra de novo); recepção recebe, mas só quem tem a permissão "Financeiro" vê relatórios, despesas e estorna.

Regras do CRM (em `src/lib/crm.ts`): segmento calculado pelo histórico (sumido = 90+ dias sem vir; em risco = passou 1,5× do intervalo de costume; VIP = 5+ visitas e frequente); telefone não se repete entre clientes (e o agendamento reaproveita a ficha pelo telefone); quem não aceitou mensagens (LGPD) não recebe sugestão de WhatsApp; o dono pode apagar os dados de um cliente (direito de eliminação), mantendo os atendimentos anônimos no faturamento.

Regras da agenda (em `src/lib/agenda.ts`): nunca marca em cima de outro horário ou de um bloqueio (checado de novo dentro da transação, então dois pedidos simultâneos não marcam o mesmo horário); fora do expediente só como "encaixe" do dono/recepção; profissional vê e mexe só na própria agenda. Datas ficam em UTC no banco e são convertidas pelo fuso da empresa (`src/lib/time.ts`).

Dados de demonstração para a Barbearia do Zé: `node prisma/seed-demo.mjs` (recria serviços, horários, 35 clientes, 8 meses de atendimentos, recebimentos, despesas, comissões e o caixa do dia).

## Segurança

| Camada | Como |
| --- | --- |
| Senhas | bcrypt custo 12; mínimo 10 caracteres com letras e números; recusa senhas vazadas (Have I Been Pwned, k-anonymity) |
| Sessão | token aleatório de 256 bits em cookie `httpOnly` + `SameSite=Lax` (`__Host-` e `Secure` em produção); só o SHA-256 fica no banco; expira com 7 dias parado / 30 dias no máximo; dá para derrubar pela tela Segurança |
| Força bruta | limite por IP e por e-mail; conta trava 15 min após 5 erros (senha ou 2FA); bcrypt roda mesmo com e-mail inexistente (tempo igual) |
| 2FA | TOTP (Google Authenticator etc.), segredo cifrado com AES-256-GCM, anti-reuso do código, 8 códigos de recuperação (hash) |
| Redefinir senha | token de uso único, 30 min, só o hash salvo, vai no `#` do link (não chega a logs); derruba todas as sessões |
| CSRF | API só aceita JSON com `Origin` do próprio site; `Sec-Fetch-Site` conferido |
| Cabeçalhos | CSP com nonce por request, `frame-ancestors 'none'`, HSTS (prod), nosniff, Referrer/Permissions-Policy, COOP/CORP |
| Auditoria | tabela `AuthEvent` (login, falhas, bloqueios, 2FA, troca de senha) visível em Painel → Segurança |
| Dados sensíveis | Prisma omite `passwordHash`, `totpSecret` e `recoveryCodes` de toda consulta por padrão |

Produção: definir `AUTH_SECRET`, `DATA_ENCRYPTION_KEY`, `APP_URL`, `RESEND_API_KEY`/`EMAIL_FROM` e, de preferência, `TURNSTILE_*` (anti-robô). Com mais de uma instância, trocar o limitador em memória (`src/lib/rate-limit.ts`) por Redis.

## Contas de teste (banco local `prisma/dev.db`)

| Perfil | E-mail | Senha |
| --- | --- | --- |
| Dono — Barbearia do Zé | dono@teste.local | teste1234 |
| Profissional | func@teste.local | Agenda#Teste2026 |
| Sem empresa ainda | pedro@teste.local | Corte&Barba2026 |

Em dev, o link de "esqueci a senha" aparece no terminal do `npm run dev`.

## Publicação (Vercel)

- Site: https://to-schedule.vercel.app (projeto `to-schedule`, conta "pedro's projects").
- Banco: Turso (SQLite na nuvem, Marketplace da Vercel). O app usa o Turso quando `TURSO_DATABASE_URL` existe; sem ela, o arquivo local `prisma/dev.db`.
- Segredos de produção (`AUTH_SECRET`, `DATA_ENCRYPTION_KEY`) são próprios da Vercel, diferentes dos locais.
- Publicar de novo: `npx vercel deploy --prod`
- Mudou o banco (nova migração)? Rode as migrações no Turso antes de publicar:
  `npx vercel env pull .env.turso --environment production` e depois `set -a; source .env.turso; set +a; npm run db:turso` (apague o `.env.turso` em seguida).
- Contas de teste do site: `node prisma/demo-accounts.mjs` (com as variáveis do Turso) gera senhas fortes em `CONTAS-TESTE.local.md`, que não vai para o git nem para a Vercel.
