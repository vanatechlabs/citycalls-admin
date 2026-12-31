'use client';

import { AdminPage } from '@/components/admin-kit/AdminKit';
import { Connections } from '@/components/settings/Connections';
import { ContactDetailsCard } from '@/components/settings/ContactDetailsCard';
import { LogoCard, OfficesCard } from '@/components/settings/LogoAndOfficesCard';
import { NavbarStyleCard } from '@/components/settings/NavbarStyleCard';
import { RegistrationNumberCard } from '@/components/settings/RegistrationNumberCard';
import { SidebarEffectsCard } from '@/components/settings/SidebarEffectsCard';

// Every card saves on its own.
export default function SettingsPage() {
  return (
    <AdminPage title="System Configuration" subtitle="Contact details, logo, offices, and the keys of the services we use." zoom={false}>
      <div className="space-y-5">
        <Connections />
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <ContactDetailsCard />
          <LogoCard />
          <OfficesCard />
          <div className="space-y-5"><RegistrationNumberCard /><NavbarStyleCard /></div>
        </div>
        <SidebarEffectsCard />
      </div>
    </AdminPage>
  );
}
