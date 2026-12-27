import { create } from 'zustand';
import type { AdminIdentity } from '../types';

const IDENTITY_KEY = 'pomment-admin-identity';

function readIdentity(): AdminIdentity {
  try {
    const saved = JSON.parse(localStorage.getItem(IDENTITY_KEY) ?? '{}') as Partial<AdminIdentity>;
    return { name: saved.name ?? '', email: saved.email ?? '' };
  } catch {
    return { name: '', email: '' };
  }
}

interface IdentityState {
  identity: AdminIdentity;
  saveIdentity: (identity: AdminIdentity) => void;
}

/** 发表评论时使用的姓名和邮箱，只保存在当前浏览器。它和登录的用户无关。 */
export const useIdentityStore = create<IdentityState>()((set) => ({
  identity: readIdentity(),
  saveIdentity: (identity) => {
    localStorage.setItem(IDENTITY_KEY, JSON.stringify(identity));
    set({ identity });
  },
}));

export function isIdentitySet(identity: AdminIdentity): boolean {
  return Boolean(identity.name && identity.email);
}
