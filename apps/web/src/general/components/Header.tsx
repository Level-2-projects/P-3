import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import arMessages from '../../../messages/ar/header.json';
 
const SECTIONS = ['centers-locator', 'health-awareness'] as const;
 
export const Header: React.FC = () => {
    const { header } = arMessages;
    const [scrolled, setScrolled] = useState(false);
    const [active, setActive] = useState<string>(SECTIONS[0]);
    const progressRef = useRef<HTMLDivElement | null>(null);
 
    // ظل الهيدر + شريط تقدم القراءة
    useEffect(() => {
        let frame = 0;
        const onScroll = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                const y = window.scrollY;
                const max = document.documentElement.scrollHeight - window.innerHeight;
                setScrolled(y > 8);
                if (progressRef.current) {
                    progressRef.current.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
                }
            });
        };
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener('scroll', onScroll);
        };
    }, []);
 
    // Scroll-spy: يفعّل لينك القسم الظاهر
    useEffect(() => {
        const els = SECTIONS.map((id) => document.getElementById(id)).filter(
            (el): el is HTMLElement => el !== null,
        );
        const io = new IntersectionObserver(
            (entries) => {
                entries.forEach((e) => {
                    if (e.isIntersecting) setActive(e.target.id);
                });
            },
            { rootMargin: '-40% 0px -50% 0px' },
        );
        els.forEach((el) => io.observe(el));
        return () => io.disconnect();
    }, []);
 
    const linkClass = (id: string) =>
        `px-space-md py-space-xs rounded-lg font-label-lg text-label-lg transition-all duration-300 ${
            active === id
                ? 'bg-surface-container text-primary font-bold shadow-sm'
                : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
        }`;
 
    return (
        <div className="header">
            <header
                className={`anim-drop fixed top-0 w-full z-50 bg-surface-container-lowest/95 backdrop-blur-md transition-shadow duration-300 ${
                    scrolled ? 'shadow-[0_4px_20px_rgba(0,0,0,0.08)]' : 'shadow-[0_1px_8px_rgba(0,0,0,0.04)]'
                }`}
            >
                <div
                    className={`max-w-7xl mx-auto px-margin flex items-center justify-between gap-space-md transition-all duration-300 ${
                        scrolled ? 'h-16' : 'h-20'
                    }`}
                >
                    <div className="flex items-center gap-space-md">
                        <img
                            alt={header.ministryCrestAlt}
                            className={`w-auto object-contain transition-all duration-300 ${scrolled ? 'h-11' : 'h-14'}`}
                            src="/minstry.svg"
                        />
                        <div className="flex flex-col">
                            <span className="font-label-lg text-label-lg text-tertiary-container tracking-wider">
                                {header.ministryTitle}
                            </span>
                        </div>
                    </div>
 
                    <nav className="hidden lg:flex items-center gap-space-xs p-1 bg-surface-container-low rounded-xl">
                        <a href="#centers-locator" className={linkClass('centers-locator')}>
                            {header.navCenters}
                        </a>
                        <a href="#health-awareness" className={linkClass('health-awareness')}>
                            {header.navArticles}
                        </a>
                    </nav>
 
                    <div className="flex items-center gap-4">
                        {/* يظهر فقط في بيئة التطوير المحلية ويختفي في الإنتاج */}
                        {import.meta.env.DEV && (
                            <Link
                                to="/login"
                                className="text-xs font-bold text-secondary hover:text-primary transition-colors px-3 py-2 rounded-lg bg-surface-container-low border border-dashed border-outline-variant"
                            >
                                {header.devStaffLink}
                            </Link>
                        )}
 
                        <img
                            src="/logo.svg"
                            alt={header.systemLogoAlt}
                            className="h-10 w-auto object-contain drop-shadow"
                        />
                    </div>
                </div>
 
                {/* شريط تقدم التمرير */}
                <div
                    ref={progressRef}
                    aria-hidden="true"
                    className="scroll-progress absolute bottom-0 inset-x-0 h-[3px] bg-primary scale-x-0"
                />
            </header>
        </div>
    );
};
 