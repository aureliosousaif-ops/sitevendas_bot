# Backend — Nickzinha Bot

Django 5.2 + DRF. Contrato da API em `docs/API.md`. Apps: `accounts`, `catalog`, `sales`, `payments`,
`core`, `support`, `adminapi` (`/api/admin/`). O Django admin (`/django-admin/`) é o fallback; pedidos,
pagamentos, reembolsos, webhooks e logs são somente leitura nele.

## Como rodar (Windows / PowerShell)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
Copy-Item .env.example .env          # preencha; se .env já existir, não sobrescreva
.\.venv\Scripts\python manage.py migrate
.\.venv\Scripts\python manage.py seed_demo_catalog     # opcional: conteúdo inicial editável
.\.venv\Scripts\python manage.py createsuperuser       # pede e-mail, nome e senha
.\.venv\Scripts\python manage.py runserver 8000
.\.venv\Scripts\python manage.py test tests            # testes (Mercado Pago simulado)
```

Alternativa não interativa: `manage.py create_admin --email voce@exemplo.com --password "..."`
(a senha fica no histórico do shell; prefira `createsuperuser`).

O `seed_demo_catalog` cria 3 categorias, 4 bots com planos e FAQs e as FAQs do site. Não cria clientes,
pedidos, pagamentos nem depoimentos. Os preços são exemplos: revise antes de publicar. É idempotente e não
sobrescreve edições.

## Banco local

Desenvolvimento: SQLite em `backend/db.sqlite3` (deixe `DATABASE_URL` vazio). **Produção: somente MySQL 8.0.13+** — com `DEBUG=False` o servidor não inicia sem `DATABASE_URL=mysql://...` (driver `mysqlclient`,
já no `requirements.txt`). Conexão em `utf8mb4`, `STRICT_TRANS_TABLES` e isolamento `READ COMMITTED`.

```powershell
docker compose up -d mysql    # MySQL 8.4 local, na raiz do projeto
# backend/.env: DATABASE_URL=mysql://nickzinha:nickzinha_local@127.0.0.1:3306/nickzinha
.\.venv\Scripts\python manage.py migrate
.\.venv\Scripts\python manage.py setup_loja_grupos
```

Na hospedagem, crie o banco com `utf8mb4` / `utf8mb4_unicode_ci` e use o host, usuário e senha que o painel
fornecer. Senha com `@ : / #` precisa ser codificada na URL (`@` → `%40`). O usuário do banco precisa de
permissão para criar tabelas (migrate). PostgreSQL continua aceito (`postgres://...`,
`docker compose --profile postgres up -d db`).
A porta local é publicada só em `127.0.0.1`. Em SQLite `select_for_update` não trava linhas; use MySQL em produção.

## Variáveis de ambiente

Todas documentadas em `backend/.env.example`.

| Variável | Uso |
|---|---|
| `SECRET_KEY`, `FIELD_ENCRYPTION_KEY` | obrigatórias com `DEBUG=False` |
| `DEBUG` | padrão `False` |
| `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS` | hosts aceitos e origem do frontend |
| `DATABASE_URL` | `mysql://user:senha@host:3306/banco` (ou Postgres); vazio = SQLite |
| `PUBLIC_SITE_URL` | `back_urls` do checkout |
| `PUBLIC_API_URL` | `notification_url` (só enviada se for `https://`) |
| `MERCADOPAGO_*` | usados quando o painel não tem valor |
| `LOG_LEVEL`, `LOG_FILE` | logging |
| `NUM_PROXIES` | proxies confiáveis (padrão 1) |
| `SECURE_SSL_REDIRECT`, `SECURE_HSTS_SECONDS` | produção |

## Mercado Pago

1. Em https://www.mercadopago.com.br/developers crie uma aplicação e copie o **Access Token** e a
   **Public Key** (comece pelas credenciais de teste).
2. Salve em `PATCH /api/admin/settings/` (painel) ou no `.env`. Os segredos são gravados criptografados e
   nunca retornados. `clear_mp_access_token` / `clear_mp_webhook_secret` apagam o valor do banco; se houver
   valor no `.env`, ele volta a valer.
3. Teste com `POST /api/admin/settings/test-mercadopago/`.
4. Exponha o backend por HTTPS (ex.: `cloudflared tunnel --url http://localhost:8000` ou `ngrok http 8000`),
   defina `PUBLIC_API_URL=https://<host>` e inclua o host em `ALLOWED_HOSTS`.
5. No painel do Mercado Pago, em **Webhooks**, cadastre
   `https://<host>/api/payments/webhooks/mercadopago/`, marque o evento **Pagamentos** e copie a
   **assinatura secreta** para as configurações. Sem segredo, o webhook responde 503 e nada é processado.
6. Teste com usuários e cartões de teste do Mercado Pago. O Pix em modo de teste pode não ser aprovável;
   o simulador de webhook do painel envia IDs fictícios, que são registrados como ignorados.

Regras aplicadas:

- O valor e o status vêm sempre de `GET /v1/payments/{id}`; o corpo do webhook não é confiável.
- Assinatura HMAC-SHA256 com tolerância de 15 min; eventos deduplicados por `x-request-id`.
- Falha ao consultar o MP responde 502 para o provedor reenviar.
- Segundo pagamento aprovado no mesmo pedido fica `is_duplicate` e gera notificação para os admins, que
  reembolsam pelo painel.
- Pagamento aprovado em pedido cancelado ou expirado é honrado (o dinheiro foi recebido) e notificado.
- Cupom de 100% gera pedido já `paid`, sem cobrança.
- `auto_return` só é enviado quando `PUBLIC_SITE_URL` é HTTPS.

## Tarefas agendáveis

