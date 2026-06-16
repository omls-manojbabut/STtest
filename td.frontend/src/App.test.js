import React from 'react';
import { render, screen } from '@testing-library/react';
import App from './App';

// jest.mock('react-router-dom', () => ({
//   NavLink: ({ children }) => <div>{children}</div>,
//   BrowserRouter: ({ children }) => <div>{children}</div>,
// }));

test('renders SAFE TRACK link', () => {
  render(<App />);
  const linkElement = screen.getByText(/SAFE TRACK/i);
  expect(linkElement).toBeInTheDocument();
});
