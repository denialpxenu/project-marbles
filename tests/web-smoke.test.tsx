/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import OnyxMarbles from '../src/app/index';

// Mock Matter.js
jest.mock('matter-js', () => ({
  Engine: { create: jest.fn(() => ({ world: { gravity: { y: 0 }, bodies: [] } })), update: jest.fn() },
  World: { add: jest.fn() },
  Bodies: { circle: jest.fn(), rectangle: jest.fn() },
}));

// Mock Expo/Native modules
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 0, Medium: 1 },
  NotificationFeedbackType: { Success: 0 },
}));

jest.mock('../src/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn().resolveValue({ data: { session: null } }),
      onAuthStateChange: jest.fn(() => ({ data: { subscription: { unsubscribe: jest.fn() } } })),
      signInWithPassword: jest.fn(),
      signUp: jest.fn(),
      signOut: jest.fn(),
    },
    channel: jest.fn(() => ({
      on: jest.fn().mockReturnThis(),
      subscribe: jest.fn().mockReturnThis(),
    })),
    removeChannel: jest.fn(),
  },
  logTap: jest.fn(),
}));

jest.mock('expo-blur', () => ({
  BlurView: ({ children }: any) => <div data-testid="blur-view">{children}</div>,
}));

jest.mock('lucide-react-native', () => ({
  Zap: () => <span>Zap</span>,
  Users: () => <span>Users</span>,
  Palette: () => <span>Palette</span>,
  HelpCircle: () => <span>HelpCircle</span>,
  ArrowRight: () => <span>ArrowRight</span>,
  LogIn: () => <span>LogIn</span>,
  UserPlus: () => <span>UserPlus</span>,
  LogOut: () => <span>LogOut</span>,
  Cloud: () => <span>Cloud</span>,
}));

// Mock Assets
jest.mock('../../assets/textures/granite.jpg', () => 'granite-mock');

describe('Project Marbles Web Smoke Test', () => {
  it('renders the login screen when unauthenticated', async () => {
    render(<OnyxMarbles />);
    
    // Check for the main title
    expect(screen.getByText('Onyx Marbles')).toBeInTheDocument();
    
    // Check for the "Enter your workspace" subtitle
    expect(screen.getByText('ENTER YOUR WORKSPACE')).toBeInTheDocument();
    
    // Check for the sign in button
    expect(screen.getByText('SIGN IN')).toBeInTheDocument();
  });
});
