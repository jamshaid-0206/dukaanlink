import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, TriangleAlert } from 'lucide-react';

type AlertTone = 'error' | 'success' | 'warning' | 'info';

interface AlertProps {
  tone: AlertTone;
  title?: string;
  children: ReactNode;
  className?: string;
}

const toneConfig: Record<AlertTone, { container: string; bar: string; icon: typeof Info }> = {
  error: { container: 'bg-danger-bg text-danger', bar: 'bg-danger', icon: AlertCircle },
  success: { container: 'bg-success-bg text-success', bar: 'bg-success', icon: CheckCircle2 },
  warning: { container: 'bg-warning-bg text-warning', bar: 'bg-warning', icon: TriangleAlert },
  info: { container: 'bg-canvas text-ink', bar: 'bg-ink', icon: Info },
};

/** Quiet inline notice: tinted ground with a 2px leading rule, no rounded "pill". */
export function Alert({ tone, title, children, className = '' }: AlertProps) {
  const { container, bar, icon: Icon } = toneConfig[tone];

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`relative flex items-start gap-3 overflow-hidden rounded py-3 pe-4 ps-5 text-sm ${container} ${className}`}
    >
      <span className={`absolute inset-y-0 start-0 w-[2px] ${bar}`} aria-hidden="true" />
      <Icon className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-0.5">
        {title && <p className="font-semibold">{title}</p>}
        <div className="leading-relaxed">{children}</div>
      </div>
    </div>
  );
}
