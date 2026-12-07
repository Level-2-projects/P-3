import React from 'react';
import { useAuth } from '../../general/hooks/useAuth';
import { PageContainer, PageHeading } from '../../general/components/states';
import { UsersManager } from '../../general/components/UsersManager';
import enMessages from '../../../messages/en.json';

const m = enMessages.Pages.Admin.facility;

export const FacilityUsers: React.FC = () => {
  const { user } = useAuth();
  return (
    <PageContainer>
      <PageHeading icon="admin_panel_settings" badge={user?.institutionName ?? m.badge} title={m.title} subtitle={m.subtitle} />
      <UsersManager scope="institution" />
    </PageContainer>
  );
};