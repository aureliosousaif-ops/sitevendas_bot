# Mercado Pago em produção

O código de pagamento já é o mesmo para teste e produção: o que muda são as **credenciais** e o site estar
publicado em um **endereço HTTPS público**. Localhost (`http://localhost:3001`) não recebe aviso de pagamento do
Mercado Pago, então produção só funciona depois do site no ar.

## 1. Publicar o site (pré-requisito)

Hospede backend (Django) e frontend (Next.js) em um domínio com HTTPS, por exemplo `https://nickzinhabot.com.br`,
com MySQL 8 (`DATABASE_URL=mysql://usuario:senha@host:3306/banco`). Variáveis do `backend/.env` em produção:

| Variável | Valor |
|---|---|
| `DEBUG` | `False` |
| `SECRET_KEY`, `FIELD_ENCRYPTION_KEY` | novos, gerados só para produção (nunca reaproveite os de desenvolvimento) |
| `ALLOWED_HOSTS` | `nickzinhabot.com.br` |
| `CSRF_TRUSTED_ORIGINS` | `https://nickzinhabot.com.br` |
| `PUBLIC_SITE_URL` / `PUBLIC_API_URL` | `https://nickzinhabot.com.br` |
| `DATABASE_URL` | `mysql://usuario:senha@host:3306/banco` |
| `EMAIL_*` | SMTP real (recuperação de senha e avisos) |

Depois: `python manage.py migrate`, `python manage.py create_admin` e `python manage.py setup_loja_grupos`
(cria o Nickzinha Bot R$ 30/mês — R$ 85 trimestral, R$ 340 anual —, o adicional VIP R$ 4/mês e define o WhatsApp do dono).

## 2. Credenciais de produção

1. Em <https://www.mercadopago.com.br/developers/panel/app>, abra (ou crie) a aplicação da loja.
2. **Credenciais de produção** → ative-as (o Mercado Pago pede dados do negócio e do site) e copie a
   *Public Key* e o *Access Token* (`APP_USR-...`).
3. No site, entre como admin → **Configurações → Mercado Pago**, cole as duas e salve. O token é guardado
   criptografado e nunca volta para a tela. Use **Testar conexão**.

> Nunca envie o Access Token por chat, e-mail ou commit. Ele só deve ser colado no painel admin (ou no `.env`
> do servidor).

## 3. Webhook (confirmação automática)

1. Na aplicação do Mercado Pago → **Webhooks → Configurar notificações → Modo produção**.
2. URL: `https://nickzinhabot.com.br/api/payments/webhooks/mercadopago/` — evento **Pagamentos**.
3. Copie a **assinatura secreta** e cole em **Configurações → Mercado Pago → Segredo do webhook**.
   Sem o segredo o webhook é recusado (503) e nenhum pagamento é confirmado automaticamente.

## 4. Pix

A conta do Mercado Pago precisa ter uma **chave Pix cadastrada**; sem ela o Mercado Pago recusa a criação do Pix.

## 5. Teste real

Faça uma compra de verdade com um valor baixo (ex.: crie um cupom de teste), pague com Pix e confira:
pedido vira **Pago**, aparece o botão **Confirmar pagamento no WhatsApp** e o pagamento surge em
**Admin → Financeiro**. Depois estorne pelo próprio painel. Rode `python manage.py sync_pending_payments` em um
agendador (a cada 10 min) e `expire_orders` (de hora em hora) como garantia caso algum aviso se perca.
