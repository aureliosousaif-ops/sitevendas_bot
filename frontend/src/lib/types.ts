export type Paginated<T> = { count: number; next: string | null; previous: string | null; results: T[] };

export type UserRole = "customer" | "owner" | "developer";
export type User = { id: number; name: string; email: string; phone: string; is_staff: boolean; role: UserRole; can_access_admin: boolean; date_joined: string };

export type Category = { id: number; name: string; slug: string; description: string; bot_count: number };

/** daily: preço por dia, o cliente escolhe os dias (mín. min_days). support: apoio de valor livre (price = mínimo), sem plano. */
/** coins: price = valor de cada pacote de 10 mil moedas (mín. min_days pacotes), entregue pelo dono no WhatsApp. */
export type BillingPeriod = "one_time" | "monthly" | "quarterly" | "yearly" | "daily" | "support" | "coins";

export type Plan = {
  id: number;
  name: string;
  billing_period: BillingPeriod;
  billing_period_label: string;
  price: string;
  min_days: number;
  description: string;
  features: string[];
  is_highlighted: boolean;
};

export type IntegrationType = "whatsapp_cloud_api" | "manual" | "custom";

export type BotListItem = {
  id: number;
  name: string;
  slug: string;
  tagline: string;
  image: string | null;
  category: Category | null;
  features: string[];
  starting_price: string | null;
  plans_count: number;
  is_featured: boolean;
  integration_type: IntegrationType;
};

export type BotDetail = BotListItem & {
  description: string;
  compatibility: string[];
  requirements: string;
  activation_instructions: string;
  documentation_url: string;
  demo_url: string;
  plans: Plan[];
  faqs: { id: number; question: string; answer: string }[];
  gallery: { id: number; image: string; caption: string }[];
};

export type SiteSettings = {
  business_name: string;
  legal_name: string;
  document: string;
  support_whatsapp: string;
  support_email: string;
  instagram_url: string;
  address: string;
  about: string;
  payments_enabled: boolean;
};

export type Testimonial = { id: number; name: string; role: string; content: string; rating: number; avatar: string | null };
export type SiteFAQ = { id: number; question: string; answer: string; category: string };
export type PlansOverview = { bot: { name: string; slug: string; image: string | null }; plans: Plan[] }[];

export type PaymentStatus = "pending" | "in_process" | "approved" | "rejected" | "cancelled" | "refunded" | "charged_back";
export type Payment = {
  id: number;
  method: string;
  status: PaymentStatus;
  status_label: string;
  amount: string;
  created_at: string;
  approved_at: string | null;
  pix_qr_code: string;
  pix_qr_code_base64: string;
  pix_ticket_url: string;
  pix_expires_at: string | null;
  checkout_url: string;
  order_number?: string;
  bot_name?: string;
};

export type OrderStatus = "pending" | "awaiting_payment" | "paid" | "cancelled" | "expired" | "refunded" | "partially_refunded";
export type Order = {
  id: string;
  number: string;
  status: OrderStatus;
  status_label: string;
  bot_name: string;
  bot_slug: string;
  plan_name: string;
  billing_period: BillingPeriod;
  unit_price: string;
  discount: string;
  total: string;
  coupon_code: string;
  /** Número (só dígitos, com DDI) em que o bot será ativado; vazio quando o bot não pede. */
  activation_whatsapp: string;
  /** Plano por dia: quantos dias foram comprados. */
  days: number | null;
  coins: number | null;
  created_at: string;
  paid_at: string | null;
  payments: Payment[];
  subscription_id: number | null;
  is_renewal: boolean;
  customer?: { id: number; name: string; email: string };
};

export type SubscriptionStatus = "pending_activation" | "active" | "suspended" | "cancelled" | "expired";
export type Subscription = {
  id: number;
  bot: {
    name: string;
    slug: string;
    image: string | null;
    integration_type: IntegrationType;
    documentation_url: string;
    requirements: string;
    activation_instructions: string;
  };
  plan_name: string;
  billing_period: BillingPeriod;
  status: SubscriptionStatus;
  status_label: string;
  starts_at: string | null;
  expires_at: string | null;
  order_number: string;
  activation_notes: string;
  created_at: string;
  can_renew: boolean;
};

export type Notification = { id: number; title: string; message: string; kind: string; link: string; is_read: boolean; created_at: string };

export type Ticket = {
  id: number;
  subject: string;
  status: "open" | "answered" | "closed";
  status_label: string;
  order_number: string | null;
  created_at: string;
  updated_at: string;
  messages?: { id: number; author_name: string; is_staff: boolean; message: string; created_at: string }[];
  customer?: { id: number; name: string; email: string };
};

export type AccountOverview = {
  active_subscriptions: number;
  pending_orders: number;
  total_spent: string;
  unread_notifications: number;
  recent_orders: Order[];
};
