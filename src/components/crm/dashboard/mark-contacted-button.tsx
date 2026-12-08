'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { markContacted } from './growth-actions';

export function MarkContactedButton({ id }: { id: string }) {
  const [busy, start] = useTransition();
  const router = useRouter();
  return (
    <Button size="xs" variant="outline" disabled={busy} onClick={() => start(async () => {
      const r = await markContacted(id);
      if (r.ok) { toast.success(r.message ?? 'Updated'); router.refresh(); } else toast.error(r.error);
    })}><Check /> Contacted</Button>
  );
}
