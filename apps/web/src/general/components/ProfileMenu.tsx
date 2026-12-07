import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useRole } from '../hooks/useRole';
import { ROLE_META } from '../constants/roles';
import { identityApi } from '../../lib/api';
import { Avatar, Pill } from './surface';
import enMessages from '../../../messages/en.json';

const m = enMessages.Pages.Shared.profile;

const InfoRow: React.FC<{ icon: string; label: string; value?: string | null }> = ({ icon, label, value }) =>
  value ? (
    <div className="flex items-center gap-space-md">
      <span className="material-symbols-outlined text-[20px] text-outline">{icon}</span>
      <div className="min-w-0">
        <p className="font-label-sm text-label-sm text-outline">{label}</p>
        <p className="font-body-md text-body-md text-on-surface truncate">{value}</p>
      </div>
    </div>
  ) : null;

export const ProfileMenu: React.FC = () => {
  const { user } = useAuth();
  const { defaultPath } = useRole();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!user) return null;
  const meta = ROLE_META[user.role];

  const signOut = async () => {
    setBusy(true);
    try {
      await identityApi.logout();
    } catch {
      /* the session is cleared server-side or already gone */
    } finally {
      window.location.assign('/login'); // hard reload clears every cache and the auth state
    }
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-space-sm ps-space-xs pe-space-sm py-space-xs rounded-full hover:bg-surface-container transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container/40"
      >
        <Avatar name={user.name ?? user.email} size="sm" />
        <span className="hidden md:block text-start leading-tight">
          <span className="block font-label-md text-label-md text-on-surface">{user.name ?? user.email}</span>
          <span className="block font-label-sm text-label-sm text-outline">{meta.label}</span>
        </span>
        <span className={`material-symbols-outlined text-[20px] text-outline transition-transform ${open ? 'rotate-180' : ''}`}>expand_more</span>
      </button>

      {open && (
        <div role="menu" className="absolute end-0 top-full mt-space-sm w-80 bg-surface-container-lowest rounded-xl shadow-pop border border-outline-variant/40 overflow-hidden animate-scale-in z-40">
          <div className="bg-gradient-to-br from-primary-container to-primary text-on-primary p-space-lg flex items-center gap-space-md">
            <Avatar name={user.name ?? user.email} size="lg" />
            <div className="min-w-0">
              <p className="font-title-md text-title-md truncate">{user.name ?? user.email}</p>
              <p className="font-body-sm text-body-sm text-on-primary-container truncate">{user.email}</p>
            </div>
          </div>
          <div className="p-space-lg space-y-space-md">
            <Pill tone="primary" icon={meta.icon}>{meta.label}</Pill>
            <InfoRow icon="domain" label={m.institution} value={user.institutionName} />
            <InfoRow icon="local_hospital" label={m.center} value={user.centerName} />
          </div>
          <div className="border-t border-outline-variant/40 p-space-xs">
            <Link to={defaultPath} role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-space-sm px-space-md py-space-sm rounded-lg font-label-lg text-label-lg text-on-surface hover:bg-surface-container">
              <span className="material-symbols-outlined text-[20px]">home</span>
              {m.workspace}
            </Link>
            <button type="button" role="menuitem" disabled={busy} onClick={() => void signOut()} className="w-full flex items-center gap-space-sm px-space-md py-space-sm rounded-lg font-label-lg text-label-lg text-error hover:bg-error-container disabled:opacity-60">
              <span className="material-symbols-outlined text-[20px]">logout</span>
              {busy ? m.signingOut : m.signOut}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};