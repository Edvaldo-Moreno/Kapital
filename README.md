# KAPITAL

Plataforma financeira web para Angola, construída do zero: identidade visual própria, frontend completo, autenticação, carteira, depósitos com comprovativo, levantamentos, planos de investimento, equipa/referências, histórico e painel administrativo.

> **Importante:** a aplicação arranca em **modo demonstração** quando as variáveis do Supabase não existem. Nesse modo, os dados ficam no navegador (localStorage), são fictícios e aparecem identificados como tal. Com `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` configurados, a aplicação passa a usar o backend Supabase.

---

## 1. Tecnologias

| Camada | Tecnologia |
|---|---|
| Frontend | React 18 + TypeScript + Vite 5 |
| Estilo | Tailwind CSS 3 + CSS próprio |
| Navegação | React Router 6 |
| Ícones | lucide-react |
| Backend | Supabase (PostgreSQL, Auth, Storage, Edge Functions) |
| Testes | TSX + Playwright + PostgreSQL local |

Node.js 20 recomendado.

---

## 2. Estrutura do projecto

```
kapital/
├── src/
│   ├── components/
│   │   ├── ui/            # Logo, botões, inputs, modais, tabelas, badges…
│   │   └── layout/        # AppShell, AdminShell, rotas protegidas, banners
│   ├── context/           # AuthContext e ToastContext
│   ├── lib/               # tipos, formatação Kz, validações
│   ├── pages/             # páginas públicas e da aplicação
│   │   ├── auth/          # login, registo, recuperação
│   │   └── admin/         # painel administrativo
│   ├── services/
│   │   ├── api.ts         # contrato único usado pelo frontend
│   │   ├── demo/          # implementação local (modo demonstração)
│   │   └── supabase/      # implementação de produção
│   ├── App.tsx
│   └── main.tsx
├── supabase/
│   ├── schema.sql         # tabelas, RLS, índices, funções, triggers, storage
│   ├── promote_admin.sql  # promoção do administrador
│   ├── config.toml
│   └── functions/
│       ├── create-deposit/
│       └── admin-reset-password/
├── scripts/
│   ├── test-flows.ts      # testes de integração da camada demo
│   ├── e2e.mjs            # testes end-to-end com Playwright
│   └── sql-test.sql       # validação do esquema PostgreSQL
├── .env.example
├── vercel.json
└── README.md
```

---

## 3. Início rápido (modo demonstração)

```bash
cd kapital
npm install
npm run dev
```

Abrir `http://localhost:5173`.

**Conta de demonstração da administração:**

- Telefone: `900000000`
- Palavra-passe: `Kapital@2026`

Pode também criar uma conta de utilizador normal em **Criar conta**. Para testar o fluxo completo:

1. Registe um utilizador (opcionalmente com o código de referência do administrador: `KAPITAL1`).
2. Faça um depósito e anexe um comprovativo.
3. Saia e entre como administrador.
4. Aprove o depósito em **Administração → Depósitos**.
5. Volte à conta do utilizador e verifique o saldo.
6. Solicite um levantamento; aprove e marque como pago no painel administrativo.

No modo demonstração, o comprovativo é guardado como imagem no próprio navegador. Não use dados reais.

---

## 4. Configurar o Supabase (produção)

### 4.1 Criar o projecto

