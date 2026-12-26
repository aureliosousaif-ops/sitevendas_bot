# Nickzinha Bot — Contrato da API REST

Base: `/api/` (Django + DRF). O frontend Next.js faz *rewrite* de `/api/*` e `/media/*` para o Django,
então navegador e API compartilham a mesma origem.

## Convenções
- Autenticação por **sessão Django** (cookie `sessionid` httpOnly, `SameSite=Lax`) + **CSRF** (cookie `csrftoken`,
  enviado de volta no header `X-CSRFToken` em métodos não seguros). Sem JWT no navegador.
- JSON em `snake_case`. Valores monetários como **string decimal** (`"49.90"`). Datas ISO 8601.
- Listas paginadas: `{"count": n, "next": url|null, "previous": url|null, "results": [...]}` (`?page=`, `page_size` padrão 12, máx. 100).
- Erros: `{"detail": "mensagem"}` ou erros de validação por campo `{"campo": ["msg"]}`.
- Permissões: `público`, `autenticado`, `admin` (`is_staff`).
- Throttling: anônimo 60/min, autenticado 240/min, `auth` (login/cadastro/reset) 10/min, `pay` 10/min.

## Auth — `/api/auth/`
| Método | Rota | Perm | Corpo / Resposta |
|---|---|---|---|
| GET | `csrf/` | público | Define cookie `csrftoken`. `{"detail":"ok"}` |
| POST | `register/` | público | `{name, email, password, phone?}` → `User` (já autenticado) |
| POST | `login/` | público | `{email, password}` → `User` |
| POST | `logout/` | autenticado | 204 |
| GET | `me/` | autenticado | `User` (401 se anônimo) |
| PATCH | `me/` | autenticado | `{name?, phone?}` → `User` |
| POST | `change-password/` | autenticado | `{current_password, new_password}` → 204 |
| POST | `password-reset/` | público (5/h por e-mail) | `{email}` → 200 `{detail}` (mesma resposta exista ou não a conta) |
| POST | `password-reset/confirm/` | público | `{uid, token, new_password}` → 200 `{detail}`; 400 link inválido/expirado ou senha fraca |

`User`: `{id, name, email, phone, is_staff, date_joined}`

## Catálogo público — `/api/catalog/`
| GET | `categories/` | `[Category]` (sem paginação, só ativas) |
|---|---|---|
| GET | `bots/` | paginado `[BotListItem]`. Query: `search`, `category` (slug), `featured=true`, `min_price`, `max_price`, `ordering` = `order` \| `name` \| `-created_at` \| `price` \| `-price` |
| GET | `bots/{slug}/` | `BotDetail` (404 se inativo) |

- `Category`: `{id, name, slug, description, bot_count}`
- `Plan`: `{id, name, billing_period, billing_period_label, price, description, features: [str], is_highlighted}`
  - `billing_period`: `one_time` \| `monthly` \| `quarterly` \| `yearly`
- `BotListItem`: `{id, name, slug, tagline, image (url|null), category: Category|null, features: [str] (máx 4), starting_price (string|null), plans_count, is_featured, integration_type}`
- `BotDetail`: BotListItem + `{description, features: [str], compatibility: [str], requirements, activation_instructions, documentation_url, demo_url, plans: [Plan], faqs: [{id, question, answer}], gallery: [{id, image, caption}]}`
  - `integration_type`: `whatsapp_cloud_api` \| `manual` \| `custom`

## Conteúdo público — `/api/site/`
| GET | `settings/` | `{business_name, legal_name, document, support_whatsapp, support_email, instagram_url, address, about, payments_enabled: bool}` |
|---|---|---|
| GET | `testimonials/` | `[{id, name, role, content, rating, avatar}]` só publicados |
| GET | `faqs/` | `[{id, question, answer, category}]` só ativos |
| GET | `plans-overview/` | `[{bot: {name, slug, image}, plans: [Plan]}]` bots ativos e destacados (para a seção Planos) |

## Pedidos — `/api/orders/` (autenticado)
| POST | `orders/` | `{plan_id, coupon_code?}` → `Order` (201). Plano/bot precisam estar ativos. Reaproveita pedido `pending` igual do mesmo usuário/plano nos últimos 30 min |
|---|---|---|
| POST | `orders/validate-coupon/` | `{plan_id, coupon_code}` → `{valid, discount, total, message}` |
| GET | `orders/` | paginado `[Order]` do usuário |
| GET | `orders/{uuid}/` | `Order` (do usuário). Se houver pagamento pendente e MP configurado, sincroniza status com o MP antes de responder (no máx. 1x a cada 10 s) |
| POST | `orders/{uuid}/pay/` | `{method: "pix" \| "checkout"}` → `PaymentIntent`. 503 se MP não configurado; 409 se pedido não está pagável |
| POST | `orders/{uuid}/cancel/` | só `pending`/`awaiting_payment` → `Order` |

- `Order`: `{id (uuid), number (ex "NB-000123"), status, status_label, bot_name, bot_slug, plan_name, billing_period, unit_price, discount, total, coupon_code, created_at, paid_at, payments: [Payment], subscription_id|null}`
  - `status`: `pending` \| `awaiting_payment` \| `paid` \| `cancelled` \| `expired` \| `refunded` \| `partially_refunded`
