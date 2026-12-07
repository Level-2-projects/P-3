import arMessages from '../../../messages/ar.json';

export const Chatbot: React.FC = () => {
    const { assistant } = arMessages;
    {/* Floating Chatbot Button (Fixed sizing & proportion) */ }

    return (
        < aside className="fixed bottom-6 left-6 z-40" >
            <button
                className="flex items-center justify-center w-14 h-14 bg-surface-container-lowest text-primary rounded-full shadow-lg border border-outline-variant/30 hover:bg-surface-container-low hover:scale-105 active:scale-95 transition-all"
                type="button"
                title={assistant.buttonTitle}
                aria-label={assistant.buttonTitle}
            >
                <img src="/chatbot.svg" alt={assistant.alt} className="w-7 h-7 object-contain" />
            </button>
        </aside >
    )
};