import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';

describe('shell', () => {
  it('exposes skip links to the content and to the emergency stop', () => {
    render(<App />);
    expect(screen.getByRole('link', { name: 'Aller au contenu' })).toHaveAttribute('href', '#main');
    expect(screen.getByRole('link', { name: /arrêt d'urgence/ })).toHaveAttribute('href', '#estop');
  });

  it('shows the 3D model area and no simulated robot data', () => {
    render(<App />);
    expect(screen.getByRole('region', { name: 'Modèle 3D du PiCrawler' })).toBeInTheDocument();
    expect(screen.getByText('Robot non connecté.')).toBeInTheDocument();
  });
});

describe('emergency stop', () => {
  it('engages on Escape and is not released by a second Escape', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Réarmer' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Réarmer' })).toBeInTheDocument();
  });

  it('is released only by an explicit action on the button', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: "Arrêt d'urgence" }));
    await user.click(screen.getByRole('button', { name: 'Réarmer' }));
    expect(screen.getByRole('button', { name: "Arrêt d'urgence" })).toBeInTheDocument();
  });

  it('has no single-character keyboard shortcut', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.keyboard('12 ');
    expect(screen.getByRole('button', { name: "Arrêt d'urgence" })).toBeInTheDocument();
  });
});
