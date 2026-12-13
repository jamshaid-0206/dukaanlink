import type { ReactNode } from 'react';

export interface TableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  render: (row: T) => ReactNode;
  /** Hide this column from the stacked mobile layout. */
  hideOnMobile?: boolean;
}

interface DataTableProps<T> {
  columns: TableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  isLoading?: boolean;
  emptyTitle: string;
  emptyDescription: string;
  emptyAction?: ReactNode;
}

function EmptyBlock({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="px-6 py-14 text-center">
      <div className="mx-auto mb-4 h-px w-10 bg-brass" aria-hidden="true" />
      <p className="font-display text-base font-normal text-ink">{title}</p>
      <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-ink-400">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

/**
 * Editorial data table.
 * - md+: ruled table with quiet header row.
 * - < md: each row becomes a stacked record (label / value pairs) — no sideways scrolling.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  isLoading = false,
  emptyTitle,
  emptyDescription,
  emptyAction,
}: DataTableProps<T>) {
  const [titleCol, ...restCols] = columns;
  const mobileCols = restCols.filter((c) => !c.hideOnMobile);

  return (
    <div className="overflow-hidden rounded-md border border-line bg-white">
      {/* Desktop / tablet */}
      <div className="hidden overflow-x-auto md:block">
        <table className="min-w-full text-start text-sm">
          <thead>
            <tr className="border-b border-line bg-canvas">
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={`whitespace-nowrap px-5 py-3 text-[12px] font-medium text-ink-400 ${
                    col.align === 'right' ? 'text-end' : 'text-start'
                  }`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, idx) => (
                <tr key={idx}>
                  {columns.map((col) => (
                    <td key={col.key} className="px-5 py-4">
                      <div className="dl-skeleton h-3.5 w-24 rounded-sm" />
                    </td>
                  ))}
                </tr>
              ))
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length}>
                  <EmptyBlock title={emptyTitle} description={emptyDescription} action={emptyAction} />
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={rowKey(row)} className="transition-colors duration-250 hover:bg-canvas/70">
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`whitespace-nowrap px-5 py-4 text-ink ${
                        col.align === 'right' ? 'text-end tabular-nums' : 'text-start'
                      }`}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile stacked records */}
      <div className="md:hidden">
        {isLoading ? (
          <div className="divide-y divide-line">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="space-y-2.5 p-4">
                <div className="dl-skeleton h-4 w-40 rounded-sm" />
                <div className="dl-skeleton h-3 w-28 rounded-sm" />
              </div>
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyBlock title={emptyTitle} description={emptyDescription} action={emptyAction} />
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((row) => (
              <li key={rowKey(row)} className="p-4">
                {titleCol && <div className="min-w-0 text-sm text-ink">{titleCol.render(row)}</div>}
                {mobileCols.length > 0 && (
                  <dl className="mt-3 grid grid-cols-1 gap-y-2 text-[13px]">
                    {mobileCols.map((col) => (
                      <div key={col.key} className="flex min-w-0 items-center justify-between gap-4">
                        {col.header ? (
                          <dt className="shrink-0 text-ink-400">{col.header}</dt>
                        ) : (
                          <dt className="sr-only">{col.key}</dt>
                        )}
                        <dd className="flex min-w-0 flex-wrap items-center justify-end gap-2 text-end text-ink">
                          {col.render(row)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
