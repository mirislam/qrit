import { useEffect, useState } from 'react';
import { QrCode } from 'lucide-react';
import { fetchQrBlobUrl } from '../lib/api';

interface AuthImageProps {
  qrId: string;
  alt: string;
  className?: string;
}

export function AuthImage({ qrId, alt, className = '' }: AuthImageProps) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setFailed(false);

    fetchQrBlobUrl(qrId, 'png')
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setSrc(url);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [qrId]);

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center bg-[var(--surface-muted)] text-[var(--text-secondary)] ${className}`}
      >
        <QrCode className="h-8 w-8 opacity-40" />
      </div>
    );
  }

  if (!src) {
    return (
      <div
        className={`animate-pulse bg-[var(--surface-muted)] ${className}`}
        aria-label="Loading QR code preview"
      />
    );
  }

  return <img src={src} alt={alt} className={className} loading="lazy" />;
}
