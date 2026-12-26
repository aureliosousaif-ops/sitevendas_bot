import type { Metadata } from "next";
import { OrderPayment } from "@/components/store/order-payment";

export const metadata: Metadata = { title: "Pagamento do pedido", robots: { index: false } };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-28 sm:px-6 sm:pt-32">
      <h1 className="text-3xl font-bold text-white sm:text-4xl">Pagamento</h1>
      <OrderPayment orderId={id} />
    </div>
  );
}
