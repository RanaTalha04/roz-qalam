import { useOnline } from './hooks';

export function StatusBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <div className="banner" role="status">
      You are offline. Everything still works and is saved on this device.
    </div>
  );
}
