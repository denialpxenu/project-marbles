import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import Auth from '../src/components/Auth';
import { supabase } from '../src/lib/supabase';

// Mock Supabase
jest.mock('../src/lib/supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: jest.fn(() => Promise.resolve({ error: null })),
      signUp: jest.fn(() => Promise.resolve({ error: null })),
    },
  },
}));

// Mock icons
jest.mock('lucide-react-native', () => ({
  LogIn: 'LogIn',
  UserPlus: 'UserPlus',
}));

describe('Auth Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders correctly', () => {
    const { getByText, getByPlaceholderText } = render(<Auth />);
    expect(getByText('Onyx Marbles')).toBeTruthy();
    expect(getByPlaceholderText('Email')).toBeTruthy();
    expect(getByPlaceholderText('Password')).toBeTruthy();
  });

  it('calls signInWithEmail when SIGN IN is pressed and validation passes', async () => {
    const { getByText, getByPlaceholderText } = render(<Auth />);
    const emailInput = getByPlaceholderText('Email');
    const passwordInput = getByPlaceholderText('Password');
    const signInButton = getByText('SIGN IN');

    fireEvent.changeText(emailInput, 'test@example.com');
    fireEvent.changeText(passwordInput, 'password123');
    fireEvent.press(signInButton);

    await waitFor(() => {
      expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
      });
    });
  });

  it('shows validation error for short password', async () => {
    const { getByText, getByPlaceholderText } = render(<Auth />);
    const emailInput = getByPlaceholderText('Email');
    const passwordInput = getByPlaceholderText('Password');
    const signInButton = getByText('SIGN IN');

    fireEvent.changeText(emailInput, 'test@example.com');
    fireEvent.changeText(passwordInput, '123');
    fireEvent.press(signInButton);

    // Alert mock would be needed to verify the message, but we can verify signin was NOT called
    expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it('calls signUpWithEmail when CREATE ACCOUNT is pressed', async () => {
    const { getByText, getByPlaceholderText } = render(<Auth />);
    const emailInput = getByPlaceholderText('Email');
    const passwordInput = getByPlaceholderText('Password');
    const signUpButton = getByText('CREATE ACCOUNT');

    fireEvent.changeText(emailInput, 'new@example.com');
    fireEvent.changeText(passwordInput, 'newpassword123');
    fireEvent.press(signUpButton);

    await waitFor(() => {
      expect(supabase.auth.signUp).toHaveBeenCalledWith({
        email: 'new@example.com',
        password: 'newpassword123',
      });
    });
  });
});
