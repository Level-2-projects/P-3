import { Link } from 'react-router-dom';
import React from 'react';

import enMessages from '../../../messages/en.json';

export const Notfound: React.FC = () => {
    const {
        Pages: { Notfound: notFound },
        generalHeader,
    } = enMessages;

    return (
        <div
            dir="ltr"
            lang="en"
            className="bg-background font-body-md text-on-surface antialiased justify-start items-start flex flex-col min-h-screen w-full overflow-x-hidden"
        >
            {/* Header */}
            <header className="fixed top-0 w-full z-50 bg-surface-container-lowest/95 backdrop-blur-md shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
                <div className="h-20 max-w-7xl mx-auto px-margin flex items-center justify-between gap-space-md">
                    <div className="flex items-center gap-4">
                        <img
                            src="/logo.svg"
                            alt={generalHeader.systemLogoAlt}
                            className="h-10 w-auto object-contain drop-shadow"
                        />
                        {
                            import.meta.env.DEV && (<Link
                                to="/"
                                className="headline-xl font-bold text-label-lg text-tertiary-container tracking-wider "

                                title={enMessages.brandName}
                            >
                                {enMessages.brandName}
                            </Link>)
                        }
                    </div>
                    <div className="flex items-center gap-space-md">
                        <img
                            alt={generalHeader.ministryCrestAlt}
                            className="h-14 w-auto object-contain"
                            src="/minstry.svg"
                        />
                        <div className="flex flex-col">
                            <span className="font-label-lg text-label-lg text-tertiary-container tracking-wider">
                                {generalHeader.ministryTitle}
                            </span>
                        </div>
                    </div>


                </div>
            </header>

            <main className="w-full pt-20 bg-background min-h-screen flex items-center justify-center px-margin-mobile md:px-margin">
                <div className="max-w-xl w-full bg-surface-container-lowest border border-outline-variant rounded-xl p-space-lg md:p-space-xl flex flex-col items-start gap-space-md">
                    <span className="inline-block bg-error-container text-on-error-container font-label-lg text-label-lg px-3 py-1 rounded">
                        {notFound.error}
                    </span>

                    <h1 className="font-headline-lg text-headline-lg text-on-surface">
                        {notFound.type}
                    </h1>

                    <a
                        href="/"
                        className="mt-space-sm inline-flex items-center justify-center bg-primary hover:bg-primary-container text-on-primary font-label-lg text-label-lg px-5 py-2.5 rounded-lg transition-colors"
                    >
                        {notFound.backHome}
                    </a>
                </div>
            </main>
        </div>
    );
};