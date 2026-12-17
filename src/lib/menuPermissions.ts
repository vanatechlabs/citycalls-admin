import type { MeResponse } from './types/auth';

// Role permissions from GET /auth/me — which already include what the user's
// Menu Access menus bring (a ticked menu grants its module on the backend).
type Permissions = MeResponse['permissions'] | undefined;

interface Gated {
  module?: string;
  action?: string;
  anyOf?: { module: string; action?: string }[];
  alwaysVisible?: boolean;
}

export const can = (permissions: Permissions, module?: string, action = 'view') => !module || Boolean(permissions?.[module]?.[action]);

// Same check as the sidebar's PermissionGate around each menu.
export const itemPermitted = (permissions: Permissions, item: Gated) =>
  !!item.alwaysVisible || (item.anyOf ? item.anyOf.some((c) => can(permissions, c.module, c.action)) : can(permissions, item.module, item.action));
