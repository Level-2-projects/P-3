import React from 'react';
import arMessages from '../../../messages/ar/footer.json';

export const Footer: React.FC = () => {
    const { footer } = arMessages;
    return (
        <footer className="w-full bg-surface-container-lowest shadow-[0_-1px_8px_rgba(0,0,0,0.02)] mt-space-xl">
            <div className="h-1 w-full bg-tertiary-fixed-dim/40" />
            <div className="max-w-7xl mx-auto px-margin py-space-lg flex flex-col md:flex-row items-center justify-between gap-space-sm font-body-md text-body-md text-secondary">
                <div className="flex flex-col gap-space-xs">
                    <p className="font-bold">{footer["Copyright label"]}</p>
                    <p>{footer.copyright}</p>
                </div>

                <div className="flex flex-col gap-space-xs">
                    <p className="font-bold">{footer["Phones label"]}</p>
                    <p>{footer.Phones[0].label}: {footer.Phones[0].number}</p>
                    <p>{footer.Phones[1].label}: {footer.Phones[1].number}</p>
                </div>
                <div className="flex flex-col gap-space-xs">
                    <p className="font-bold">{footer["Links label"]}</p>
                    <p>{<a href={footer.links[0].url} target="_blank" rel="noopener noreferrer">{footer.links[0].label}</a>}</p>
                    <p>{<a href={footer.links[1].url} target="_blank" rel="noopener noreferrer">{footer.links[1].label}</a>}</p>
                </div>
            </div>
        </footer>
    )
};