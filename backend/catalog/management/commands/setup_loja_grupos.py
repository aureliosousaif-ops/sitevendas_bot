"""Configura a loja para vender o Nickzinha Bot (gerenciamento de grupos) e o adicional VIP.

Idempotente: pode rodar de novo (inclusive em produção) sem duplicar nada. Não apaga bots: os demais são
apenas desativados (somem do catálogo, mas pedidos antigos continuam íntegros).

Preços: Nickzinha Bot mensal R$ 30,00; trimestral R$ 5,00 a menos (R$ 85,00) e anual R$ 20,00 a menos (R$ 340,00).
VIP: adicional separado de R$ 4,00/mês com comandos exclusivos; períodos maiores com 5% de desconto.
"""
from decimal import ROUND_HALF_UP, Decimal

from django.core.management.base import BaseCommand
from django.db import transaction

from catalog.models import Bot, Category, Plan
from core.models import SiteFAQ, StoreSettings

DISCOUNT = Decimal("0.95")  # VIP: 5% nos períodos maiores
FIXED_OFF = {3: Decimal("5.00"), 12: Decimal("20.00")}  # Nickzinha Bot: desconto em reais por período
PERIODS = [  # (período, nome, meses)
    (Plan.Period.MONTHLY, "Mensal", 1),
    (Plan.Period.QUARTERLY, "Trimestral", 3),
    (Plan.Period.YEARLY, "Anual", 12),
]
OWNER_WHATSAPP = "5563999215379"

ACTIVATION = (
    "Depois que o pagamento for aprovado, toque no botão do WhatsApp na tela de confirmação e mande o link de convite "
    "do seu grupo no privado do dono. Ele coloca a Nickzinha no grupo e ativa o bot para você. "
    "Lembre de deixar a Nickzinha como administradora do grupo para ela conseguir moderar."
)

VIP_ACTIVATION = (
    "No pagamento, informe o número de WhatsApp que vai receber o VIP. Assim que o pagamento for aprovado, "
    "o dono ativa os comandos VIP nesse número. Se quiser, confirme pelo botão do WhatsApp na tela de pagamento."
)

ACTIVATION_FAQ = "Como funciona a ativação do bot?"
ACTIVATION_FAQ_ANSWER = (
    "Depois que o pagamento for aprovado, mande o link de convite do seu grupo no privado do dono, pelo WhatsApp. "
    "Ele coloca a Nickzinha no grupo e ativa o bot para você. O botão do WhatsApp aparece na tela de pagamento confirmado."
)

OWNER_NAME = "Sousax7"

GROUP_BOT = {
    "slug": "nickzinha-bot",
    "name": "Nickzinha Bot",
    "tagline": "Bot completo para gerenciar e animar seus grupos de WhatsApp.",
    "description": (
        f"O Nickzinha Bot cuida do seu grupo de WhatsApp 24 horas: protege contra links, spam e números falsos, "
        "recebe novos membros com boas-vindas personalizadas e dá aos administradores comandos para abrir e "
        "fechar o grupo, promover, rebaixar, banir, advertir e aprovar pedidos de entrada.\n\n"
        "Além da moderação, anima a comunidade com downloads de música e vídeo (YouTube, TikTok, Instagram, "
        "Spotify e outros), figurinhas, jogos como forca, jogo da velha, quiz e damas, inteligência artificial, "
        "sistema de moedas, RPG, pets e Pokémon, rankings, casamento e namoro entre membros e salas de Free Fire.\n\n"
        f"Dono: {OWNER_NAME}. Recursos de grupo seguem as políticas e limites do WhatsApp."
    ),
    "features": [
        "Anti-link (3 níveis), anti-spam, anti-fake e anti-bot",
        "Bloqueio de áudio, foto, vídeo, figurinha, documento, contato e localização",
        "Boas-vindas com legenda e fundo personalizados",
        "Abrir/fechar grupo, promover, rebaixar, banir e advertir",
        "Aprovação automática de pedidos de entrada e lista negra",
        "Filtro por DDD e regras do grupo",
        "Downloads: YouTube, TikTok, Instagram, Spotify, Facebook, X e mais",
        "Figurinhas de foto, vídeo e texto",
        "Jogos: forca, velha, quiz, damas, campo minado e caça-palavras",
        "Inteligência artificial (Gemini, OpenAI e Perplexity)",
        "Moedas, RPG, pets, Pokémon e rankings",
        "Salas e listas de Free Fire",
    ],
    "requirements": "Um grupo de WhatsApp em que você seja administrador. O bot precisa ser administrador do grupo para moderar.",
}

