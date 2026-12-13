import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { Input } from '../../components/ui/Input';
import { PageHeader } from '../../components/ui/PageHeader';
import { translateApiError } from '../../lib/formatters';
import { queryKeys } from '../../lib/queryKeys';
import { marketplaceService, type CategoryItem } from '../../services/marketplace.service';

export function AdminCategoriesPage() {
  const { t } = useTranslation(['admin', 'common', 'validation']);
  const queryClient = useQueryClient();
  const [nameEn, setNameEn] = useState('');
  const [nameUr, setNameUr] = useState('');
  const [slug, setSlug] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const categoriesQuery = useQuery({
    queryKey: queryKeys.categories,
    queryFn: marketplaceService.getCategories,
  });

  const createMutation = useMutation({
    mutationFn: marketplaceService.createCategory,
    onSuccess: () => {
      setFeedback({ type: 'success', text: t('admin:categories.createdSuccess') });
      setNameEn('');
      setNameUr('');
      setSlug('');
      void queryClient.invalidateQueries({ queryKey: queryKeys.categories });
    },
    onError: (err) => {
      setFeedback({ type: 'error', text: translateApiError(err, t) });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    createMutation.mutate({
      name: { en: nameEn.trim(), ur: nameUr.trim() || nameEn.trim() },
      slug: slug.trim().toLowerCase(),
      description: { en: '', ur: '' },
      sortOrder: 0,
    });
  };

  const columns: TableColumn<CategoryItem>[] = [
    {
      key: 'en',
      header: t('admin:categories.nameEn'),
      render: (r) => <span className="font-semibold">{r.name.en}</span>,
    },
    {
      key: 'ur',
      header: t('admin:categories.nameUr'),
      render: (r) => <span dir="rtl">{r.name.ur}</span>,
    },
    {
      key: 'slug',
      header: t('admin:categories.slug'),
      render: (r) => (
        <span className="font-mono text-xs ltr-isolate" dir="ltr">
          {r.slug}
        </span>
      ),
    },
    {
      key: 'active',
      header: t('admin:table.status'),
      render: (r) => (
        <Badge tone={r.isActive ? 'success' : 'neutral'}>
          {r.isActive ? t('common:status.active') : t('common:status.disabled')}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin:categories.title')}
        description={t('admin:categories.subtitle')}
      />

      {feedback && <Alert tone={feedback.type}>{feedback.text}</Alert>}

      <Card padding="lg">
        <h2 className="font-display text-base font-bold text-charcoal">
          {t('admin:categories.addHeading')}
        </h2>
        <form onSubmit={handleSubmit} className="mt-4 grid gap-4 sm:grid-cols-4">
          <Input
            label={t('admin:categories.nameEn')}
            required
            value={nameEn}
            onChange={(e) => {
              setNameEn(e.target.value);
              if (!slug) {
                setSlug(
                  e.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-|-$/g, '')
                );
              }
            }}
            placeholder="Grains & Basmati Rice"
          />
          <Input
            label={t('admin:categories.nameUr')}
            dir="rtl"
            required
            value={nameUr}
            onChange={(e) => setNameUr(e.target.value)}
            placeholder="چاول اور اجناس"
          />
          <Input
            label={t('admin:categories.slug')}
            dir="ltr"
            required
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="grains-rice"
          />
          <div className="flex items-end">
            <Button
              type="submit"
              variant="primary"
              leftIcon={<Plus className="h-4 w-4" />}
              isLoading={createMutation.isPending}
            >
              {t('admin:categories.create')}
            </Button>
          </div>
        </form>
      </Card>

      <DataTable
        columns={columns}
        rows={categoriesQuery.data ?? []}
        rowKey={(r) => r.id}
        isLoading={categoriesQuery.isLoading}
        emptyTitle={t('admin:categories.emptyTitle')}
        emptyDescription={t('admin:categories.emptyDesc')}
      />
    </div>
  );
}
