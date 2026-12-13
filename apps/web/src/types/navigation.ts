import type { LucideIcon } from 'lucide-react';
import type { UserRole } from './auth';

export interface NavItem {
  label: string;
  labelKey: string;
  to: string;
  icon: LucideIcon;
  description?: string;
  phase?: 'foundation' | 'next';
}

export interface NavSection {
  title: string;
  titleKey: string;
  items: NavItem[];
}

export interface RoleNavigationConfig {
  role: UserRole;
  workspaceLabel: string;
  entityLabel: string;
  entityLabelKey: string;
  basePath: string;
  sections: NavSection[];
}
