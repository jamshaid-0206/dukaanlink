import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import { resolveLocalizedText, type Locale } from '@dukaanlink/shared';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { PageHeader } from '../../components/ui/PageHeader';
import { Select } from '../../components/ui/Select';
import { useAuth } from '../../context/AuthContext';
import { marketplaceService } from '../../services/marketplace.service';
import { wholesalerService } from '../../services/wholesaler.service';
import { ApiClientError } from '../../services/api';

export function WholesalerOfferFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const { user } = useAuth();
  const { i18n } = useTranslation();
  const locale: Locale = i18n.language === 'ur' ? 'ur' : 'en';
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [productId, setProductId] = useState('');
  const [wholesalerSku, setWholesalerSku] = useState('');
  const [wholesalePrice, setWholesalePrice] = useState('');
  const [moq, setMoq] = useState('5');
  const [stockQty, setStockQty] = useState('50');
  const [stockReason, setStockReason] = useState('Warehouse stock adjustment');
  const [isActive, setIsActive] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const existingOfferQuery = useQuery({
    queryKey: ['wholesaler', 'offer', id],
    queryFn: () => wholesalerService.getOfferById(id!),
    enabled: isEdit,
  });

  const canonicalProductsQuery = useQuery({
    queryKey: ['products', 'canonical-all'],
    queryFn: () => marketplaceService.listProducts({ limit: 50, includeWithoutOffers: true }),
    enabled: !isEdit,
  });

  useEffect(() => {
    if (existingOfferQuery.data) {
      const o = existingOfferQuery.data;
      setWholesalerSku(o.wholesalerSku);
      setWholesalePrice(String(o.wholesalePrice));
      setMoq(String(o.moq));
      setStockQty(String(o.stockQty));
      setIsActive(o.isActive);
    }
  }, [existingOfferQuery.data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (isEdit && id) {
        await marketplaceService.updateWholesalerOffer(id, {
          wholesalePrice: Number(wholesalePrice),
          moq: Number(moq),
          isActive,
        });
        if (existingOfferQuery.data && Number(stockQty) !== existingOfferQuery.data.stockQty) {
          await wholesalerService.updateStockWithReason(
            id,
            Number(stockQty),
            stockReason.trim() || 'Manual warehouse stock adjustment'
          );
        }
      } else {
        const chosenProductId = productId || canonicalProductsQuery.data?.items[0]?.id || '';
        await marketplaceService.createWholesalerOffer({
          productId: chosenProductId,
          wholesalerSku: wholesalerSku.trim(),
          wholesalePrice: Number(wholesalePrice),
          moq: Number(moq),
          stockQty: Number(stockQty),
        });
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['wholesaler', 'offers'] });
      void queryClient.invalidateQueries({ queryKey: ['wholesaler', 'stock-history'] });
      navigate('/wholesaler/products');
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Unable to save product offer.');
    },
  });

  const isVerified = user?.businessProfile.verificationStatus === 'verified';

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    saveMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEdit ? `Edit Offer — ${wholesalerSku || ''}` : 'Add Product Offer'}
        description={
          isEdit
            ? 'Change your price, minimum order or stock.'
            : 'Pick a product, then set your price, minimum order and stock.'
        }
        actions={
          <Link to="/wholesaler/products">
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />}
            >
              Back to Products
            </Button>
          </Link>
        }
      />

      {!isEdit && !isVerified && (
        <Alert tone="warning" title="Verification required">
          Your supplier account is currently {user?.businessProfile.verificationStatus}. Pending or
          suspended suppliers cannot publish active offers.
        </Alert>
      )}

      {errorMsg && <Alert tone="error">{errorMsg}</Alert>}

      <Card padding="lg">
        <form onSubmit={handleSubmit} className="space-y-5 max-w-2xl">
          {!isEdit ? (
            <Select
              label="Canonical Grocery Product"
              required
              value={productId || canonicalProductsQuery.data?.items[0]?.id || ''}
              onChange={(e) => setProductId(e.target.value)}
              options={
                (canonicalProductsQuery.data?.items ?? []).length > 0
                  ? (canonicalProductsQuery.data?.items ?? []).map((p) => ({
                      value: p.id,
                      label: `${p.brand} ${resolveLocalizedText(p.name, locale)} — ${p.variantLabel} (${p.packSize})`,
                    }))
                  : [{ value: '', label: 'No canonical products available yet' }]
              }
            />
          ) : (
            existingOfferQuery.data?.product && (
              <div className="rounded-md border border-warm-200 bg-warm-50 p-3.5 text-sm">
                <p className="font-semibold text-charcoal">
                  {resolveLocalizedText(existingOfferQuery.data.product.name, locale)}
                </p>
                <p className="text-xs text-charcoal-500">
                  {existingOfferQuery.data.product.brand} &middot;{' '}
                  {existingOfferQuery.data.product.variantLabel} &middot;{' '}
                  {existingOfferQuery.data.product.packSize}
                </p>
              </div>
            )
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Supplier SKU"
              dir="ltr"
              required
              disabled={isEdit}
              value={wholesalerSku}
              onChange={(e) => setWholesalerSku(e.target.value)}
              placeholder="WH-BASMATI-25KG"
            />
            <Input
              label="Wholesale Price (PKR)"
              type="number"
              dir="ltr"
              min={1}
              required
              value={wholesalePrice}
              onChange={(e) => setWholesalePrice(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Minimum Order Quantity (MOQ)"
              type="number"
              dir="ltr"
              min={1}
              required
              value={moq}
              onChange={(e) => setMoq(e.target.value)}
            />
            <Input
              label={
                isEdit && existingOfferQuery.data
                  ? `Stock Quantity (min reserved: ${existingOfferQuery.data.reservedQty})`
                  : 'Initial Stock Quantity'
              }
              type="number"
              dir="ltr"
              min={existingOfferQuery.data?.reservedQty ?? 0}
              required
              value={stockQty}
              onChange={(e) => setStockQty(e.target.value)}
            />
          </div>

          {isEdit && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Stock adjustment reason (audit log)"
                value={stockReason}
                onChange={(e) => setStockReason(e.target.value)}
                placeholder="e.g., New warehouse delivery"
              />
              <Select
                label="Offer visibility"
                value={isActive ? 'active' : 'disabled'}
                onChange={(e) => setIsActive(e.target.value === 'active')}
                options={[
                  { value: 'active', label: 'Active (visible when approved)' },
                  { value: 'disabled', label: 'Disabled (hidden from retailers)' },
                ]}
              />
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <Button
              type="submit"
              variant="primary"
              disabled={!isEdit && !isVerified}
              isLoading={saveMutation.isPending}
            >
              {isEdit ? 'Save Offer Changes' : 'Submit Offer for Moderation'}
            </Button>
            <Link to="/wholesaler/products">
              <Button type="button" variant="secondary">
                Cancel
              </Button>
            </Link>
          </div>
        </form>
      </Card>
    </div>
  );
}
