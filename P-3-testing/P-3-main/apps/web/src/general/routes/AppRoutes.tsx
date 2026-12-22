import { Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { ProtectedRoute } from './ProtectedRoute';
import { PrintDocument } from '../../roles/doctor/components/PrintDoc';
import { ProfileMenu } from '../components/ProfileMenu';
// Public
import { Home } from '../../roles/public/Home';
import { About } from '../../roles/public/About';
import { Login } from '../../roles/public/Login';
import { Notfound } from '../../roles/public/Notfound';
import { Privacy } from '../../roles/public/Privacy'
import { Forbidden } from '../../roles/public/Forbidden';
import { Articles } from '../../roles/public/Articles';

// Doctor

import { SenderHome } from '../../roles/doctor/pages/Home';
import { NewRequest } from '../../roles/doctor/pages/Request';
import { RequestOffers } from '../../roles/doctor/pages/Offers';
import { DoctorReceipts } from '../../roles/doctor/pages/Receipts';

// Blood Bank
import { BankInbox } from '../../roles/blood-bank/BankInbox';
import { BankOffers } from '../../roles/blood-bank/BankOffers';
import { BankFulfilment } from '../../roles/blood-bank/BankFulfilment';
import { BankInventory } from '../../roles/blood-bank/BankInventory';
import { BankPrint } from '../../roles/blood-bank/BankPrint';

// Lab
import { LabQueue } from '../../roles/lab/LabQueue';
import { LabResults } from '../../roles/lab/LabResults';
import { LabCrossmatch } from '../../roles/lab/LabCrossmatch';

// Nurse
import { DonorIntake } from '../../roles/nurse/pages/DonorIntake';

// Physician
import { PhysicianDecisions } from '../../roles/physician/pages/Decisions';
import { UnitRelease } from '../../roles/physician/pages/UnitRelease';

// Facility Admin
import { FacilityUsers } from '../../roles/facility-admin/pages/FacilityUsers';

// System Admin
import { AdminDashboard } from '../../roles/system-admin/AdminDashboard';
import { Institutions } from '../../roles/system-admin/Institutions';
import { ContentReview } from '../../roles/system-admin/ContentReview';
import { Policies } from '../../roles/system-admin/Policies';
import { AuditLogs } from '../../roles/system-admin/AuditLogs';
import { SystemUsers } from '../../roles/system-admin/SystemUsers';



const StaffLayout: React.FC = () => (
  <div dir="ltr" lang="en" className="min-h-screen bg-background">
    <header className="sticky top-0 z-30 bg-surface-container-lowest/95 backdrop-blur border-b border-outline-variant/40 print:hidden">
      <div className="max-w-7xl mx-auto px-margin h-14 flex items-center justify-between">
        <span className="font-title-md text-title-md text-primary-container">BloodNet</span>
        <ProfileMenu />
      </div>
    </header>
    <Outlet />
  </div>
);

export const AppRoutes: React.FC = () => {
  return (


    <Routes>
      {/* Public */}
      <Route path="/" element={<Home />} />
      <Route path="/about" element={<About />} />
      <Route path="/login" element={<Login />} />
      <Route path="privacy-policy" element={<Privacy />} />
      <Route path="/forbidden" element={<Forbidden />} />
      <Route path="/articles" element={<Articles />} />
      <Route element={<StaffLayout />}>
        <Route path="/doctor" element={<ProtectedRoute allowedRoles={['treating_doctor']} />}>
          <Route path="print/:type/:id" element={<PrintDocument />} />
          <Route index element={<Navigate to="/forbidden" replace />} />
          <Route path="home" element={<SenderHome />} />
          <Route path="new-request" element={<NewRequest />} />
          <Route path="offers" element={<RequestOffers />} />
          <Route path="receipts" element={<DoctorReceipts />} />
        </Route>

        {/* Blood Bank */}
        <Route path="/blood-bank" element={<ProtectedRoute allowedRoles={['blood_bank_manager']} />}>
          <Route index element={<Navigate to="/forbidden" replace />} />
          <Route path="inbox" element={<BankInbox />} />
          <Route path="offers" element={<BankOffers />} />
          <Route path="fulfilment" element={<BankFulfilment />} />
          <Route path="inventory" element={<BankInventory />} />
          <Route path="print/:type/:id" element={<BankPrint />} />
        </Route>

        {/* Lab */}
        <Route path="/lab" element={<ProtectedRoute allowedRoles={['lab_tech']} />}>
          <Route index element={<Navigate to="/forbidden" replace />} />
          <Route path="queue" element={<LabQueue />} />
          <Route path="results" element={<LabResults />} />
          <Route path="crossmatch" element={<LabCrossmatch />} />
        </Route>

        {/* Nurse */}
        <Route path="/nurse" element={<ProtectedRoute allowedRoles={['reception_nurse']} />}>
          <Route index element={<Navigate to="/forbidden" replace />} />
          <Route path="intake" element={<DonorIntake />} />
        </Route>

        {/* Physician */}
        <Route path="/physician" element={<ProtectedRoute allowedRoles={['center_physician']} />}>
          <Route index element={<Navigate to="/forbidden" replace />} />
          <Route path="decisions" element={<PhysicianDecisions />} />
          <Route path="release" element={<UnitRelease />} />
        </Route>

        {/* Facility Admin */}
        <Route path="/facility-admin" element={<ProtectedRoute allowedRoles={['facility_admin']} />}>
          <Route index element={<Navigate to="/forbidden" replace />} />
          <Route path="users" element={<FacilityUsers />} />
        </Route>

        {/* System Admin */}
        <Route path="/system-admin" element={<ProtectedRoute allowedRoles={['system_admin']} />}>
          <Route index element={<Navigate to="/forbidden" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="institutions" element={<Institutions />} />
          <Route path="content-review" element={<ContentReview />} />
          <Route path="policies" element={<Policies />} />
          <Route path="audit-logs" element={<AuditLogs />} />
          <Route path="users" element={<SystemUsers />} />
        </Route>
      </Route>
      {/* Fallback */}
      <Route path="*" element={<Notfound />} />
    </Routes>

  );
};