VIP_BOT = {
    "slug": "comandos-vip",
    "name": "Comandos VIP",
    "tagline": "Adicional que libera os comandos VIP do Nickzinha Bot.",
    "description": (
        "Adicional para quem já assina o Nickzinha Bot. Os comandos marcados como VIP ficam bloqueados para "
        "membros comuns; com o VIP ativo, você (ou o seu grupo) passa a usá-los. A lista de comandos VIP é definida "
        f"pelo dono ({OWNER_NAME}) e pode mudar com as atualizações do bot."
    ),
    "features": ["Acesso aos comandos VIP", "Vale para você ou para o grupo todo", "Prioridade no suporte"],
    "requirements": "Assinatura ativa do Nickzinha Bot.",
}

def price(monthly: Decimal, months: int, mode: str) -> Decimal:
    total = monthly * months
    if months > 1:
        total = total - FIXED_OFF[months] if mode == "fixed" else total * DISCOUNT
    return total.quantize(Decimal("0.01"), ROUND_HALF_UP)


# Perguntas frequentes do site (também alimentam o chat de dúvidas). Só cria as que faltam: edições feitas no painel ficam.
SITE_FAQS = [
    ("Quanto custa o Nickzinha Bot?",
     "Mensal: R$ 30,00. Trimestral: R$ 85,00 (R$ 5 de desconto). Anual: R$ 340,00 (R$ 20 de desconto). "
     "Você vê o valor final antes de pagar.", "Planos"),
    ("O que o bot faz no meu grupo?",
     "Apaga links e spam e adverte quem mandou, dá boas-vindas a quem entra, abre e fecha o grupo, promove, rebaixa e bane "
     "por comando, aprova pedidos de entrada e ainda anima a galera com jogos, figurinhas, downloads e rankings.", "Bot"),
    ("O que é o VIP?",
     "É um adicional de R$ 4,00 por mês com comandos exclusivos definidos pelo dono do bot. "
     "Para contratar, você precisa ter uma assinatura ativa do Nickzinha Bot.", "Planos"),
    ("Como o VIP é ativado?",
     "No pagamento do VIP você informa o seu número de WhatsApp. Com o pagamento aprovado, "
     "o dono ativa os comandos VIP nesse número.", "Planos"),
    ("Preciso ser administrador do grupo?",
     "Sim. Você precisa ser administrador do grupo, e o bot também precisa virar administrador para conseguir moderar.", "Bot"),
    ("A assinatura renova sozinha?",
     "Não. Não existe cobrança automática: a assinatura vale até o fim do período contratado. "
     "Para continuar, faça um novo pedido pelo site antes de vencer.", "Planos"),
    ("Como cancelo?",
     "Como não há cobrança automática, basta não renovar quando o período acabar. "
     "Para qualquer outro caso, fale com o suporte pelo WhatsApp.", "Planos"),
    ("Onde vejo meus pedidos e a validade do plano?",
     "Entre na sua conta e abra o painel: em Meus bots aparece o status e a validade, e em Pedidos ficam os pagamentos.", "Conta"),
    ("É seguro pagar pelo site?",
     "Sim. O pagamento é feito pelo Mercado Pago, a loja não guarda dados do seu cartão e o pedido só é confirmado "
     "depois que o nosso servidor checa a aprovação direto com o Mercado Pago.", "Pagamento"),
    ("Esqueci minha senha. E agora?",
     "Na tela de entrar, toque em Esqueci minha senha e informe seu e-mail. "
     "Você recebe um link para criar uma senha nova, válido por 1 hora.", "Conta"),
]


