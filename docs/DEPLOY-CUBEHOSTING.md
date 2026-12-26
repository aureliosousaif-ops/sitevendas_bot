# Publicar na Cube Hosting

A Cube Hosting roda cada aplicação como um **projeto** separado, com um banco de dados à parte. Este site precisa de:

| Projeto | Pasta do repositório | Linguagem | Plano sugerido |
|---|---|---|---|
| Banco MySQL | — | MySQL (complemento) | disponível a partir do plano Stack |
| Backend (API, pagamentos, admin) | `backend` | Python 3.12+ | Block (1 GB) |
| Site (o que o cliente vê) | `frontend` | Node.js 20+ | Block (1 GB); o build do Next pede memória |

Ordem: **banco → backend → site → Mercado Pago**. O site só fala com o backend por dentro (o navegador acessa tudo pelo domínio do site), então o cliente nunca vê o endereço do backend.

## 1. Banco MySQL

Crie o banco MySQL no painel e anote host, porta, usuário, senha e nome. O endereço fica assim:

```
mysql://USUARIO:SENHA@HOST:3306/NOME_DO_BANCO
```

Se a senha tiver `@`, `:`, `/` ou `#`, troque por `%40`, `%3A`, `%2F` e `%23`.

**Banco fora da Cube** (outro provedor): use o endereço público que ele der e acrescente `?ssl=true` no final, para a conexão ir cifrada pela internet:

```
mysql://USUARIO:SENHA@HOST_DO_PROVEDOR:3306/NOME_DO_BANCO?ssl=true
```

O provedor precisa aceitar conexões de fora (alguns pedem liberar o IP; a Cube fica em Virginia, EUA). Prefira um provedor nos EUA: banco longe deixa cada página mais lenta.

## 2. Backend

1. Novo projeto Python, ligado ao GitHub `aureliosousaif-ops/sitevendas_bot`, pasta **`backend`**.
2. Instalação: `pip install -r requirements.txt`
3. Comando de início: `sh start.sh`
   O script aplica as migrações, junta os arquivos estáticos, roda o gunicorn na porta `PORT` e, a cada 10 minutos, confere pagamentos pendentes, expira pedidos e envia os avisos de vencimento do plano (a Cube não tem cron).
4. Variáveis de ambiente (no painel, nunca no GitHub):

| Variável | Valor |
|---|---|
| `DEBUG` | `False` |
| `SECRET_KEY` | texto aleatório longo (veja abaixo) |
| `FIELD_ENCRYPTION_KEY` | chave Fernet (veja abaixo); **guarde-a**: sem ela as credenciais do Mercado Pago salvas no admin ficam ilegíveis |
| `DATABASE_URL` | o endereço do passo 1 |
| `ALLOWED_HOSTS` | domínio do backend que a Cube der, ex.: `nickzinha-api.cubehosting.app` |
| `CSRF_TRUSTED_ORIGINS` | `https://` + domínio do **site**, ex.: `https://nickzinhabot.com.br` |
| `PUBLIC_SITE_URL` | `https://` + domínio do site (links de e-mail e retorno do pagamento) |
| `PUBLIC_API_URL` | `https://` + domínio do backend (aviso automático do Mercado Pago) |
| `NUM_PROXIES` | `2` (Cube + site). Confira depois de publicar (ver "Depois de publicar") |
| `RUN_SETUP` | `1` **só na primeira publicação** |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL` | SMTP para recuperação de senha e avisos por e-mail ao dono |
| `WEB_CONCURRENCY` | `2` no plano de 1 GB |

Para gerar as chaves, no seu computador, dentro de `backend`:

```powershell
.venv\Scripts\python -c "import secrets; print(secrets.token_urlsafe(50))"
```

```powershell
.venv\Scripts\python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

5. Publique. Na primeira vez, `RUN_SETUP=1` cria os planos (mensal, trimestral, anual, por dia, apoio, VIP) e as dúvidas frequentes. **Depois que subir, apague `RUN_SETUP`** (ou ponha `0`): esse passo reescreve os preços, e rodaria de novo a cada reinício, desfazendo o que você mudar no admin.

6. Crie a sua conta de dono. Sem SSH, use a opção de console/terminal do painel da Cube, se houver:

```
python manage.py create_admin --email SEU_EMAIL --role owner
```

O comando pede a senha. Se o console da Cube não deixar digitar, crie a variável `ADMIN_PASSWORD` com a senha, rode o comando e **apague a variável em seguida**.

## 3. Site (frontend)

1. Novo projeto Node.js, mesmo repositório, pasta **`frontend`**.
2. Instalação e build: `npm ci && npm run build`
3. Comando de início: `npm start` (o Next usa a porta da variável `PORT`).
4. Variáveis de ambiente, definidas **antes do build** (o endereço do backend fica gravado no build):

| Variável | Valor |
|---|---|
| `BACKEND_URL` | `https://` + domínio do backend, sem barra no final |
| `NEXT_PUBLIC_SITE_URL` | `https://` + domínio do site |

5. Aponte o seu domínio para este projeto no painel e ative o HTTPS.

O backend precisa estar no ar **antes** deste build: algumas páginas (planos, termos) são geradas no build com dados do backend. Se mudar `BACKEND_URL` depois, faça um novo build.

## 4. Mercado Pago

Siga `docs/PRODUCAO-MERCADOPAGO.md`. Resumo:
- No admin do site (Configurações), cole o Access Token e a Public Key **de produção**.
- No painel do Mercado Pago, cadastre o webhook `https://DOMINIO-DO-BACKEND/api/payments/webhooks/mercadopago/` e cole a assinatura secreta no admin.
- Faça um Pix pequeno de teste e confira se o pedido muda para pago sozinho.

## Depois de publicar

- [ ] Abrir o site no celular e no computador; testar cadastro, login e "Esqueci minha senha".
- [ ] Fazer um pedido e pagar um Pix real pequeno; ver a notificação "Pagamento aprovado" no sino do admin e o e-mail.
- [ ] Abrir um chamado como cliente e responder pelo admin.
- [ ] `NUM_PROXIES`: nos logs do backend, o IP dos acessos deve ser o do visitante, não o da Cube. Se aparecer sempre o mesmo IP, ajuste o número (isso afeta o limite de tentativas de login por IP).
- [ ] Imagens enviadas pelo admin ficam em `backend/media`. Confirme com a Cube se a pasta do projeto é **persistente** entre publicações; se não for, peça um volume persistente para `media`, senão as imagens somem a cada atualização. A personagem e a logo estão no próprio site e não são afetadas.

## Atualizar o site depois

Envie as mudanças para o GitHub (`git push`) e mande republicar os dois projetos na Cube (ou ative a publicação automática, se o painel oferecer). As migrações rodam sozinhas no início do backend.
