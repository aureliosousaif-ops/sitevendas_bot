# Nickzinha Bot — Loja de bots para WhatsApp

Plataforma comercial completa: site público, catálogo dinâmico, checkout com Mercado Pago (Pix e Checkout Pro),
área do cliente e painel administrativo. A mascote oficial é a Nickzinha (recortes em
`frontend/public/mascot/`).

```
nick_si/
├── frontend/   Next.js 16 · React 19 · TypeScript · Tailwind 4 · Motion · shadcn/ui (Base UI)
├── backend/    Django 5.2 · DRF · SQLite local, MySQL em produção · Mercado Pago
├── docs/       API.md (contrato) · BACKEND.md (operação, pagamentos, segurança)
└── docker-compose.yml   MySQL 8.4 local (PostgreSQL opcional)
```

## Rodando localmente (Windows / PowerShell)

Backend (porta 8010):

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
copy .env.example .env   # gere SECRET_KEY e FIELD_ENCRYPTION_KEY (veja docs/BACKEND.md)
.\.venv\Scripts\python manage.py migrate
.\.venv\Scripts\python manage.py seed_demo_catalog   # opcional: catálogo inicial editável
.\.venv\Scripts\python manage.py createsuperuser
.\.venv\Scripts\python manage.py runserver 127.0.0.1:8010
```

Frontend (porta 3001):

```powershell
cd frontend
npm install
copy .env.example .env.local
npm run dev -- -p 3001
```

Acesse `http://localhost:3001`. O Next faz *rewrite* de `/api/*` e `/media/*` para o Django, então cookies de
sessão e CSRF ficam na mesma origem. Inclua a URL do frontend em `CSRF_TRUSTED_ORIGINS` no `backend/.env`.

> No ambiente desta máquina as portas 8000 e 3000 já estavam ocupadas por outros programas; por isso o projeto usa
> 8010/3001 (`.claude/launch.json`, `frontend/.env.local`).

## Rotas principais

| Público | Cliente (`/painel`) | Admin (`/admin`, só `is_staff`) |
|---|---|---|
| `/` landing · `/bots` catálogo · `/bots/[slug]` · `/checkout` · `/suporte` · `/entrar` · `/cadastro` · 404 | visão geral, meus bots, assinaturas, pedidos, pagamentos, notificações, suporte, dados, configurações | dashboard, produtos (planos, FAQ, imagens), categorias, pedidos, clientes, assinaturas, financeiro (reembolsos, CSV, webhooks), cupons, conteúdo, suporte, configurações (Mercado Pago), logs |

## Fluxo de venda

1. Cliente escolhe bot e plano → 2. cria conta/entra → 3. confere o pedido (cupom validado no servidor) →
4. paga via Pix (QR + copia e cola) ou Checkout Pro → 5. o **backend** confirma com o Mercado Pago (webhook assinado
+ consulta à API; nunca confia no navegador) → 6. pedido vira `pago`, a contratação é criada como
`aguardando ativação` → 7. o admin ativa e deixa instruções; o cliente acompanha no painel.

Sem credenciais do Mercado Pago configuradas, o pagamento responde com aviso claro — não existe aprovação simulada.

## Testes e verificação

```powershell
cd backend; .\.venv\Scripts\python manage.py test tests     # 44 testes (Mercado Pago simulado)
cd frontend; npx tsc --noEmit; npm run lint; npm run build
```

## Mascote e logo

Todas as imagens saem da arte oficial (`docs/mascote-referencia.webp`), geradas pelos scripts `docs/logo.py` e
`docs/mascot.py` (Pillow) no mesmo estilo neon: moldura violeta→rosa, coroa e brilhos.
- Logo: `frontend/public/brand/nickzinha-logo-v4.webp`, favicon `src/app/icon.png` e `apple-icon.png`.
- Mascote (`frontend/public/mascot/`): `hero-v5` e `bust-v4` (artes compostas), `avatar-v4` (redondo),
  `face-v4` (capa padrão) e `hero-v3` (recorte limpo, base da intro). Artes de vitrine em `frontend/public/art/`
  (prévia de link, capas dos bots e `erro.webp`, usada na 404 e em erros). Mapa em `components/brand/`.
- Versões anteriores ficam em `docs/mascote-antigo/`. Ao trocar uma imagem, mude o sufixo (`-v3`) para o
  navegador não mostrar a versão em cache.

## Pendências conhecidas

- Testar pagamentos com credenciais de teste do Mercado Pago e um túnel HTTPS para o webhook.
- Rodar a suíte sobre MySQL (`docker compose up -d mysql`, `DATABASE_URL=mysql://...`) antes da produção.
- Integração com a WhatsApp Business Platform: modelo e campos prontos, integração não implementada (docs/BACKEND.md).
- Revisar Termos de uso e Política de privacidade com um profissional jurídico.
- Frontend sem testes automatizados próprios (validado por typecheck, lint, build e testes manuais no navegador).

## Recuperação de senha

`/esqueci-senha` envia um link para `/redefinir-senha` (token do Django, válido por `PASSWORD_RESET_TIMEOUT`,
padrão 1 h, e de uso único). A resposta é a mesma exista ou não a conta. Após redefinir, as sessões antigas caem e
o cliente recebe um e-mail de aviso. Sem `EMAIL_HOST`, os e-mails aparecem no console do backend; em produção
configure as variáveis `EMAIL_*` do `backend/.env.example`.
