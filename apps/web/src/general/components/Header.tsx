import React from 'react';
import { Link } from 'react-router-dom';
import arMessages from '../../../messages/ar.json';


export const Header: React.FC = () => {
    const { header } = arMessages;
    {/* Header */ }
    return (
        <div className='header'>
            <header className="fixed top-0 w-full z-50 bg-surface-container-lowest/95 backdrop-blur-md shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
                <div className="h-20 max-w-7xl mx-auto px-margin flex items-center justify-between gap-space-md">
                    <div className="flex items-center gap-space-md">
                        <img
                            alt={header.ministryCrestAlt}
                            className="h-14 w-auto object-contain"
                            src="/minstry.svg"
                        />
                        <div className="flex flex-col">
                            <span className="font-label-lg text-label-lg text-tertiary-container tracking-wider">
                                {header.ministryTitle}
                            </span>
                        </div>
                    </div>

                    <nav className="hidden lg:flex items-center gap-space-xs p-1 bg-surface-container-low rounded-xl">
                        <a
                            href="#centers-locator"
                            className="px-space-md py-space-xs rounded-lg transition-all bg-surface-container text-primary font-bold"
                        >
                            {header.navCenters}
                        </a>
                        <a
                            href="#health-awareness"
                            className="px-space-md py-space-xs rounded-lg font-label-lg text-label-lg text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-all"
                        >
                            {header.navArticles}
                        </a>
                    </nav>

                    <div className="flex items-center gap-4">
                        {/* يظهر فقط في بيئة التطوير المحلية ويختفي تماماً في الإنتاج كخط دفاع أمني link*/}
                        {import.meta.env.DEV && (
                            <Link
                                to="/login"
                                className="text-xs font-bold text-secondary hover:text-primary transition-colors px-3 py-2 rounded-lg bg-surface-container-low border border-dashed border-outline-variant"
                            >
                                {header.devStaffLink}
                            </Link>

                        )
                        }
                        {
                            import.meta.env.DEV && (<Link
                                to="/Request"
                                className="text-xs font-bold text-secondary hover:text-primary transition-colors px-3 py-2 rounded-lg bg-surface-container-low border border-dashed border-outline-variant"

                            >
                                {header.devrequestLink}
                            </Link>)
                        }
                        <img
                            src="/logo.svg"
                            alt={header.systemLogoAlt}
                            className="h-10 w-auto object-contain drop-shadow"
                        />
                    </div>
                </div>
            </header>
        </div>
    )
};