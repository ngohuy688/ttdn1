import { useEffect, useState } from 'react';
import { getUserInitials } from '@my-org/shared-utils';

interface AvatarProps {
  src?: string | null;
  name?: string | null;
  email?: string | null;
  size?: 'sm' | 'lg';
}

export function Avatar({ src, name, email, size = 'lg' }: AvatarProps) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [src]);

  const dimension = size === 'sm' ? 32 : 112;
  const className = size === 'sm' ? 'topbar-avatar' : 'profile-avatar';

  if (src && !imageFailed) {
    return (
      <img
        className={className}
        src={src}
        alt={name ? `${name}'s avatar` : 'User avatar'}
        width={dimension}
        height={dimension}
        referrerPolicy="no-referrer"
        onError={() => setImageFailed(true)}
      />
    );
  }

  return (
    <div
      className={`${className} fallback-avatar`}
      aria-label={name ? `${name}'s avatar initials` : 'User initials'}
      role="img"
    >
      {getUserInitials(name, email)}
    </div>
  );
}
