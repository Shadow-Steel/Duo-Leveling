import React from 'react';
import type { SheetPage } from '../flow/context';
import { Calendar } from '../screens/Calendar';
import { Coach } from '../screens/Coach';
import { Journal } from '../screens/Journal';
import { Settings } from '../screens/Settings';
import { Status } from '../screens/Status';
import type { AppUpdate } from '../updates';
import type { AppModel } from '../useApp';
import { CheckSheet, HabitSheet, HealthSheet } from './Daily';
import { GoalSheet, WizardSheet } from './Goals';
import { GuideSheet, OwnSheet, SafetySheet, SwapSheet } from './Guide';
import { KitSheet } from './Kit';
import { SessionSheet } from './Session';
import { BrandSheet, ShortcutSheet, WatchSheet } from './Watch';

/** The full-screen page for what was opened. */
export function SheetView({ page, app, update }: { page: SheetPage; app: AppModel; update: AppUpdate }) {
  switch (page.kind) {
    case 'guide':
      return <GuideSheet id={page.id} />;
    case 'own':
      return <OwnSheet app={app} slot={page.slot} />;
    case 'swap':
      return <SwapSheet app={app} slot={page.slot} day={page.day} />;
    case 'safety':
      return <SafetySheet />;
    case 'goal':
      return <GoalSheet app={app} id={page.id} />;
    case 'wizard':
      return <WizardSheet app={app} id={page.id} />;
    case 'kit':
      return <KitSheet app={app} id={page.id} />;
    case 'check':
      return <CheckSheet app={app} />;
    case 'habit':
      return <HabitSheet app={app} />;
    case 'health':
      return <HealthSheet app={app} day={page.day} />;
    case 'session':
      return <SessionSheet app={app} day={page.day} />;
    case 'coach':
      return <Coach app={app} start={page.page} />;
    case 'stats':
      return <Status app={app} />;
    case 'calendar':
      return <Calendar app={app} />;
    case 'journal':
      return <Journal app={app} />;
    case 'watch':
      return <WatchSheet app={app} />;
    case 'brand':
      return <BrandSheet app={app} brand={page.brand} />;
    case 'shortcut':
      return <ShortcutSheet app={app} />;
    case 'settings':
      return <Settings app={app} update={update} />;
  }
}
