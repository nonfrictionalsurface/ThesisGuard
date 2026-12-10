'use client';
import ShockConsole from '@/components/ShockConsole';
import { useThesisGuard } from '@/components/AppShell';

export default function ShockPage() {
  const { handleShockComplete, handleResetBaseline, hasActiveShock } = useThesisGuard();

  return (
    <ShockConsole
      onShockComplete={handleShockComplete}
      onResetBaseline={handleResetBaseline}
      hasActiveShock={hasActiveShock}
    />
  );
}