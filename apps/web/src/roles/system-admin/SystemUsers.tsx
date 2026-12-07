import React from 'react';
import { PageHeading } from '../../general/components/states';
import { UsersManager } from '../../general/components/UsersManager';
import { AdminLayout } from './AdminLayout';
import enMessages from '../../../messages/en.json';

const m = enMessages.Pages.Admin.users;

export const SystemUsers: React.FC = () => (
  <AdminLayout>
    <PageHeading icon="group" badge={m.badge} title={m.pageTitle} subtitle={m.pageSubtitle} />
    <UsersManager scope="system" />
  </AdminLayout>
);