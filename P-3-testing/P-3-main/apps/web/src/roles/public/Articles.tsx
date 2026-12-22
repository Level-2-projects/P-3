import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { getPublishedArticles } from '../../lib/api';
import { Header } from '../../general/components/Header';
import { Footer } from '../../general/components/Footer';

export const Articles: React.FC = () => {
  const q = useQuery({
    queryKey: ['published-articles'],
    queryFn: ({ signal }) => getPublishedArticles(signal),
  });

  return (
    <>
      <Header />
      <main className="max-w-7xl mx-auto px-margin py-space-xl">
        {q.isLoading && <p>جاري التحميل...</p>}
        {q.isError && <p role="alert">حصل خطأ في تحميل المقالات</p>}
        <div className="grid gap-space-md md:grid-cols-2 lg:grid-cols-3">
          {(q.data ?? []).map((a) => (
            <article
              key={a.id}
              className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm"
            >
              <h2 className="font-title-md text-title-md">{a.title}</h2>
            </article>
          ))}
        </div>
      </main>
      <Footer />
    </>
  );
};