| Comando | Frequência sugerida |
|---|---|
| `manage.py sync_pending_payments [--days 7]` | a cada 5 min |
| `manage.py expire_orders` (pedidos > 24 h e assinaturas ativas vencidas) | de hora em hora |
| `manage.py clearsessions` | diária |

No Windows use o Agendador de Tarefas; no Linux, cron.

## Backups

- MySQL: `mysqldump --single-transaction --default-character-set=utf8mb4 -u nickzinha -p nickzinha > backup.sql`
  (local: `docker compose exec -T mysql mysqldump --single-transaction -unickzinha -pnickzinha_local nickzinha > backup.sql`)
- Postgres: `docker compose exec -T db pg_dump -U nickzinha -Fc -f /tmp/nickzinha.dump nickzinha` e depois
  `docker compose cp db:/tmp/nickzinha.dump .`
- SQLite: `python -c "import sqlite3; sqlite3.connect('db.sqlite3').backup(sqlite3.connect('backup.sqlite3'))"`
- Copie também `backend/media/` e guarde a `FIELD_ENCRYPTION_KEY` separadamente (sem ela os segredos
  salvos não podem ser lidos).

## Segurança e produção

- Sessão httpOnly + CSRF (inclusive em login e cadastro); throttling por escopo; validadores de senha.
- Com `DEBUG=False`: cookies `Secure`, HSTS (com `includeSubDomains` e `preload`; ajuste
  `SECURE_HSTS_SECONDS` antes de publicar), redirect para HTTPS e `SECURE_PROXY_SSL_HEADER`. O proxy precisa
  enviar `X-Forwarded-Proto`; se ele fala HTTP com o Django sem esse header, há loop de redirect.
- Uploads: até 5 MB, formato verificado pelo Pillow, nome aleatório.
- `AuditLog` para escritas em `/api/admin/`; CSV protegido contra *formula injection*.
- `/media/` só é servido pelo Django com `DEBUG=True`; em produção sirva a pasta pelo proxy.
  Estáticos: `manage.py collectstatic` (WhiteNoise).
- Servidor Linux: `gunicorn config.wsgi`.
- O throttling usa cache em memória (por processo). Com vários workers, configure Redis/Memcached.
- `NUM_PROXIES` deve refletir o número real de proxies; use 0 se o Django for exposto diretamente.
  Requisições de renderização no servidor do Next compartilham o mesmo IP e o limite anônimo (60/min).
- `/django-admin/` não tem limite de tentativas de login: restrinja o acesso no proxy.

## Formatos não detalhados no contrato

- Listas do admin são paginadas. `customers/?search=`, `subscriptions/?status=`, `tickets/?status=`.
- `next`/`previous` são caminhos relativos; imagens são URLs relativas (`/media/...`).
- `AdminPayment` = Payment + `order_id, order_number, bot_name, customer, provider_payment_id,
  refunded_amount, is_duplicate`.
- `Refund` = `{id, payment_id, order_number, amount, status, provider_refund_id, created_by, created_at}`.
- `WebhookEvent` = `{id, request_id, topic, action, data_id, status, error, created_at, processed_at}`.
- `AuditLog` = `{id, actor, action, target_type, target_id, metadata, ip, created_at}`.
- Assinatura no admin inclui `customer` e `config`; ticket no admin inclui `customer`.
- Testimonial no admin: `{id, name, role, content, rating, avatar, is_published, order, created_at}`;
  FAQ: `{id, question, answer, category, order, is_active}`.

## Adições ao contrato

- `GET /api/catalog/plans/{id}/` (público): `Plan` + `bot: {id, name, slug, image, tagline}`;
  404 se o plano ou o bot estiver inativo.
- `POST /api/orders/validate-coupon/` (autenticado) com cupom inválido responde **200**
  `{"valid": false, "discount": "0.00", "total": "<preço do plano>", "message": "..."}`.
  Plano inexistente ou inativo continua sendo 400.

## WhatsApp Business Platform (trabalho futuro)

Não há integração com o WhatsApp neste backend: a ativação é manual. O campo `Subscription.config` (JSON,
**não secreto**) serve para anotar o status da ativação. Para integrar a Cloud API serão necessários:

- conta Meta Business verificada e app com o produto WhatsApp;
- **access token** permanente (usuário do sistema), **Phone Number ID** e **WABA ID** por cliente;
- **webhook verify token** e App Secret para validar `X-Hub-Signature-256`;
- número dedicado, templates aprovados, opt-in e respeito à janela de atendimento de 24 h;
- armazenamento criptografado das credenciais (modelo próprio, reutilizando `core.crypto`), fila para
  processar mensagens e política de privacidade/LGPD.

Recursos em grupos são limitados na API oficial; valide a viabilidade antes de vender esse tipo de bot.

## Correções da revisão de segurança (2026-12-24)

- **Cupom:** o uso é reservado na criação do pedido (cupom travado com `select_for_update`) e devolvido ao
  cancelar/expirar. Impede ultrapassar `max_uses` com vários pedidos pendentes. Em SQLite o lock não existe;
  a garantia contra corrida total depende do PostgreSQL.
- **Checkout Pro:** a preferência expira junto com o pedido (24 h) ou com a validade do cupom, o que vier antes.
- **Login:** além do limite por IP (`auth`), há limite por e-mail (`login_email`, 20/hora).
- **X-Forwarded-For:** o rewrite do Next repassa o XFF enviado pelo cliente. Em produção coloque um proxy de borda
  (Nginx, Cloudflare, Vercel) que **sobrescreva** o `X-Forwarded-For` antes do Next e ajuste `NUM_PROXIES`;
  caso contrário o limite por IP e o IP do log de auditoria podem ser forjados.
- `/django-admin/` não tem limite de tentativas: não exponha essa rota publicamente (bloqueie no proxy).
