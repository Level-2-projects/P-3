import type { LoginInput, SessionUser, UserRole } from '../lib/api';

export interface MockAccount {
  password: string;
  user: SessionUser;
}

export const MOCK_ACCOUNTS: Record<UserRole, MockAccount> = {
  treating_doctor: {
    password: 'DemoPassword123!',
    user: {
      id: 'usr-doc-1',
      email: 'doctor@demo.bloodnet.local',
      name: 'Dr. Ahmed Hassan',
      role: 'treating_doctor',
      institutionId: 'inst-cairo-1',
      institutionName: 'Cairo University Hospital',
    },
  },
  center_physician: {
    password: 'DemoPassword123!',
    user: {
      id: 'usr-phy-1',
      email: 'physician@demo.bloodnet.local',
      name: 'Dr. Mona Mansour',
      role: 'center_physician',
      centerId: 'ctr-cairo-1',
      centerName: 'Central Blood Collection Center',
    },
  },
  blood_bank_manager: {
    password: 'DemoPassword123!',
    user: {
      id: 'usr-bm-1',
      email: 'bank@demo.bloodnet.local',
      name: 'Karim Abdelrahman',
      role: 'blood_bank_manager',
      centerId: 'ctr-cairo-1',
      centerName: 'Central Blood Collection Center',
    },
  },
  lab_tech: {
    password: 'DemoPassword123!',
    user: {
      id: 'usr-lab-1',
      email: 'lab@demo.bloodnet.local',
      name: 'Nadia Samir',
      role: 'lab_tech',
      centerId: 'ctr-cairo-1',
      centerName: 'Central Blood Collection Center',
    },
  },
  reception_nurse: {
    password: 'DemoPassword123!',
    user: {
      id: 'usr-nurse-1',
      email: 'nurse@demo.bloodnet.local',
      name: 'Heba Ibrahim',
      role: 'reception_nurse',
      centerId: 'ctr-cairo-1',
      centerName: 'Central Blood Collection Center',
    },
  },
  facility_admin: {
    password: 'DemoPassword123!',
    user: {
      id: 'usr-fadm-1',
      email: 'facility.admin@demo.bloodnet.local',
      name: 'Tarek Mahmoud',
      role: 'facility_admin',
      institutionId: 'inst-cairo-1',
      institutionName: 'Cairo University Hospital',
    },
  },
  system_admin: {
    password: 'DemoPassword123!',
    user: {
      id: 'usr-sadm-1',
      email: 'system.admin@demo.bloodnet.local',
      name: 'System Administrator',
      role: 'system_admin',
    },
  },
};

export const MOCK_USER_LIST = Object.values(MOCK_ACCOUNTS).map((item) => item.user);

export function findMockuserByLogin(input: LoginInput): SessionUser | null {
  const normalizedEmail = input.email.trim().toLowerCase();
  for (const account of Object.values(MOCK_ACCOUNTS)) {
    if (
      account.user.email.toLowerCase() === normalizedEmail &&
      account.password === input.password
    ) {
      return account.user;
    }
  }
  return null;
}