1. Crie um projecto em [supabase.com](https://supabase.com).
2. No **SQL Editor**, execute o conteúdo completo de `supabase/schema.sql`.
3. O script cria tabelas, tipos, índices, políticas RLS, funções atómicas, triggers, o bucket privado `receipts` e os dados iniciais de métodos/configurações.

### 4.2 Autenticação

A aplicação usa **telefone + palavra-passe**. O Supabase Auth não aceita telefone+password sem um fornecedor SMS configurado, por isso a autenticação usa um e-mail interno derivado do número:

```
244{telefone}@phone.kapital.ao
```

O número real é guardado e validado em `profiles.phone`.

Configuração necessária no painel Supabase:

- **Authentication → Providers → Email**: desactivar **Confirm email** (caso contrário o registo fica pendente e o perfil não é criado).
- Definir comprimento mínimo de palavra-passe (recomendado 8).
- Opcional: configurar um fornecedor SMS e migrar a autenticação para OTP por telefone. Nesse caso, o e-mail derivado deixa de ser necessário.

> **Verificação de telefone:** sem fornecedor SMS, não há verificação automática do número. É uma dependência externa a resolver antes de produção.

### 4.3 Promover o administrador

1. Registe a conta administrativa na aplicação.
2. Edite `supabase/promote_admin.sql`, substituindo `900000000` pelo telefone usado.
3. Execute no SQL Editor.

O acesso administrativo exige **dois** registos: `profiles.role = 'admin'` e uma linha em `admin_users`. O frontend nunca pode alterar estes dados.

### 4.4 Deploy das Edge Functions

```bash
npm install -g supabase
supabase login
supabase link --project-ref SEU_PROJECT_REF
supabase functions deploy create-deposit
supabase functions deploy admin-reset-password
```

- `create-deposit`: valida JWT, valor, ficheiro e método, calcula SHA-256, impede duplicados, guarda o comprovativo no bucket privado e cria o pedido pendente. **Não credita saldo.**
- `admin-reset-password`: reposição de palavra-passe pela administração, com verificação de administrador no servidor.

As funções usam as variáveis automáticas `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY`. Nunca coloque a service role no frontend.

### 4.5 Variáveis de ambiente

Copie `.env.example` para `.env`:

```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```

A chave `anon` é pública por definição; a `service_role` é secreta e só existe nas Edge Functions.

### 4.6 Armazenamento

O bucket `receipts` é criado como **privado** pelo esquema SQL. As políticas permitem:

- ao utilizador: enviar e ler comprovativos na sua própria pasta;
- ao administrador: ler comprovativos para análise.

O frontend assina URLs de leitura com TTL curto. O upload do utilizador passa pela Edge Function, que usa a service role.

---

## 5. Segurança implementada

- **RLS** em todas as tabelas com dados privados.
- Saldos **nunca** são alterados directamente pelo cliente; apenas funções `SECURITY DEFINER` com verificação de permissões.
- Aprovação de depósitos e levantamentos exige `is_admin()` verificado no servidor.
- Operações atómicas com `FOR UPDATE` e `pg_advisory_xact_lock` para controlo de concorrência.
- **Idempotência** e prevenção de duplicados:
  - índice único parcial no SHA-256 do comprovativo;
  - índice único parcial para levantamentos pendentes idênticos;
  - um investimento activo por utilizador/plano;
  - chaves `idempotency_key`.
- Valores validados no servidor (montantes mínimos, métodos activos, saldos, datas dos planos).
- **Auditoria** de todas as operações financeiras e administrativas em `activity_logs`.
- Comprovativos em bucket privado; o utilizador só acede aos seus.
- Palavras-passe: o Supabase faz o hashing; no modo demo é usado PBKDF2-SHA256 com salt.
- Proteção contra tentativas excessivas: limite integrado do Supabase Auth + bloqueio temporário no modo demo.
- Sem `service_role` no frontend.
- Validação de planos no banco de dados: não é possível activar um plano sem duração, condições e datas.

### Recuperação de acesso

Sem fornecedor SMS/SMTP, a recuperação automática por telefone não é possível. Nesse cenário, a reposição é feita pelo painel administrativo (`Repor palavra-passe`), registada na auditoria. Com um fornecedor SMS configurado, recomenda-se migrar para OTP por telefone.

---

## 6. Testes

### 6.1 Fluxos de negócio (camada demo)

```bash
npm run test:flows
```

Cobre 30 cenários: registo, referências, bloqueio por tentativas, depósitos, duplicados, aprovação, rejeição, levantamentos, reserva de saldo, pagamentos, planos, investimentos, rendimentos, equipa, bloqueio de contas, reposição de palavra-passe, estatísticas e auditoria.

### 6.2 End-to-end (browser real)

```bash
npm run build
npm run preview -- --port 4173
# noutro terminal:
npm run test:e2e
```

Requer Chromium (`npx playwright install chromium`). Testa landing, login administrativo, criação de plano, registo com referência, depósito com ficheiro, aprovação, saldo, levantamento, pagamento, investimento, equipa, histórico e layout móvel sem overflow horizontal.

### 6.3 Esquema PostgreSQL

`scripts/sql-test.sql` cria stubs de `auth`/`storage` e valida o esquema completo numa base local, incluindo:

- criação de perfis/carteiras por trigger;
- referências;
- aprovação e dupla aprovação de depósitos;
- reserva, aprovação e pagamento de levantamentos;
- investimento duplicado e conclusão com rendimento;
- validação de planos e métodos de pagamento;
- RLS (utilizador vê apenas os seus dados; administrador vê todos; alteração directa de saldo bloqueada).

Exemplo:

```bash
createdb kapital_test
psql -d kapital_test -f scripts/sql-test.sql
```

**Resultados obtidos nesta entrega:** testes de fluxo, testes E2E e testes SQL concluídos com sucesso.

---

## 7. Publicação na Vercel

1. Suba o projecto para GitHub/GitLab/Bitbucket.
2. Na Vercel: **Add New → Project** e importe o repositório.
3. Framework: **Vite** (detectado automaticamente).
4. Build command: `npm run build`; output: `dist`.
5. Em **Environment Variables**, adicione:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
6. Deploy. O `vercel.json` já inclui o rewrite SPA para o React Router.

A aplicação é totalmente estática no frontend; o backend vive no Supabase.

---

## 8. Estado da entrega

### Concluído e testado

- Identidade visual original (logotipo SVG, paleta preto/roxo/violeta/magenta, tipografia, componentes).
- Landing page, login, registo, recuperação, dashboard, depósitos, investimentos, levantamentos, equipa, perfil, histórico, 404.
- Painel administrativo com dashboard, utilizadores, depósitos, levantamentos, planos e configurações.
- Autenticação, sessões, bloqueio por tentativas (demo), alteração/reposição de palavra-passe.
- Depósitos com comprovativo, validação de duplicados, aprovação/rejeição e crédito atómico.
- Levantamentos com reserva de saldo, aprovação, rejeição com devolução e marcação de pagamento.
- Planos configuráveis, validação de activação, investimento e conclusão com rendimento opcional.
- Referências, código individual, link de convite e estatísticas de equipa.
- Auditoria, RLS, funções atómicas, storage privado e Edge Functions.
- Testes de fluxo, E2E e SQL.

### Depende de dados/configuração externa

- **Unitel Money** e **IBAN**: continuam desactivados até serem fornecidos os números/dados bancários. A estrutura e o painel de configuração estão prontos.
- **Verificação de telefone**: requer fornecedor SMS no Supabase.
- **Recuperação automática por telefone**: requer SMS ou SMTP real; entretanto é feita pelo administrador.
- **Confirmação automática de pagamentos**: não existe integração com Multicaixa Express/PayPay. Os depósitos são confirmados por análise humana do comprovativo, conforme exigido. Uma integração verificada exigiria API/credenciais oficiais.
- **Termos legais, política de privacidade, licenças e regulamentação de investimento em Angola**: devem ser revistos por um jurista antes da produção.
- **Canal de suporte e domínio**: a configurar.
- **Contas administrativas**: criar e promover após o primeiro registo.

### Limitações do modo demonstração

- Dados no `localStorage` do navegador (não partilhados entre dispositivos).
- Sem backend real, sem verificação SMS, sem pagamentos reais.
- Palavra-passe de administração pré-definida para testes.
- **Não usar em produção.**

---

## 9. Notas de design e produto

- Moeda: Kwanza (Kz), formatação com separador de milhares.
- Telefone angolano: 9 dígitos, começando por 9.
- Nenhum rendimento é apresentado como garantido; taxas só aparecem quando definidas pela administração.
- Números de recebimento configurados: Multicaixa Express `922343453`, PayPay `958747761`.
- Todos os valores do dashboard são calculados a partir de dados reais da camada activa (demo ou Supabase); não existem números fictícios apresentados como reais.

---

## 10. Comandos úteis

```bash
npm run dev          # desenvolvimento
npm run build        # compilação TypeScript + Vite
npm run preview      # pré-visualização da build
npm run test:flows   # testes de integração
npm run test:e2e     # testes E2E (requer preview + Chromium)
```

---

KAPITAL · Angola · 2026
