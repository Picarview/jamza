import type { Metadata } from 'next';
import { Orders } from '@/admin/screens/Orders';

export const metadata: Metadata = { title: 'Orders' };

export default function Page() {
  return <Orders />;
}
