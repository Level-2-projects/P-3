import React from 'react';
import { useAuth } from '../../../general/hooks/useAuth';
import messages from '../../../../messages/en/doctor.json';

const m = messages.Doctor.header;

const initials = (name?: string) =>
  (name ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

interface HeaderProps {
  unreadCount?: number;
  onNotificationsClick?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ unreadCount = 0, onNotificationsClick }) => {
  const { user } = useAuth();
  const facility = user?.institutionName ?? user?.centerName;
  return (
    <header className="sticky top-0 z-30 bg-surface-container-lowest/95 backdrop-blur border-b border-outline-variant/40">
      <div className="max-w-7xl mx-auto px-margin h-14 flex items-center justify-between gap-space-md">
        {/* <p> مش <h1> علشان الصفحة نفسها هي اللي فيها الـ h1 */}
        <p className="font-title-md text-title-md text-on-surface truncate">
          {facility ?? m.facilityFallback}
        </p>

        <div className="flex items-center gap-space-md shrink-0">
          <button
            type="button"
            onClick={onNotificationsClick}
            aria-label={m.notifications}
            className="relative w-10 h-10 rounded-lg text-secondary hover:bg-surface-container transition-all"
          >
            <span className="material-symbols-outlined text-[24px]">notifications</span>
            {unreadCount > 0 && (
              <span className="absolute top-1 end-1 min-w-4 h-4 px-1 rounded-full bg-primary-container text-on-primary font-mono text-[10px] leading-4 text-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {user?.name && (
            <div className="flex items-center gap-space-sm">
              <span className="hidden sm:block font-label-md text-label-md text-on-surface">{user.name}</span>
              <span
                aria-hidden="true"
                className="w-9 h-9 rounded-full bg-primary-container text-on-primary font-label-md text-label-md flex items-center justify-center"
              >
                {initials(user.name)}
              </span>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};