import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorPage } from '../../general/components/ErrorPage';
import { btnPrimary, btnSecondary } from '../../general/components/form';
import notfoundJson from '../../../messages/en/notFound.json';

const t = notfoundJson.Notfound;

export const Notfound: React.FC = () => {
  const navigate = useNavigate();
  return (
    <ErrorPage code="404" icon="search_off" title={t.type} description={t.description}>
      <Link to="/" className={btnPrimary}>
        <span className="material-symbols-outlined text-[20px]">home</span>
        {t.backHome}
      </Link>
      <button type="button" onClick={() => navigate(-1)} className={btnSecondary}>
        <span className="material-symbols-outlined text-[20px]">arrow_back</span>
        {t.goBack}
      </button>
    </ErrorPage>
  );
};