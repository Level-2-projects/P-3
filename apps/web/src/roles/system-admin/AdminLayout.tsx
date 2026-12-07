import React from 'react';
import { PageContainer } from '../../general/components/states';
import { SubNav } from '../../general/components/surface';
import enMessages from '../../../messages/en.json';

const n = enMessages.Pages.Admin.nav;
const NAV = [
  { to: '/system-admin/dashboard', label: n.dashboard, icon: 'space_dashboard' },
  { to: '/system-admin/institutions', label: n.institutions, icon: 'domain' },
  { to: '/system-admin/users', label: n.users, icon: 'group' },
  { to: '/system-admin/policies', label: n.policies, icon: 'policy' },
  { to: '/system-admin/content-review', label: n.content, icon: 'menu_book' },
  { to: '/system-admin/audit-logs', label: n.audit, icon: 'history' },
];

export const AdminLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <PageContainer>
    <SubNav items={NAV} />
    {children}
  </PageContainer>
);