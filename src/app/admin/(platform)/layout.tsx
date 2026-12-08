import type { Metadata } from 'next';
import { requireMember } from '@/lib/auth';
import { AdminSidebar, MobileTopBar } from '@/components/admin/sidebar';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: { default: 'Garrett Webb Solutions', template: '%s · Garrett Webb Solutions' },
  robots: { index: false, follow: false },
};

export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  const member = await requireMember();
  const m = { email: member.email, fullName: member.fullName, avatarUrl: member.avatarUrl };
  return (
    <TooltipProvider>
      <div className="flex min-h-dvh bg-slate-50/60 font-sans text-slate-900">
        <AdminSidebar member={m} />
        <div className="flex min-w-0 flex-1 flex-col">
          <MobileTopBar member={m} />
          <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
        </div>
      </div>
      <Toaster richColors position="top-right" />
    </TooltipProvider>
  );
}
