import {
  Avatar,
  Button,
  Card,
  Divider,
  MessageBar,
  MessageBarBody,
  Tab,
  TabList,
  Text,
  Toolbar,
  ToolbarButton,
} from '@fluentui/react-components';
import {
  AddRegular,
  ArrowRightRegular,
  DocumentRegular,
  HistoryRegular,
  HomeRegular,
  DarkThemeRegular,
  LightbulbRegular,
  SignOutRegular,
} from '@fluentui/react-icons';
import { AnimatePresence, motion } from 'motion/react';
import { useLocation, useNavigate, useOutlet } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { PreviewStateSwitcher } from './PreviewStateSwitcher';
import { useThemeMode } from '../theme';

const navItems = [
  { value: '/', label: 'Dashboard', icon: <HomeRegular /> },
  { value: '/stories/new', label: 'Story intake', icon: <AddRegular /> },
  { value: '/stories/US-284', label: 'Story detail', icon: <DocumentRegular /> },
  { value: '/audit', label: 'Audit history', icon: <HistoryRegular /> },
];

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const outlet = useOutlet();
  const { user, logout } = useAuth();
  const { mode, toggle } = useThemeMode();
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const isStoryDetail =
    location.pathname.startsWith('/stories/') && location.pathname !== '/stories/new';
  const selected = isStoryDetail
    ? '/stories/US-284'
    : navItems.some((item) => item.value === location.pathname)
      ? location.pathname
      : '/';

  async function handleLogout() {
    setLogoutError(null);
    try {
      await logout();
      navigate('/login');
    } catch (cause) {
      setLogoutError(cause instanceof Error ? cause.message : 'Unable to sign out.');
    }
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <Toolbar className="header-toolbar" aria-label="Application header">
          <Button
            appearance="subtle"
            className="brand-lockup"
            onClick={() => navigate('/')}
            aria-label="Northstar home"
          >
            <span className="brand-mark">
              <ArrowRightRegular />
            </span>
            <span className="brand-title">
              Northstar <span>SDLC</span>
            </span>
          </Button>
          <div className="header-spacer" />
          <Text className="workspace-label">Commerce operations</Text>
          <Avatar name={user?.name ?? 'Alex Morgan'} size={32} color="brand" />
          <ToolbarButton
            icon={mode === 'light' ? <DarkThemeRegular /> : <LightbulbRegular />}
            aria-label="Toggle color theme"
            onClick={toggle}
          />
          <ToolbarButton icon={<SignOutRegular />} aria-label="Sign out" onClick={handleLogout} />
        </Toolbar>
      </header>

      <nav className="top-navigation" aria-label="Primary navigation">
        <TabList
          selectedValue={selected}
          onTabSelect={(_event, data) => navigate(String(data.value))}
          className="top-tabs"
        >
          {navItems.map((item) => (
            <Tab key={item.value} value={item.value} icon={item.icon}>
              {item.label}
            </Tab>
          ))}
        </TabList>
      </nav>

      <div className="workspace-layout">
        <aside className="workspace-sidebar" aria-label="Workspace sections">
          <Text className="sidebar-label">WORKSPACE</Text>
          <TabList
            vertical
            selectedValue={selected}
            onTabSelect={(_event, data) => navigate(String(data.value))}
            className="side-tabs"
          >
            <Tab value="/" icon={<HomeRegular />}>
              Overview
            </Tab>
            <Tab value="/stories/new" icon={<DocumentRegular />}>
              New story
            </Tab>
            <Tab value="/stories/US-284" icon={<DocumentRegular />}>
              Story detail
            </Tab>
            <Tab value="/audit" icon={<HistoryRegular />}>
              Audit trail
            </Tab>
          </TabList>
          <Divider className="sidebar-divider" />
          <Card className="sidebar-tip">
            <Text weight="semibold">Keep delivery moving</Text>
            <Text size={200}>Every stage decision is traceable and linked to its source.</Text>
            <Button
              appearance="subtle"
              icon={<ArrowRightRegular />}
              onClick={() => navigate('/audit')}
            >
              Review activity
            </Button>
          </Card>
        </aside>

        <main className="page-main">
          {logoutError && (
            <MessageBar intent="error">
              <MessageBarBody>
                {logoutError}
                <Button appearance="subtle" onClick={() => void handleLogout()}>
                  Try again
                </Button>
              </MessageBarBody>
            </MessageBar>
          )}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              className="route-content"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
            >
              {outlet}
            </motion.div>
          </AnimatePresence>
          <footer className="app-footer">
            <Divider />
            <Text size={200}>Northstar SDLC · Delivery workspace</Text>
            <Text size={200}>All workflow decisions are captured in audit history</Text>
          </footer>
        </main>
      </div>
      <PreviewStateSwitcher />
    </div>
  );
}
