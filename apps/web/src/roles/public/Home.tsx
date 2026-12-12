import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getCenters, getPublishedArticles } from '../../lib/api';
import { hero } from '../../../messages/ar/hero.json';
import { awareness } from '../../../messages/ar/awareness.json';
import { locator } from '../../../messages/ar/locator.json';
import { Header } from '../../general/components/Header';
import { Footer } from '../../general/components/Footer';
import { Reveal } from '../../general/components/Reveal';

/** helper: تأخير الـ animation عند الـ mount */
const delay = (ms: number) => ({ '--d': `${ms}ms` }) as React.CSSProperties;

/** موضع الـ marker في الخريطة التجريبية (محاكاة لحد ما نركّب خريطة حقيقية) */
const markerPosition = (lat: number, lng: number) => ({
  left: `${20 + (Math.abs(lng * 1e4) % 60)}%`,
  top: `${25 + (Math.abs(lat * 1e4) % 50)}%`,
});

export const Home: React.FC = () => {


  const [selectedGov, setSelectedGov] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState<string>('');
  const [selectedCenter, setSelectedCenter] = useState({
    name: locator.defaultSelectedName,
    desc: locator.defaultSelectedDesc,
  });
  const [markerPos, setMarkerPos] = useState({ left: '50%', top: '48%' });

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setDebouncedSearchQuery(searchQuery.trim());
    }, 300);

    return () => window.clearTimeout(timeoutId);
  }, [searchQuery]);

  const centersQuery = useQuery({
    queryKey: ['public-centers', selectedGov, debouncedSearchQuery],
    queryFn: ({ signal }) =>
      getCenters(
        { governorate: selectedGov, search: debouncedSearchQuery },
        signal,
      ),
  });
  const articlesQuery = useQuery({
    queryKey: ['published-articles'],
    queryFn: ({ signal }) => getPublishedArticles(signal),
  });

  const centers = centersQuery.data ?? [];
  const articles = articlesQuery.data ?? [];

  const handleFocusOnMap = (name: string, lat: number, lng: number) => {
    setSelectedCenter({
      name,
      desc: `${locator.coordinatesPrefix} ${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E - ${locator.connectedStatus}`,
    });
    setMarkerPos(markerPosition(lat, lng));
  };
  const GOVERNORATES = Object.entries(locator.governorates).filter(
    ([key]) => key !== 'all',
  );
  return (
    <div
      dir="rtl"
      lang="ar"
      className="bg-background font-body-md text-on-surface antialiased justify-start items-start flex flex-col min-h-screen w-full overflow-x-hidden"
    >
      <Header />
      <main className="w-full pt-20 bg-background min-h-screen">
        <div className="flex flex-col w-full">
          {/* 1. Hero */}
          <section className="w-full relative overflow-hidden py-space-xl">
            {/* خلفية متحركة (زخرفة فقط) */}
            <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
              <div className="absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full bg-primary/10 blur-3xl float-slow" />
              <div className="absolute top-1/3 -right-32 w-[360px] h-[360px] rounded-full bg-tertiary-fixed/40 blur-3xl float-slower" />
              <svg
                className="absolute bottom-6 inset-x-0 w-full h-24 text-primary/25"
                viewBox="0 0 1200 120"
                preserveAspectRatio="none"
                fill="none"
              >
                <path
                  className="ecg"
                  pathLength={1}
                  d="M0 60 H380 L410 60 L430 20 L460 100 L480 40 L495 60 H760 L785 60 L805 10 L835 110 L855 45 L870 60 H1200"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <div className="relative max-w-7xl mx-auto px-margin flex flex-col gap-space-xl">
              <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-space-lg">
                <div className="flex flex-col gap-space-sm max-w-3xl">
                  <div
                    style={delay(0)}
                    className="anim-rise inline-flex items-center gap-space-xs px-space-md py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed-variant w-fit shadow-sm"
                  >
                    <span className="material-symbols-outlined text-[16px]">verified</span>
                    <span className="font-label-lg text-label-lg">{hero.badge}</span>
                  </div>
                  <h1
                    style={delay(120)}
                    className="anim-rise font-headline-xl text-headline-xl text-on-surface tracking-tight"
                  >
                    {hero.title}
                  </h1>
                  <p
                    style={delay(240)}
                    className="anim-rise font-body-lg text-body-lg text-secondary"
                  >
                    {hero.subtitle}
                  </p>
                  <div
                    style={delay(360)}
                    className="anim-rise flex flex-wrap items-center gap-space-md pt-space-xs"
                  >
                    <a
                      className="btn-shine group inline-flex items-center gap-space-xs bg-primary-container text-on-primary px-space-xl py-space-sm rounded-lg font-label-lg text-label-lg shadow-md hover:bg-primary hover:shadow-lg hover:-translate-y-0.5 transition-all active:scale-95"
                      href="#centers-locator"
                    >
                      <span className="material-symbols-outlined text-[20px] transition-transform duration-300 group-hover:scale-125">
                        location_on
                      </span>
                      <span>{hero.ctaButton}</span>
                    </a>
                  </div>
                </div>
              </div>

              {/* Reassurance cards (اتنقلت تحت الـ Hero مباشرة) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-space-md">
                {hero.cards.map((card, idx) => (
                  <Reveal key={idx} delay={idx * 90} className="h-full">
                    <div className="group h-full bg-surface-container-lowest p-space-lg rounded-xl shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 flex flex-col gap-space-xs relative overflow-hidden">
                      <span className="absolute top-0 inset-x-0 h-1 bg-primary origin-right scale-x-0 group-hover:scale-x-100 transition-transform duration-500" />
                      <div className="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center text-primary group-hover:bg-primary-container group-hover:text-on-primary group-hover:scale-110 group-hover:-rotate-6 transition-all duration-300">
                        <span className="material-symbols-outlined text-[24px]">{card.icon}</span>
                      </div>
                      <h3 className="font-title-md text-title-md text-on-surface pt-space-xs font-bold">
                        {card.title}
                      </h3>
                      <p className="font-body-md text-body-md text-secondary">
                        {card.description}
                      </p>
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>

          {/* 2. Regional Centers Locator & Map */}
          <section className="w-full py-space-xl" id="centers-locator">
            <div className="max-w-7xl mx-auto px-margin flex flex-col gap-space-lg">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-space-md">
                <Reveal>
                  <div className="flex flex-col gap-space-xs">
                    <span className="inline-flex items-center gap-1 font-label-sm text-label-sm text-tertiary-container bg-tertiary-fixed/30 px-space-sm py-0.5 rounded-lg w-fit">
                      <span className="material-symbols-outlined text-[16px]">domain_verification</span>
                      <span>{locator.badge}</span>
                    </span>
                    <h2 className="font-headline-lg text-headline-lg text-on-surface">
                      {locator.title}
                    </h2>
                    <p className="font-body-md text-body-md text-secondary">
                      {locator.subtitle}
                    </p>
                  </div>
                </Reveal>

                {/* Governorate Filter Dropdown */}
                <Reveal delay={150} variant="left" className="self-start md:self-auto">
                  <div className="relative min-w-[260px]">
                    <select
                      value={selectedGov}
                      onChange={(e) => setSelectedGov(e.target.value)}
                      className="w-full bg-surface-container-lowest text-on-surface font-label-lg text-label-lg py-2.5 px-space-md pr-10 rounded-xl shadow-sm border border-outline-variant/40 appearance-none cursor-pointer transition-all hover:border-primary/50 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                      <option value="all">{locator.governorates.all}</option>
                      <option value="alexandria">{locator.governorates.alexandria}</option>
                      <option value="cairo">{locator.governorates.cairo}</option>
                      <option value="giza">{locator.governorates.giza}</option>
                      <option value="aswan">{locator.governorates.aswan}</option>
                      <option value="qena">{locator.governorates.qena}</option>
                      <option value="luxor">{locator.governorates.luxor}</option>
                      <option value="sohag">{locator.governorates.sohag}</option>
                      <option value="beheira">{locator.governorates.beheira}</option>
                      <option value="north_sinai">{locator.governorates.north_sinai}</option>
                      <option value="south_sinai">{locator.governorates.south_sinai}</option>
                      <option value="suez">{locator.governorates.suez}</option>
                      <option value="ismailia">{locator.governorates.ismailia}</option>
                      <option value="port_said">{locator.governorates.port_said}</option>
                      <option value="damietta">{locator.governorates.damietta}</option>
                      <option value="new_valley">{locator.governorates.new_valley}</option>
                      <option value="kafr_el_sheikh">{locator.governorates.kafr_el_sheikh}</option>
                      <option value="sharqia">{locator.governorates.sharqia}</option>
                      <option value="gharbia">{locator.governorates.gharbia}</option>
                      <option value="matrouh">{locator.governorates.matrouh}</option>
                      <option value="asyut">{locator.governorates.asyut}</option>
                      <option value="minya">{locator.governorates.minya}</option>
                      <option value="beni_suef">{locator.governorates.beni_suef}</option>
                      <option value="faiyum">{locator.governorates.faiyum}</option>
                      <option value="monufia">{locator.governorates.monufia}</option>
                      <option value="qalyubia">{locator.governorates.qalyubia}</option>
                      <option value="red_sea">{locator.governorates.red_sea}</option>
                    </select>
                    <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-primary">
                      <span className="material-symbols-outlined text-[20px]">location_city</span>
                    </div>
                    <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-secondary">
                      <span className="material-symbols-outlined text-[20px]">expand_more</span>
                    </div>
                  </div>
                </Reveal>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-start">
                {/* Centers List (5 cols) */}
                <div className="lg:col-span-5 flex flex-col gap-space-md max-h-[720px] overflow-y-auto pr-1">
                  {centersQuery.isLoading && (
                    <div role="status" className="flex flex-col gap-space-md">
                      <span className="sr-only">{locator.loading}</span>
                      {[0, 1, 2].map((i) => (
                        <div
                          key={i}
                          className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col gap-3"
                        >
                          <div className="skeleton h-5 w-24 !rounded-full" />
                          <div className="skeleton h-6 w-3/4" />
                          <div className="skeleton h-4 w-full" />
                          <div className="skeleton h-9 w-32" />
                        </div>
                      ))}
                    </div>
                  )}
                  {centersQuery.isError && (
                    <p role="alert" className="anim-pop rounded-xl bg-red-50 p-space-md text-red-800">
                      {locator.error}
                    </p>
                  )}
                  {!centersQuery.isLoading && !centersQuery.isError && centers.length === 0 && (
                    <p className="anim-pop rounded-xl bg-surface-container-lowest p-space-md text-secondary">
                      {locator.empty}
                    </p>
                  )}
                  {centers.map((center, idx) => (
                    <div
                      key={center.id}
                      style={delay(Math.min(idx, 6) * 70)}
                      className="anim-rise group bg-surface-container-lowest p-space-md rounded-xl shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex flex-col gap-space-xs border-r-4 border-transparent hover:border-primary"
                    >
                      <div className="flex items-start justify-between gap-space-xs">
                        <span className="inline-flex items-center gap-1 font-label-sm text-label-sm text-emerald-800 bg-emerald-100 px-space-sm py-0.5 rounded-full font-semibold">
                          <span className="material-symbols-outlined text-[14px]">check_circle</span>
                          <span>{center.badge}</span>
                        </span>
                      </div>
                      <h3 className="font-title-md text-title-md text-on-surface font-bold">
                        {center.name}
                      </h3>
                      <p className="font-body-md text-body-md text-secondary flex items-start gap-1">
                        <span className="material-symbols-outlined text-[18px] text-outline shrink-0 mt-0.5">
                          location_on
                        </span>
                        <span>{center.address}</span>
                      </p>
                      <div className="flex items-center gap-space-md font-body-sm text-body-sm text-on-surface-variant pt-1">
                        <span
                          className={`inline-flex items-center gap-1 ${center.isEmergency ? 'text-primary font-bold' : ''}`}
                        >
                          <span className="material-symbols-outlined text-[16px]">schedule</span>{' '}
                          {center.schedule}
                        </span>
                        {center.extraInfo && (
                          <span className="inline-flex items-center gap-1">
                            <span className="material-symbols-outlined text-[16px]">
                              {center.extraIcon}
                            </span>
                            {center.extraInfo}
                          </span>
                        )}
                      </div>
                      <div className="pt-space-xs flex items-center gap-space-sm mt-1">
                        <button
                          type="button"
                          onClick={() => handleFocusOnMap(center.name, center.lat, center.lng)}
                          className="bg-surface-container text-on-surface py-2 px-space-md rounded-lg font-label-lg text-label-lg hover:bg-primary hover:text-on-primary active:scale-95 transition-all flex items-center justify-center gap-1"
                        >
                          <span className="material-symbols-outlined text-[18px]">directions</span>
                          <span>{locator.directionsBtn}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Map Simulation Screen (7 cols) */}
                <Reveal variant="right" delay={100} className="lg:col-span-7">
                  <div className="bg-surface-container-lowest rounded-xl shadow-sm p-3 flex flex-col gap-3 min-h-[520px] lg:h-[720px] relative overflow-hidden">
                    <div className="flex items-center justify-between gap-space-sm z-10 bg-surface-container-lowest/90 backdrop-blur-md p-space-sm rounded-lg shadow-sm transition-shadow focus-within:shadow-md focus-within:ring-2 focus-within:ring-primary/40">
                      <div className="flex items-center gap-2 flex-1">
                        <span className="material-symbols-outlined text-secondary text-[20px]">
                          search
                        </span>
                        <input
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full bg-transparent font-body-sm text-body-sm text-on-surface focus:outline-none placeholder:text-outline"
                          placeholder={locator.searchPlaceholder}
                          type="text"
                        />
                      </div>
                    </div>

                    <div className="relative flex-1 w-full rounded-lg overflow-hidden bg-slate-100 flex items-center justify-center">
                      <svg
                        className="absolute inset-0 w-full h-full object-cover opacity-80"
                        preserveAspectRatio="none"
                        viewBox="0 0 800 600"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <rect fill="#e2edfd" height="600" width="800" />
                        <path
                          d="M 0,180 Q 250,140 500,210 T 800,190 L 800,600 L 0,600 Z"
                          fill="#f8fafc"
                        />
                        <path
                          className="draw"
                          pathLength={1}
                          style={delay(200)}
                          d="M 120,600 L 120,240 Q 180,220 340,230 L 780,260"
                          fill="none"
                          stroke="#cbd5e1"
                          strokeWidth="12"
                        />
                        <path
                          className="draw"
                          pathLength={1}
                          style={delay(600)}
                          d="M 340,230 L 340,600"
                          fill="none"
                          stroke="#cbd5e1"
                          strokeWidth="10"
                        />
                        <path
                          className="draw"
                          pathLength={1}
                          style={delay(1000)}
                          d="M 40,210 Q 200,240 420,330 T 780,520"
                          fill="none"
                          stroke="#fcd34d"
                          strokeWidth="5"
                        />
                      </svg>

                      {/* Marker متحرك: بينزلق للمركز المختار */}
                      <div
                        aria-hidden="true"
                        style={markerPos}
                        className="map-marker absolute -translate-x-1/2 -translate-y-full z-[5]"
                      >
                        <div className="relative flex flex-col items-center">
                          <span className="absolute -bottom-1 w-8 h-8 rounded-full bg-primary/30 pulse-ring" />
                          <span className="material-symbols-outlined marker-bounce text-primary text-[40px] drop-shadow-lg [font-variation-settings:'FILL'_1]">
                            location_on
                          </span>
                        </div>
                      </div>

                      {/* Active Info Card Overlay: بيعمل re-animate مع كل اختيار */}
                      <div
                        key={selectedCenter.name}
                        className="anim-pop absolute top-4 left-4 max-w-xs bg-surface-container-lowest/95 backdrop-blur-md p-space-sm rounded-xl shadow-lg border border-surface-container z-10 flex flex-col gap-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-label-sm text-label-sm text-primary font-bold">
                            {locator.selectedCenterLabel}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-semibold">
                            <span className="relative flex h-1.5 w-1.5">
                              <span className="pulse-ring absolute inset-0 rounded-full bg-emerald-500" />
                              <span className="relative h-1.5 w-1.5 rounded-full bg-emerald-600" />
                            </span>
                            {locator.openNowBadge}
                          </span>
                        </div>
                        <h4 className="font-title-md text-title-md text-on-surface font-bold text-sm">
                          {selectedCenter.name}
                        </h4>
                        <p className="font-body-sm text-body-sm text-secondary text-xs">
                          {selectedCenter.desc}
                        </p>
                      </div>
                    </div>
                  </div>
                </Reveal>
              </div>
            </div>
          </section>

          {/* 3. Approved Medical Articles Section */}
          <section className="w-full bg-surface-container-low py-space-xl" id="health-awareness">
            <div className="max-w-7xl mx-auto px-margin flex flex-col gap-space-lg">
              <Reveal>
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-space-md">
                  <div className="flex flex-col gap-space-xs">
                    <span className="inline-flex items-center gap-1 font-label-sm text-label-sm text-tertiary-container bg-tertiary-fixed/30 px-space-sm py-0.5 rounded-lg w-fit">
                      <span className="material-symbols-outlined text-[16px]">verified_user</span>
                      <span>{awareness.badge}</span>
                    </span>
                    <h2 className="font-headline-lg text-headline-lg text-on-surface">
                      {awareness.title}
                    </h2>
                  </div>
                </div>
              </Reveal>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-space-lg">
                {articlesQuery.isLoading && (
                  <div role="status" className="md:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-space-lg">
                    <span className="sr-only">{awareness.loading}</span>
                    {[0, 1, 2].map((i) => (
                      <div
                        key={i}
                        className="bg-surface-container-lowest rounded-xl shadow-sm p-space-md flex flex-col gap-3"
                      >
                        <div className="skeleton h-4 w-20" />
                        <div className="skeleton h-6 w-4/5" />
                        <div className="skeleton h-4 w-full" />
                        <div className="skeleton h-4 w-2/3" />
                      </div>
                    ))}
                  </div>
                )}
                {articlesQuery.isError && (
                  <p role="alert" className="anim-pop md:col-span-3 rounded-xl bg-red-50 p-space-md text-red-800">
                    {awareness.error}
                  </p>
                )}
                {!articlesQuery.isLoading && !articlesQuery.isError && articles.length === 0 && (
                  <p className="anim-pop md:col-span-3 rounded-xl bg-surface-container-lowest p-space-md text-secondary">
                    {awareness.empty}
                  </p>
                )}
                {articles.map((article, idx) => (
                  <Reveal key={article.id} delay={idx * 100} className="h-full">
                    <article className="h-full bg-surface-container-lowest rounded-xl shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 p-space-md flex flex-col justify-between gap-space-md">
                      <div className="flex flex-col gap-space-xs">
                        <span className="text-xs font-bold text-primary">{article.category}</span>
                        <h3 className="font-title-lg text-title-lg text-on-surface font-bold">
                          {article.title}
                        </h3>
                        <p className="font-body-md text-body-md text-secondary">{article.summary}</p>
                      </div>
                    </article>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
};