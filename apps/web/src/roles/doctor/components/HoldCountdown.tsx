import React, { useEffect, useState } from 'react';
import enMessages from '../../../../messages/en/doctor.json';

const m = enMessages.Doctor.requestOffers;

export const HoldCountdown: React.FC<{ until: string }> = ({ until }) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, Math.floor((Date.parse(until) - now) / 1000));
  if (left === 0) return <span>{m.holdEnded}</span>;
  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');
  return <span className="font-mono">{mm}:{ss}</span>;
};