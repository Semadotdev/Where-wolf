import { useEffect, useState } from 'react';
import { ROLES, type RoleId } from '@where-wolf/shared';
import { roleArt } from '../roleArt';

interface Props {
  roleId: RoleId;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

export function RolePortrait({ roleId, size = 'sm', className = '' }: Props) {
  const [failed, setFailed] = useState(false);
  const role = ROLES[roleId];

  useEffect(() => {
    setFailed(false);
  }, [roleId]);

  return (
    <span className={`portrait portrait-${size}${className ? ` ${className}` : ''}`} data-alignment={role.alignment}>
      {failed ? (
        <span className={`seal ${role.alignment}`} aria-hidden="true">
          {role.alignment === 'werewolf' ? 'W' : role.alignment === 'village' ? 'V' : 'F'}
        </span>
      ) : (
        <img src={roleArt(roleId)} alt={`${role.name} emblem`} onError={() => setFailed(true)} />
      )}
    </span>
  );
}
