// covers the persistent top nav (app-shell): it replaces the bottom tab bar, highlights the active destination
// by pathname, and — crucially — does NOT navigate when the already-active destination is tapped. That guard is
// what protects an in-progress reopened quote on the Calculator tab from being thrown away (client-quotes AC3).
import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { TopNav } from '@/ui';

const mockNavigate = jest.fn();
let mockPathname = '/';
jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate }),
  usePathname: () => mockPathname,
}));

function Providers({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider
      initialMetrics={{ frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 54, left: 0, right: 0, bottom: 34 } }}
    >
      {children}
    </SafeAreaProvider>
  );
}

describe('TopNav', () => {
  it('navigates to another destination when tapped', async () => {
    mockNavigate.mockReset();
    mockPathname = '/';
    await render(<TopNav />, { wrapper: Providers });

    fireEvent.press(screen.getByLabelText('מחשבון'));
    expect(mockNavigate).toHaveBeenCalledWith('/calculator');
  });

  it('does not navigate when the already-active destination is tapped (protects in-progress edits)', async () => {
    mockNavigate.mockReset();
    mockPathname = '/calculator';
    await render(<TopNav />, { wrapper: Providers });

    fireEvent.press(screen.getByLabelText('מחשבון'));
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('marks the active destination selected and the others not', async () => {
    mockPathname = '/clients';
    await render(<TopNav />, { wrapper: Providers });

    expect(screen.getByRole('tab', { name: 'לקוחות', selected: true })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'מחשבון', selected: false })).toBeTruthy();
  });
});
