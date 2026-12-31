import { render, screen } from '@testing-library/react';
import LandingPage from '../src/pages/LandingPage';

describe('LandingPage', () => {
  it('renders the MEDHORA wordmark', () => {
    render(<LandingPage />);
    expect(screen.getAllByText('MEDHORA').length).toBeGreaterThan(0);
  });

  it('renders the tagline', () => {
    render(<LandingPage />);
    expect(screen.getByText(/Learn Smarter\. Grow Further\./)).toBeInTheDocument();
  });

  it('states that Medhora is free', () => {
    render(<LandingPage />);
    expect(screen.getAllByText(/free for everyone/i).length).toBeGreaterThan(0);
  });

  it('offers sign up and sign in calls to action', () => {
    render(<LandingPage />);
    expect(screen.getByRole('button', { name: /sign up free/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });
});
