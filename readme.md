# To Schedule — Requisitos (extraídos do grupo do WhatsApp, 04/11/2026)

Equipe: Pedro (dev + Claude), Carlitos (produto, conversa com clientes), Rayssa (ex-Next Fit, visão de produto).

## Visão
- Um **sistema único** de agendamento e gestão para o ramo de beleza: barbearia, salão de beleza, clínica estética (inspirado no modelo da Next Fit).
- O "grosso" do sistema é igual para todos; ao cadastrar, a empresa escolhe o **segmento** e recebe um preset de configuração (nomes, recursos, módulos ativos).
  - Ex.: barbearia → faturamento por cadeira, faturamento geral, assinaturas.
- Painel admin usado no **PC e no celular** (web responsivo).
- Substituir ferramentas como MP Barber; pagamentos próprios no futuro.

## Módulos principais (ordem de prioridade sugerida)
1. **Cadastro / login / empresa / usuários** ← começando aqui
2. Agenda
3. Financeiro
4. Dashboard (financeiro, clientes, público, ticket, o que mais vende, faturamento por cadeira/profissional)
5. CRM
6. Relatórios

## Contas e empresas
- Cadastro tanto de **pessoa física (CPF)** quanto **empresa (CNPJ)** — deixar livre; a diferença fica no contrato.
- Fluxos: **criar empresa** ou **entrar em uma empresa existente**.
  - Entrar exige verificação: o funcionário usa o **código de convite** da empresa e o dono/secretária **aprova**.
- **Perfis de acesso**: Dono, Secretária/Recepção, Profissional (barbeiro, cabeleireiro…).
  - Permissões editáveis pelo dono (ex.: secretária não vê o financeiro).
- **Dados da minha empresa** personalizáveis: logo, cor, nome exibido.

## Modelo de negócio (fora do código)
- Venda de contrato + implantação presencial + mensalidade.
- Suporte avulso (~R$150) ou mais barato incluso no contrato (~R$75).
