import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { btnPrimary, btnSecondary } from '../../general/components/form';
import { ErrorAlert, ListSkeleton, PageContainer } from '../../general/components/states';
import { PrintSheet } from '../../general/components/PrintSheet';
import { errorMessage } from '../../lib/apiErrors';
import { documentsApi, type PrintableDocument } from '../../lib/api';
import enMessages from '../../../messages/en.json';

const m = enMessages.Pages.Bank.print;

export const BankPrint: React.FC = () => {
  const { type, id } = useParams<{ type: string; id: string }>();
  const valid = (type === 'receipt' || type === 'label') && !!id;
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['print', 'bank', type, id],
    enabled: valid,
    queryFn: ({ signal }) => documentsApi.getDocument<PrintableDocument>(type!, id!, signal),
  });

  return (
    <PageContainer>
      <div className="flex items-center justify-between gap-space-md print:hidden">
        <Link to={type === 'receipt' ? '/blood-bank/fulfilment' : '/blood-bank/inventory'} className={btnSecondary}>
          <span className="material-symbols-outlined text-[20px]">arrow_back</span>{m.back}
        </Link>
        <button type="button" onClick={() => window.print()} disabled={!data} className={btnPrimary}>
          <span className="material-symbols-outlined text-[20px]">print</span>{m.print}
        </button>
      </div>
      {!valid && <ErrorAlert message={m.invalid} />}
      {valid && isLoading && <ListSkeleton rows={4} />}
      {valid && isError && <ErrorAlert message={errorMessage(error)} retryLabel={enMessages.Pages.Bank.common.retry} onRetry={() => void refetch()} />}
      {data && <PrintSheet doc={data} numberLabel={m.number} />}
    </PageContainer>
  );
};