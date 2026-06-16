import React from 'react';
import { render, screen } from '@testing-library/react';
import App from './App';

test('renders SAFE TRACK link', () => {
  render(<App />);
  const linkElement = screen.getByText(/SAFE TRACK/i);
  expect(linkElement).toBeInTheDocument();
});
