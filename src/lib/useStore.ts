import { useEffect, useState } from 'react';
import { subscribe } from './storage';

/** Re-reads a value from storage whenever the stored data changes. */
export function useStored<T>(read: () => T): T {
  const [value, setValue] = useState(read);
  useEffect(() => subscribe(() => setValue(read())), []); // eslint-disable-line react-hooks/exhaustive-deps
  return value;
}
