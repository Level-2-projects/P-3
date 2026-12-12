import React from 'react';
import { useNavigate } from 'react-router-dom';
import { btnPrimary } from '../components/form';
import type { AssistantCard } from '../../lib/api';
import arMessages from '../../../messages/ar/assistant.json';

/** Screen keys the bot may name. Never a URL. */
const SCREEN_ROUTES: Record<string, string> = {
  approvals: '/doctor/offers',
  offers: '/doctor/offers',
  inbox_requests: '/blood-bank/inbox',
  inventory: '/blood-bank/inventory',
};

interface Target {
  to: string;
  state?: unknown;
  icon: string;
}

function resolve(card: AssistantCard): Target | null {
  const p = card.params ?? {};
  switch (card.action) {
    case 'open_screen': {
      const to = SCREEN_ROUTES[String(p.screen)];
      return to ? { to, icon: 'open_in_new' } : null;
    }
    case 'open_draft':
    case 'open_request_form':
      return {
        to: '/doctor/new-request',
        icon: 'edit_note',
        // Only the four defaults travel. The form validates them again.
        state: {
          assistantPrefill: {
            component_type: p.component_type,
            abo: p.abo,
            rh: p.rh,
            qtyrequested_requested: p.qtyrequested_requested,
            priority: p.priority,
          },
        },
      };
    default:
      // approve_offer and anything unknown: ignored by design (a card only navigates).
      return null;
  }
}

export const ActionCard: React.FC<{ card: AssistantCard; onOpen?: () => void }> = ({ card, onOpen }) => {
  const navigate = useNavigate();
  const target = resolve(card);
  if (!target) return null;

  return (
    <div className="flex items-center justify-between gap-space-md rounded-xl border border-primary-container/30 bg-primary-fixed/40 p-space-md">
      <div className="flex min-w-0 items-center gap-space-sm">
        <span className="material-symbols-outlined text-[22px] text-primary-container">{target.icon}</span>
        <p className="font-body-sm text-body-sm text-on-surface">{card.label}</p>
      </div>
      <button
        type="button"
        className={`${btnPrimary} shrink-0 !py-1.5`}
        onClick={() => {
          navigate(target.to, { state: target.state });
          onOpen?.();
        }}
      >
        {arMessages.assistant.open}
      </button>
    </div>
  );
};