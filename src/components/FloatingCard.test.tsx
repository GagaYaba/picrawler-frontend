import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FloatingCard } from './FloatingCard';

const card = () => screen.getByRole('region', { name: 'Essai' });
/** Décalage affiché, quel que soit le format que jsdom donne à `translate`. */
const at = () => {
  const [x = 0, y = 0] = (card().style.transform.match(/-?\d+/g) ?? []).map(Number);
  return [x, y];
};
const handle = () => screen.getByRole('button', { name: 'Déplacer la fenêtre Essai' });

beforeEach(() => localStorage.clear());

function setup() {
  return render(
    <div className="studio">
      <FloatingCard id="essai" title="Essai">
        <p>Contenu</p>
      </FloatingCard>
    </div>,
  );
}

describe('FloatingCard', () => {
  it('is reduced and expanded with a button that tells its state', async () => {
    const user = userEvent.setup();
    setup();
    const toggle = screen.getByRole('button', { name: 'Réduire la fenêtre Essai' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await user.click(toggle);
    expect(screen.queryByText('Contenu')).not.toBeVisible();
    expect(screen.getByRole('button', { name: 'Développer la fenêtre Essai' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    await user.click(screen.getByRole('button', { name: 'Développer la fenêtre Essai' }));
    expect(screen.getByText('Contenu')).toBeVisible();
  });

  it('moves with the arrow keys, by larger steps with Shift, and goes back with Home', async () => {
    const user = userEvent.setup();
    setup();
    handle().focus();
    await user.keyboard('{ArrowRight}{ArrowDown}');
    expect(at()).toEqual([16, 16]);
    await user.keyboard('{Shift>}{ArrowLeft}{/Shift}');
    expect(at()).toEqual([-48, 16]);
    await user.keyboard('{Home}');
    expect(at()).toEqual([0, 0]);
  });

  it('moves with the pointer from its handle', () => {
    setup();
    fireEvent.pointerDown(handle(), { button: 0, clientX: 100, clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientX: 130, clientY: 90, pointerId: 1 });
    fireEvent.pointerUp(handle(), { pointerId: 1 });
    expect(at()).toEqual([30, -10]);
  });

  it('does not use Escape, which belongs to the emergency stop', async () => {
    const user = userEvent.setup();
    setup();
    handle().focus();
    await user.keyboard('{Escape}');
    expect(at()).toEqual([0, 0]);
  });

  it('remembers its place and state', async () => {
    const user = userEvent.setup();
    const first = setup();
    handle().focus();
    await user.keyboard('{ArrowRight}');
    await user.click(screen.getByRole('button', { name: 'Réduire la fenêtre Essai' }));
    first.unmount();
    setup();
    expect(at()).toEqual([16, 0]);
    expect(screen.getByRole('button', { name: 'Développer la fenêtre Essai' })).toBeInTheDocument();
  });
});
