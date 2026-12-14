import { Routes } from '@angular/router';
import { authGuard } from './data/auth';
import { Calculator } from './pages/calculator';
import { Dashboard } from './pages/dashboard';
import { Entries } from './pages/entries';
import { EntryForm } from './pages/entry-form';
import { EquipmentDetail } from './pages/equipment-detail';
import { EquipmentList } from './pages/equipment-list';
import { Login } from './pages/login';
import { PartnerDetail } from './pages/partner-detail';
import { Partners } from './pages/partners';

export const routes: Routes = [
  { path: 'login', component: Login, title: 'دخول' },
  {
    path: '',
    canActivateChild: [authGuard],
    children: [
      { path: '', component: Dashboard, title: 'الرئيسية' },
      { path: 'new', component: EntryForm, title: 'سجل دخل أو مصروف' },
      { path: 'entries', component: Entries, title: 'كل الحسابات' },
      { path: 'entries/:id/edit', component: EntryForm, title: 'تعديل عملية' },
      { path: 'equipment', component: EquipmentList, title: 'المعدات' },
      { path: 'equipment/:id', component: EquipmentDetail, title: 'معدة' },
      { path: 'partners', component: Partners, title: 'الشركاء' },
      { path: 'partners/:id', component: PartnerDetail, title: 'شريك' },
      { path: 'calculator', component: Calculator, title: 'الحاسبة' },
    ],
  },
  { path: '**', redirectTo: '' },
];
