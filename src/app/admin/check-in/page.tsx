import type { Metadata } from 'next';
import { CheckIn } from '@/admin/screens/CheckIn';

export const metadata: Metadata = { title: 'Check-in' };

export default function Page() {
  return <CheckIn />;
}
