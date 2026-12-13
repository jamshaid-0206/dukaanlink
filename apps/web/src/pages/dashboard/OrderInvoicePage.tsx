import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Printer } from 'lucide-react';
import { Alert } from '../../components/ui/Alert';
import { BrandMark } from '../../components/ui/BrandMark';
import { Button } from '../../components/ui/Button';
import { formatDateTime, formatPKR, translateApiError } from '../../lib/formatters';
import { ordersService } from '../../services/orders.service';

/**
 * Digital order summary / basic invoice (proposal: "digital order summary", "basic invoice").
 * Built only from the server's order record: frozen unit prices, quantities and totals.
 */
export function OrderInvoicePage() {
  const { t, i18n } = useTranslation(['common', 'validation']);
  const locale = i18n.language === 'ur' ? 'ur' : 'en';
  const { id } = useParams<{ id: string }>();

  const detailQuery = useQuery({
    queryKey: ['orders', 'detail', id],
    queryFn: () => ordersService.getOrderDetail(id!),
    enabled: Boolean(id),
  });
  const order = detailQuery.data;
  const money = (n: number) => formatPKR(n, locale, order?.currency || 'PKR');
  const units = order?.items.reduce((sum, i) => sum + i.quantity, 0) ?? 0;

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link to=".." relative="path">
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />}
          >
            {t('common:orders.backToOrder')}
          </Button>
        </Link>
        <Button
          size="sm"
          variant="primary"
          leftIcon={<Printer className="h-3.5 w-3.5" />}
          disabled={!order}
          onClick={() => window.print()}
        >
          {t('common:orders.print')}
        </Button>
      </div>

      {detailQuery.error && (
        <Alert tone="error">{translateApiError(detailQuery.error, t)}</Alert>
      )}

      {detailQuery.isLoading && (
        <div className="h-96 animate-pulse rounded-2xl border border-line bg-white" />
      )}

      {order && (
        <article className="dl-print mx-auto max-w-3xl rounded-2xl border border-line bg-white p-6 sm:p-10">
          <header className="flex flex-wrap items-start justify-between gap-6 border-b border-line pb-6">
            <div className="space-y-2">
              <BrandMark />
              <h1 className="font-display text-2xl font-bold text-ink">
                {t('common:orders.invoiceTitle')}
              </h1>
            </div>
            <dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-1 text-sm">
              <dt className="text-ink/55">{t('common:orders.invoiceNumber')}</dt>
              <dd className="font-semibold text-ink ltr-isolate" dir="ltr">
                {order.orderNumber}
              </dd>
              <dt className="text-ink/55">{t('common:orders.issued')}</dt>
              <dd className="text-ink ltr-isolate" dir="ltr">
                {formatDateTime(order.createdAt, locale)}
              </dd>
              <dt className="text-ink/55">{t('common:orders.orderStatus')}</dt>
              <dd className="font-semibold text-ink">
                {t(`common:status.${order.orderStatus}`, { defaultValue: order.orderStatus })}
              </dd>
            </dl>
          </header>

          <section className="grid gap-6 border-b border-line py-6 sm:grid-cols-2">
            <div className="space-y-1 text-sm">
              <p className="dl-eyebrow">{t('common:orders.from')}</p>
              <p className="font-semibold text-ink">{order.wholesaler.businessName}</p>
              <p className="text-ink/65">{order.wholesaler.city}</p>
              <p className="text-ink/65 ltr-isolate" dir="ltr">
                {order.wholesaler.phone}
              </p>
            </div>
            <div className="space-y-1 text-sm">
              <p className="dl-eyebrow">{t('common:orders.billTo')}</p>
              <p className="font-semibold text-ink">{order.retailer.businessName}</p>
              <p className="text-ink/65">{order.deliveryAddress}</p>
              <p className="text-ink/65 ltr-isolate" dir="ltr">
                {order.retailer.phone}
              </p>
            </div>
          </section>

          <div className="overflow-x-auto py-6">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr className="border-b border-line text-start text-xs text-ink/55">
                  <th className="pb-2 text-start font-semibold">{t('common:orders.product')}</th>
                  <th className="pb-2 text-end font-semibold">{t('common:orders.quantity')}</th>
                  <th className="pb-2 text-end font-semibold">
                    {t('common:orders.frozenUnitPrice')}
                  </th>
                  <th className="pb-2 text-end font-semibold">{t('common:orders.lineTotal')}</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((item) => (
                  <tr key={`${item.offerId}-${item.quantity}`} className="border-b border-line/70">
                    <td className="py-3">
                      <p className="font-semibold text-ink">{item.productName}</p>
                      <p className="text-xs text-ink/55">{item.unitLabel}</p>
                    </td>
                    <td className="py-3 text-end tabular-nums">{item.quantity}</td>
                    <td className="py-3 text-end tabular-nums ltr-isolate" dir="ltr">
                      {money(item.unitPrice)}
                    </td>
                    <td className="py-3 text-end font-semibold tabular-nums ltr-isolate" dir="ltr">
                      {money(item.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <section className="flex flex-col items-end gap-1 text-sm">
            <div className="flex w-full max-w-xs justify-between text-ink/65">
              <span>
                {t('common:orders.subtotal')} ·{' '}
                {t('common:orders.itemsCount', { count: units })}
              </span>
              <span className="tabular-nums ltr-isolate" dir="ltr">
                {money(order.subtotal)}
              </span>
            </div>
            <div className="mt-1 flex w-full max-w-xs justify-between border-t border-ink pt-2 text-base font-bold text-ink">
              <span>{t('common:orders.grandTotal')}</span>
              <span className="tabular-nums ltr-isolate" dir="ltr">
                {money(order.subtotal)}
              </span>
            </div>
          </section>

          <footer className="mt-8 space-y-1 border-t border-line pt-4 text-xs text-ink/55">
            <p className="font-semibold text-ink/80">
              {order.paymentStatus === 'pay_on_delivery'
                ? t('common:orders.payOnDeliveryNote')
                : `${t('common:orders.paymentStatusLabel')}: ${t(`common:status.${order.paymentStatus}`, { defaultValue: order.paymentStatus })}`}
            </p>
            <p>{t('common:orders.generatedBy')}</p>
          </footer>
        </article>
      )}
    </div>
  );
}
