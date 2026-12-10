import { ShieldLoader } from '@/components/brand/Loaders';

export default function Loading() {
  return (
    <div style={{ display: 'grid', placeItems: 'center', minHeight: '40vh' }}>
      <ShieldLoader size={64} label="Loading route" />
    </div>
  );
}