import { Link } from 'react-router-dom';
import enMessages from '../../../messages/en.json';

export const NewRequest: React.FC = () => {
  const { generalFooter, chatbot, generalHeader } = enMessages;


  return (
    <div
      dir="rtl"
      lang="ar"
      className="bg-background font-body-md text-on-surface antialiased justify-start items-start flex flex-col min-h-screen w-full overflow-x-hidden"
    >
      {/* Header */}
      <header className="fixed top-0 w-full z-50 bg-surface-container-lowest/95 backdrop-blur-md shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
        <div className="h-20 max-w-7xl mx-auto px-margin flex items-center justify-between gap-space-md">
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

          <div className="flex items-center gap-4">
            {/* يظهر فقط في بيئة التطوير المحلية ويختفي تماماً في الإنتاج كخط دفاع أمني link*/}
            {import.meta.env.DEV && (
              <Link
                to="/login"
                className="text-xs font-bold text-secondary hover:text-primary transition-colors px-3 py-2 rounded-lg bg-surface-container-low border border-dashed border-outline-variant"
              >
                {generalHeader.devStaffLink}
              </Link>
           
          )
            }
            {
              import.meta.env.DEV &&(<Link
              to="/Request"
             className="text-xs font-bold text-secondary hover:text-primary transition-colors px-3 py-2 rounded-lg bg-surface-container-low border border-dashed border-outline-variant"

              >
                {generalHeader.devrequestLink}
              </Link>)
            }
            <img
              src="/logo.svg"
              alt={generalHeader.systemLogoAlt}
              className="h-10 w-auto object-contain drop-shadow"
            />
          </div>
        </div>
      </header>

      <main className="w-full pt-20 bg-background min-h-screen">
        {/* Hero Section */}
      </main>

      {/* Floating Chatbot Button (Fixed sizing & proportion) */}
      <aside className="fixed bottom-6 left-6 z-40">
        <button
          className="flex items-center justify-center w-14 h-14 bg-surface-container-lowest text-primary rounded-full shadow-lg border border-outline-variant/30 hover:bg-surface-container-low hover:scale-105 active:scale-95 transition-all"
          type="button"
          title={chatbot.buttonTitle}
          aria-label={chatbot.buttonTitle}
        >
          <img src="/chatbot.svg" alt={chatbot.alt} className="w-7 h-7 object-contain" />
        </button>
      </aside>

      {/* Footer */}
      <footer className="w-full bg-surface-container-lowest shadow-[0_-1px_8px_rgba(0,0,0,0.02)] mt-space-xl">
        <div className="h-1 w-full bg-tertiary-fixed-dim/40" />
        <div className="max-w-7xl mx-auto px-margin py-space-lg flex flex-col md:flex-row items-center justify-between gap-space-sm font-body-md text-body-md text-secondary">
          <div className="flex flex-col gap-space-xs">
            <p className="font-bold">{generalFooter["Copyright label"]}</p>
            <p>{generalFooter.copyright}</p>
          </div>
          
          <div className="flex link-color flex-col gap-space-xs">
            <p className="font-bold">{generalFooter["Links label"]}</p>
            <p>{<a href={generalFooter.links[0].url} target="_blank" rel="noopener noreferrer">{generalFooter.links[0].label}</a>}</p>
          </div>
        </div>
      </footer>
    </div>
  );
};