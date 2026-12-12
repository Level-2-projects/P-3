import React from 'react';
import { formatDateTime } from '../utils/formatters';
import type { PrintableDocument } from '../../lib/api';

export const PrintSheet: React.FC<{ doc: PrintableDocument; numberLabel: string }> = ({ doc, numberLabel }) => (
  <article className="bg-surface-container-lowest max-w-[210mm] mx-auto p-space-xl rounded-xl shadow-card space-y-space-lg text-on-surface print:shadow-none print:rounded-none print:p-0 print:max-w-none">
    <header className="flex flex-wrap items-start justify-between gap-space-md border-b border-outline-variant pb-space-md">
      <h1 className="font-headline-md text-headline-md">{doc.title}</h1>
      <div className="text-end font-body-sm text-body-sm text-secondary">
        <p>{numberLabel} <span className="font-mono text-on-surface">{doc.number}</span></p>
        <p>{formatDateTime(doc.issuedAt)}</p>
      </div>
    </header>
    {doc.sections.map((s, i) => (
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
    {doc.signatures && doc.signatures.length > 0 && (
      <footer className="grid grid-cols-2 gap-space-xl pt-space-xl break-inside-avoid">
        {doc.signatures.map((label) => (
          <div key={label} className="border-t border-on-surface pt-space-xs font-label-md text-label-md text-secondary">{label}</div>
        ))}
      </footer>
    )}
  </article>
);