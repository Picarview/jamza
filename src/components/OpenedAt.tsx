'use client';

import { useEffect, useState } from 'react';

/** Hidden field with the time the form appeared; the server ignores instant (bot) submissions. */
export function OpenedAt() {
  const [t, setT] = useState('');
  useEffect(() => setT(String(Date.now())), []);
  return <input type="hidden" name="openedAt" value={t} />;
}
