import { render, screen } from '@testing-library/react';
import type { User } from 'firebase/auth';
import LandingPage, { StudentHome } from '../src/pages/LandingPage';

describe('LandingPage', () => {
  it('renders the MEDHORA wordmark', () => {
    render(<LandingPage />);
    expect(screen.getAllByText('MEDHORA').length).toBeGreaterThan(0);
  });

  it('renders the approved multi-subject learning message', () => {
    render(<LandingPage />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      /Every subject\.Every learner\.Every step forward\./,
    );
    expect(screen.getByText(/A more thoughtful way to learn, built around each student.*Primary through Secondary/)).toBeInTheDocument();
  });

  it('introduces family and educator pathways without claiming they are live', () => {
    render(<LandingPage />);
    expect(screen.getByRole('heading', { name: /supporting the people around every learner/i })).toBeInTheDocument();
    expect(screen.getByText(/Family workspace in development/i)).toBeInTheDocument();
    expect(screen.getByText(/Educator workspace in development/i)).toBeInTheDocument();
  });

  it('states that MEDHORA is always free for learners', () => {
    render(<LandingPage />);
    expect(screen.getByText(/Always free for learners/i)).toBeInTheDocument();
    expect(screen.getByText(/Always free\. Built to help every learner grow\./i)).toBeInTheDocument();
  });

  it('links learners to the practice sign-in screen', () => {
    render(<LandingPage />);
    const signInLinks = screen.getAllByRole('link', { name: /sign in/i });
    expect(signInLinks.length).toBeGreaterThan(0);
    expect(signInLinks[0]).toHaveAttribute('href', '/practice');
  });

  it('renders the signed-in student dashboard without inventing learner metrics', () => {
    const user = { displayName: 'Sample Learner', email: 'learner@example.test' } as unknown as User;
    render(<StudentHome user={user} />);
    expect(screen.getByRole('heading', { name: /Welcome back, Sample/i })).toBeInTheDocument();
    expect(screen.getByText(/Your personal summary is not connected yet/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Not available/i).length).toBeGreaterThanOrEqual(4);
    expect(screen.getByText(/Activity days are not connected yet/i)).toBeInTheDocument();
    expect(screen.queryByText(/\b(?:90|95|100)%\b/)).not.toBeInTheDocument();
  });

});