- `Payment`: `{id, method, status, status_label, amount, created_at, approved_at, pix_qr_code, pix_qr_code_base64, pix_ticket_url, pix_expires_at, checkout_url}`
  - `status`: `pending` \| `in_process` \| `approved` \| `rejected` \| `cancelled` \| `refunded` \| `charged_back`
- `PaymentIntent`: `Payment` (o mesmo objeto). Pix devolve QR; checkout devolve `checkout_url` (init_point do Checkout Pro).

## Webhook — `/api/payments/webhooks/mercadopago/` (público, sem CSRF)
- Valida `x-signature` (`ts=...,v1=...`) com HMAC-SHA256 da string
  `id:{data.id};request-id:{x-request-id};ts:{ts};` usando o *webhook secret*. Assinatura inválida → 401.
- Registra `WebhookEvent` (único por `x-request-id`; repetido → 200 sem reprocessar).
- **Nunca confia no corpo**: consulta `GET /v1/payments/{id}` no MP, confere `external_reference` = pedido e `transaction_amount` = total.
- Atualiza `Payment` + `Order` em transação com `select_for_update`; aprovação cria `Subscription` (uma por pedido) e `Notification`.
- Sempre 200 para eventos válidos (mesmo tópicos ignorados).

## Área do cliente — `/api/account/` (autenticado)
| GET | `overview/` | `{active_subscriptions, pending_orders, total_spent, unread_notifications, recent_orders: [Order] (5)}` |
|---|---|---|
| GET | `subscriptions/` | `[Subscription]` |
| GET | `subscriptions/{id}/` | `Subscription` |
| GET | `payments/` | paginado `[Payment & {order_number, bot_name}]` |
| GET | `notifications/` | paginado `[{id, title, message, kind, link, is_read, created_at}]` |
| POST | `notifications/{id}/read/` · `notifications/read-all/` | 204 |
| GET/POST | `tickets/` | `[Ticket]` / cria `{subject, message, order_id?}` |
| GET | `tickets/{id}/` | `Ticket` com `messages` |
| POST | `tickets/{id}/reply/` | `{message}` → `Ticket` |

- `Subscription`: `{id, bot: {name, slug, image, integration_type, documentation_url, requirements, activation_instructions}, plan_name, billing_period, status, status_label, starts_at, expires_at, order_number, activation_notes, created_at}`
  - `status`: `pending_activation` \| `active` \| `suspended` \| `cancelled` \| `expired`
- `Ticket`: `{id, subject, status (open|answered|closed), status_label, order_number|null, created_at, updated_at, messages: [{id, author_name, is_staff, message, created_at}]}`

## Admin — `/api/admin/` (admin)
| GET | `dashboard/?days=30` | `{revenue_total, revenue_period, sales_count, sales_period, customers_count, new_customers_period, orders_pending, subscriptions_active, revenue_series: [{date, revenue, orders}], top_bots: [{name, slug, sales, revenue}], recent_orders: [AdminOrder]}` — **somente dados reais** |
|---|---|---|
| CRUD | `categories/` | `{id, name, slug, description, order, is_active}` |
| CRUD | `bots/` | campos completos do bot (multipart para `image`); `?search=&is_active=` |
| CRUD | `plans/` | `{id, bot, name, billing_period, price, description, features, is_active, is_highlighted, order}`; `?bot=` |
| CRUD | `bot-faqs/` · `bot-images/` | `?bot=` |
| GET | `customers/` · `customers/{id}/` | `{id, name, email, phone, date_joined, is_active, orders_count, total_spent}`; detalhe inclui `orders`, `subscriptions` |
| POST | `customers/` · PATCH `customers/{id}/` | cria/edita cliente (`is_active` para bloquear) |
| GET | `orders/` · `orders/{uuid}/` | `AdminOrder` = Order + `{customer: {id, name, email}}`; `?status=&search=` |
| GET | `payments/` | `?status=&method=` |
| POST | `payments/{id}/refund/` | `{amount?}` (vazio = total) → chama API de reembolso do MP, cria `Refund` |
| GET | `refunds/` | lista |
| GET | `webhook-events/` | auditoria de webhooks |
| GET | `subscriptions/` · PATCH `subscriptions/{id}/` | `{status, starts_at, expires_at, activation_notes}` |
| CRUD | `coupons/` | `{id, code, discount_type (percent|fixed), value, max_uses, used_count, valid_from, valid_until, is_active, min_order_value}` |
| CRUD | `testimonials/` · `faqs/` | conteúdo do site |
| GET/PATCH | `settings/` | dados comerciais + MP. Segredos **nunca retornam**: só `mp_access_token_set: bool`, `mp_webhook_secret_set: bool`. Enviar string vazia não apaga; `clear_mp_access_token: true` apaga |
| POST | `settings/test-mercadopago/` | testa credencial (`GET /users/me`) → `{ok, detail}` |
| GET | `tickets/` · POST `tickets/{id}/reply/` · PATCH `tickets/{id}/` | suporte |
| GET | `reports/sales.csv?start=&end=` · `reports/payments.csv` | exportação CSV (com proteção contra *CSV injection*) |
| GET | `audit-logs/` | logs administrativos |
