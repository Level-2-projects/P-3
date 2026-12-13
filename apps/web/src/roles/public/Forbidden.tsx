import React from 'react';
import { Link } from 'react-router-dom';
import { ErrorPage } from '../../general/components/ErrorPage';
import { btnPrimary, btnSecondary } from '../../general/components/form';
import { useAuth } from '../../general/hooks/useAuth';
import { useRole } from '../../general/hooks/useRole';
import forbiddenJson from '../../../messages/en/forbidden.json';

const t = forbiddenJson.Forbidden;

export const Forbidden: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { defaultPath } = useRole();
  return (
    <ErrorPage code="403" icon="lock" title={t.type} description={t.description}>
      {isAuthenticated ? (
        <Link to={defaultPath} className={btnPrimary}>
          <span className="material-symbols-outlined text-[20px]">space_dashboard</span>
          {t.workspace}
        </Link>
      ) : (
        <Link to="/login" className={btnPrimary}>
          <span className="material-symbols-outlined text-[20px]">login</span>
          {t.signIn}
        </Link>
      )}
      <Link to="/" className={btnSecondary}>
        <span className="material-symbols-outlined text-[20px]">home</span>
        {t.home}
      </Link>
    </ErrorPage>
  );
};