class Command(BaseCommand):
    help = "Deixa o catálogo com o bot de grupos (R$ 30/mês) e o adicional VIP (R$ 4/mês)."

    @transaction.atomic
    def handle(self, *args, **options):
        category, _ = Category.objects.get_or_create(
            slug="grupos", defaults={"name": "Grupos", "description": "Gerenciamento de grupos de WhatsApp."}
        )
        category.is_active = True
        category.save()

        for order, (data, monthly, featured, mode) in enumerate(
            [(GROUP_BOT, Decimal("30.00"), True, "fixed"), (VIP_BOT, Decimal("4.00"), False, "percent")]
        ):
            bot, _ = Bot.objects.get_or_create(slug=data["slug"], defaults={"name": data["name"], "category": category})
            for field in ("name", "tagline", "description", "features", "requirements"):
                setattr(bot, field, data[field])
            bot.category = category
            is_vip = data is VIP_BOT
            bot.activation_instructions = VIP_ACTIVATION if is_vip else ACTIVATION
            bot.asks_activation_whatsapp = is_vip
            bot.compatibility = ["WhatsApp"]
            bot.is_active, bot.is_featured, bot.order = True, featured, order
            bot.save()
            self.sync_plans(bot, monthly, mode)

        hidden = Bot.objects.exclude(slug__in=[GROUP_BOT["slug"], VIP_BOT["slug"]]).filter(is_active=True)
        hidden_count = hidden.update(is_active=False)
        Category.objects.exclude(slug="grupos").update(is_active=False)

        # Pergunta antiga do conteúdo inicial, reescrita com as palavras que as pessoas usam (ajuda o chat de dúvidas).
        SiteFAQ.objects.filter(question="Quais formas de pagamento são aceitas?").update(question="Posso pagar com Pix ou cartão?")
        SiteFAQ.objects.filter(question=ACTIVATION_FAQ).update(answer=ACTIVATION_FAQ_ANSWER)
        created_faqs = 0
        for order, (question, answer, category) in enumerate(SITE_FAQS, start=10):
            _, created = SiteFAQ.objects.get_or_create(
                question=question, defaults={"answer": answer, "category": category, "order": order}
            )
            created_faqs += created

        settings = StoreSettings.load()
        settings.support_whatsapp = OWNER_WHATSAPP
        settings.save(update_fields=["support_whatsapp", "updated_at"])
        self.stdout.write(self.style.SUCCESS(f"Catálogo configurado. Bots ocultados: {hidden_count}. Perguntas novas: {created_faqs}."))

    def sync_plans(self, bot: Bot, monthly: Decimal, mode: str) -> None:
        keep = []
        for order, (period, name, months) in enumerate(PERIODS):
            plan = bot.plans.filter(billing_period=period).order_by("id").first() or Plan(bot=bot, billing_period=period)
            plan.name = name
            plan.price = price(monthly, months, mode)
            off = f"R$ {FIXED_OFF[months]:.0f} de desconto" if mode == "fixed" and months > 1 else "5% de desconto"
            plan.description = "Cobrança mensal." if months == 1 else f"{months} meses com {off}."
            plan.features = [] if months == 1 else [off]
            plan.is_active, plan.is_highlighted, plan.order = True, months == 12, order
            plan.save()
            keep.append(plan.pk)
        if bot.slug == GROUP_BOT["slug"]:
            keep += self.sync_flexible_plans(bot, start=len(PERIODS))
        bot.plans.exclude(pk__in=keep).update(is_active=False)

    def sync_flexible_plans(self, bot: Bot, start: int) -> list[int]:
        """Plano por dia (R$ 1/dia, mínimo 15 dias) e apoio de valor livre (a partir de R$ 7, sem plano)."""
        specs = [
            (Plan.Period.DAILY, "Por dia", Decimal("1.00"), "Escolha quantos dias quer, a partir de 15. R$ 1 por dia.",
             ["R$ 1 por dia", "Mínimo de 15 dias"]),
            (Plan.Period.SUPPORT, "Apoie a Nickzinha", Decimal("7.00"),
             "Contribua com o valor que quiser, a partir de R$ 7. É só apoio: não ativa nem estende plano.",
             ["Valor livre", "A partir de R$ 7"]),
        ]
        ids = []
        for offset, (period, name, price, description, features) in enumerate(specs):
            plan = bot.plans.filter(billing_period=period).order_by("id").first() or Plan(bot=bot, billing_period=period)
            plan.name, plan.price, plan.description, plan.features = name, price, description, features
            plan.min_days = 15
            plan.is_active, plan.is_highlighted, plan.order = True, False, start + offset
            plan.save()
            ids.append(plan.pk)
        return ids
