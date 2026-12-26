#!/bin/sh
# Inicia o backend em produção (Cube Hosting ou qualquer contêiner Linux).
# Variáveis: PORT (porta que a hospedagem define), WEB_CONCURRENCY (processos do gunicorn, padrão 2),
# RUN_SETUP=1 só na primeira publicação: cria/atualiza planos e FAQs (reescreve preços!).
set -e
cd "$(dirname "$0")"

python manage.py migrate --noinput
python manage.py collectstatic --noinput
if [ "$RUN_SETUP" = "1" ]; then
  python manage.py setup_loja_grupos
fi

# Sem cron na hospedagem: a cada 10 min confere pagamentos pendentes, expira pedidos
# e envia os avisos de vencimento (cada aviso sai uma vez só).
(
  while true; do
    sleep 600
    python manage.py sync_pending_payments || echo "sync_pending_payments falhou"
    python manage.py expire_orders || echo "expire_orders falhou"
  done
) &

exec gunicorn config.wsgi:application \
  --bind "0.0.0.0:${PORT:-8000}" \
  --workers "${WEB_CONCURRENCY:-2}" \
  --timeout 60 \
  --access-logfile - --error-logfile -
