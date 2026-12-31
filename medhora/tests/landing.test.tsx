import { render, screen } from '@testing-library/react';
import LandingPage from '../src/pages/LandingPage';

describe('LandingPage', () => {
  it('renders the MEDHORA wordmark', () => {
    render(<LandingPage />);
    expect(screen.getAllByText('MEDHORA').length).toBeGreaterThan(0);
  });

  it('renders the tagline', () => {
    render(<LandingPage />);
    expect(screen.getByText(/Learn Smarter\\. Grow Further\\./)).toBeInTheDocument();
  });

  it('states that Medhora is free', () => {
    render(<LandingPage />);
    expect(screen.getAllByText(/free for everyone/i).length).toBeGreaterThan(0);
  });

  it('links learners to the practice sign-in screen', () => {
    render(<LandingPage />);
    expect(screen.getAllByRole('link', { name: /sign in/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /sign in/i })[0]).toHaveAttribute('href', '/practice');
  });
});
