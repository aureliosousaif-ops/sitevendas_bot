"""Conteúdo inicial editável. Não cria clientes, pedidos, pagamentos nem depoimentos."""
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction

from catalog.models import Bot, BotFAQ, Category, Plan
from core.models import SiteFAQ, StoreSettings

CATEGORIES = [
    ("atendimento", "Atendimento", "Respostas automáticas, triagem e encaminhamento para a equipe."),
    ("vendas", "Vendas e Catálogo", "Apresentação de produtos, coleta de pedidos e acompanhamento."),
    ("organizacao", "Agendamento e Grupos", "Horários, lembretes e moderação de comunidades."),
]

COMMON_REQUIREMENTS = (
    "Número de telefone dedicado ao bot, informações do seu negócio e um responsável "
    "para acompanhar a configuração. Os requisitos finais são confirmados na ativação."
)
ACTIVATION = (
    "Após a confirmação do pagamento, a assinatura fica como \"Aguardando ativação\". "
    "Nossa equipe entra em contato para coletar as informações, configurar o bot e testar com você."
)

BOTS = [
    {
        "slug": "atendimento-inteligente", "category": "atendimento", "name": "Atendimento Inteligente",
        "tagline": "Primeiro atendimento organizado, mesmo fora do horário comercial.",
        "description": "Recebe o cliente, apresenta um menu de opções, responde às dúvidas frequentes "
        "cadastradas e transfere a conversa para uma pessoa quando necessário.",
        "features": ["Menu de opções", "Respostas para dúvidas frequentes", "Transferência para atendente",
                     "Mensagem de ausência", "Horário de funcionamento"],
        "price": "59.90", "featured": True,
        "faq": ("O bot substitui minha equipe?",
                "Não. Ele faz a triagem e responde o repetitivo; casos específicos vão para um atendente."),
    },
    {
        "slug": "vitrine-de-vendas", "category": "vendas", "name": "Vitrine de Vendas",
        "tagline": "Seu catálogo apresentado dentro da conversa.",
        "description": "Organiza produtos por categoria, mostra preços e descrições e registra o "
        "interesse do cliente para sua equipe concluir a venda.",
        "features": ["Catálogo por categorias", "Coleta de pedidos", "Resumo para o vendedor",
                     "Mensagens de acompanhamento"],
        "price": "79.90", "featured": True,
        "faq": ("O pagamento do meu cliente é feito pelo bot?",
                "Por padrão o bot registra o pedido e sua equipe conclui a cobrança pelo meio que você usa."),
    },
    {
        "slug": "agenda-facil", "category": "organizacao", "name": "Agenda Fácil",
        "tagline": "Agendamentos e lembretes sem troca interminável de mensagens.",
        "description": "Coleta o serviço, a data e o horário desejados, registra a solicitação e envia "
        "lembretes conforme as regras combinadas na configuração.",
        "features": ["Solicitação de horários", "Confirmação e remarcação", "Lembretes",
                     "Lista de serviços"],
        "price": "69.90", "featured": True,
        "faq": ("Integra com minha agenda atual?",
                "Depende da ferramenta. Informe qual você usa antes da compra para avaliarmos."),
    },
    {
        "slug": "nickzinha-bot", "category": "organizacao", "name": "Nickzinha Bot",
        "tagline": "Boas-vindas, regras e moderação para a sua comunidade.",
        "description": "Ajuda a manter grupos organizados com boas-vindas, divulgação de regras e "
        "apoio à moderação. A disponibilidade de cada recurso depende das políticas do WhatsApp.",
        "features": ["Mensagem de boas-vindas", "Comando de regras", "Filtro de links",
                     "Avisos programados"],
        "price": "39.90", "featured": False,
        "faq": ("Funciona em qualquer grupo?",
                "Recursos em grupos têm limitações impostas pelo WhatsApp. Confirme o seu caso com o suporte."),
    },
]

SITE_FAQS = [
    ("Quais formas de pagamento são aceitas?",
     "Os pagamentos são processados pelo Mercado Pago: Pix ou Checkout Mercado Pago, com os meios "
     "disponibilizados por ele.", "Pagamento"),
    ("Quando o pagamento é confirmado?",
     "A confirmação vem diretamente do Mercado Pago. No Pix costuma ocorrer em poucos instantes; "
     "acompanhe o status na página do pedido.", "Pagamento"),
    ("Como funciona a ativação do bot?",
     "Com o pagamento aprovado, sua assinatura fica aguardando ativação. A equipe configura o bot com "
     "as informações do seu negócio e atualiza o status na sua conta.", "Ativação"),
    ("Como falo com o suporte?",
     "Abra um chamado na área do cliente. As respostas ficam registradas na sua conta.", "Suporte"),
]


class Command(BaseCommand):
    help = "Cria o conteúdo inicial da loja (idempotente, não sobrescreve edições)."

    @transaction.atomic
    def handle(self, *args, **options):
        StoreSettings.load()
        categories = {}
        for order, (slug, name, description) in enumerate(CATEGORIES):
            categories[slug], _ = Category.objects.get_or_create(
                slug=slug, defaults={"name": name, "description": description, "order": order}
            )
        for order, item in enumerate(BOTS):
            bot, created = Bot.objects.get_or_create(
                slug=item["slug"],
                defaults={
                    "category": categories[item["category"]], "name": item["name"],
                    "tagline": item["tagline"], "description": item["description"],
                    "features": item["features"], "compatibility": ["WhatsApp Business"],
                    "requirements": COMMON_REQUIREMENTS, "activation_instructions": ACTIVATION,
                    "is_featured": item["featured"], "order": order,
                },
            )
            if not created:
                continue
            monthly = Decimal(item["price"])
            for index, (name, period, price, description) in enumerate(
                [
                    ("Mensal", Plan.Period.MONTHLY, monthly, "Cobrança a cada mês de acesso."),
                    ("Trimestral", Plan.Period.QUARTERLY, monthly * 3 - 20, "Três meses de acesso."),
                    ("Anual", Plan.Period.YEARLY, monthly * 10, "Doze meses de acesso."),
                ]
            ):
                Plan.objects.create(
                    bot=bot, name=name, billing_period=period, price=price, description=description,
                    features=item["features"], is_highlighted=index == 1, order=index,
                )
            question, answer = item["faq"]
            BotFAQ.objects.create(bot=bot, question=question, answer=answer)
            BotFAQ.objects.create(bot=bot, question="Como é feita a ativação?", answer=ACTIVATION, order=1)
        for order, (question, answer, category) in enumerate(SITE_FAQS):
            SiteFAQ.objects.get_or_create(
                question=question, defaults={"answer": answer, "category": category, "order": order}
            )
        self.stdout.write(self.style.SUCCESS("Conteúdo inicial pronto. Revise preços e textos no painel."))
