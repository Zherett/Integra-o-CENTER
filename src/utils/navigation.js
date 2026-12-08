import {
  BarChartGeo,
  BookOpen,
  Building2,
  CalendarDays,
  CheckSquare,
  FileSpreadsheet,
  LayoutDashboard,
  Settings,
  Trophy,
} from '../components/icons/GeoIcons';

export const MENU_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'agenda', label: 'Agenda', icon: CalendarDays },
  { id: 'schools', label: 'Escolas e Alunos', icon: Building2 },
  { id: 'attendance', label: 'Chamada', icon: CheckSquare },
  { id: 'points', label: 'Pontos e Desempenho', icon: BarChartGeo },
  { id: 'competitions', label: 'Competições', icon: Trophy },
  { id: 'lessons', label: 'Aulas', icon: BookOpen },
  { id: 'reports', label: 'Relatórios', icon: FileSpreadsheet },
  { id: 'settings', label: 'Configurações', icon: Settings },
];
