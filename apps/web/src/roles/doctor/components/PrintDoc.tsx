import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { btnPrimary, btnSecondary } from '../../../general/components/form';
import { ErrorAlert, ListSkeleton, PageContainer } from '../../../general/components/states';
import { errorText } from '../../../lib/apiErrors';
import { formatDateTime } from '../../../general/utils/formatters';
import { documentsApi, requestsApi, type PrintDoc } from '../../../lib/api';
import Messages from '../../../../messages/en/doctor.json';

const m = Messages.Doctor.print;
const c = Messages.Doctor.common;

export const PrintDocument: React.FC = () => {
  const { type, id } = useParams<{ type: string; id: string }>();
  const valid = (type === 'request' || type === 'receipt') && !!id;

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['print', type, id],
    enabled: valid,
    queryFn: ({ signal }) =>
      type === 'request'
        ? requestsApi.getRequestForm<PrintDoc>(id!, signal)
        : documentsApi.getDocument<PrintDoc>('receipt', id!, signal),
  });

  return (
    <PageContainer>
      <div className="flex items-center justify-between gap-space-md print:hidden">
        <Link to={type === 'receipt' ? '/doctor/receipts' : '/doctor/offers'} className={btnSecondary}>
          <span className="material-symbols-outlined text-[20px]">arrow_back</span>
          {m.back}
        </Link>
        <button type="button" onClick={() => window.print()} disabled={!data} className={btnPrimary}>
          <span className="material-symbols-outlined text-[20px]">print</span>
          {m.print}
        </button>
      </div>

      {!valid && <ErrorAlert message={m.invalid} />}
      {valid && isLoading && <ListSkeleton rows={4} />}
      {valid && isError && <ErrorAlert message={errorText(c.errors, error)} retryLabel={c.retry} onRetry={() => void refetch()} />}

      {data && (
        <article className="bg-surface-container-lowest max-w-[210mm] mx-auto p-space-xl rounded-xl shadow-sm space-y-space-lg text-on-surface print:shadow-none print:rounded-none print:p-0 print:max-w-none">
          <header className="flex flex-wrap items-start justify-between gap-space-md border-b border-outline-variant pb-space-md">
            <h1 className="font-headline-md text-headline-md">{data.title}</h1>
            <div className="text-end font-body-sm text-body-sm text-secondary">
              <p>{m.number} <span className="font-mono text-on-surface">{data.number}</span></p>
              <p>{formatDateTime(data.issuedAt)}</p>
            </div>
          </header>

          {data.sections.map((s, i) => (
            <section key={i} className="space-y-space-sm break-inside-avoid">
              {s.heading && <h2 className="font-title-md text-title-md">{s.heading}</h2>}
              <dl className="grid grid-cols-[10rem_1fr] gap-x-space-md gap-y-space-xs font-body-md text-body-md">
                {s.rows.map((r) => (
                  <React.Fragment key={r.label}>
                    <dt className="text-secondary">{r.label}</dt>
                    <dd>{r.value || '—'}</dd>
                  </React.Fragment>
                ))}
              </dl>
            </section>
          ))}

          {data.signatures && data.signatures.length > 0 && (
            <footer className="grid grid-cols-2 gap-space-xl pt-space-xl break-inside-avoid">
              {data.signatures.map((label) => (
                <div key={label} className="border-t border-on-surface pt-space-xs font-label-md text-label-md text-secondary">
                  {label}
                </div>
              ))}
            </footer>
          )}
        </article>
      )}
    </PageContainer>
  );
};