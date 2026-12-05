import { useState } from 'react';

/** Image with a graceful gradient fallback when the URL is missing or fails to load. */
export function Img({ src, alt, className = '' }: { src?: string | null; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div role="img" aria-label={alt} className={`flex items-center justify-center bg-gradient-to-br from-elevated via-card to-gold2/30 ${className}`}>
        <span className="px-3 text-center font-display text-lg text-gold/70">{alt}</span>
      </div>
    );
  }
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={`object-cover ${className}`} />;
}
